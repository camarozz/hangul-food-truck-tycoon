use crate::persistence::{load_state_from_disk, save_state_atomic};
use kbite_core::{
    engine::{self, GameAction, StepOutcome},
    models::{CoreGameState, GameData},
    simulator::{run_all_archetypes_benchmark, SimulationReport},
};
use std::path::PathBuf;
use std::sync::Mutex;
use tauri::{AppHandle, Manager, State};

#[cfg(not(debug_assertions))]
const EMBEDDED_DATA: &str = include_str!("../../public/data/gamedata.json");

fn data_path() -> PathBuf {
    std::env::var("KBITE_DATA")
        .map(PathBuf::from)
        .unwrap_or_else(|_| {
            PathBuf::from(concat!(
                env!("CARGO_MANIFEST_DIR"),
                "/../public/data/gamedata.json"
            ))
        })
}

pub fn read_base_data() -> Result<(GameData, String), String> {
    #[cfg(debug_assertions)]
    {
        let p = data_path();
        let json =
            std::fs::read_to_string(&p).map_err(|e| format!("cannot read {}: {e}", p.display()))?;
        let data = GameData::from_json_str(&json)?;
        Ok((data, format!("disk: {}", p.display())))
    }
    #[cfg(not(debug_assertions))]
    {
        let _ = data_path;
        let data = GameData::from_json_str(EMBEDDED_DATA)?;
        Ok((data, "embedded (release build)".into()))
    }
}

pub struct Inner {
    pub game_data: GameData,
    pub source: String,
    pub game_state: CoreGameState,
}

pub struct AppCoreState {
    pub inner: Mutex<Inner>,
    pub app_data_dir: PathBuf,
}

fn lock<'a>(
    state: &'a State<'_, AppCoreState>,
) -> Result<std::sync::MutexGuard<'a, Inner>, String> {
    state
        .inner
        .lock()
        .map_err(|_| "core state lock poisoned".to_string())
}

#[tauri::command]
pub fn cmd_get_data(state: State<'_, AppCoreState>) -> Result<GameData, String> {
    Ok(lock(&state)?.game_data.clone())
}

#[tauri::command]
pub fn cmd_reload_data(state: State<'_, AppCoreState>) -> Result<GameData, String> {
    let (data, source) = read_base_data()?;
    let mut guard = lock(&state)?;
    guard.game_data = data.clone();
    guard.source = source;
    Ok(data)
}

#[tauri::command]
pub fn cmd_init_state(
    state: State<'_, AppCoreState>,
    legacy_save_json: Option<String>,
) -> Result<CoreGameState, String> {
    let mut guard = lock(&state)?;
    if let Ok(Some(disk)) = load_state_from_disk(&state.app_data_dir) {
        guard.game_state = disk.clone();
        return Ok(disk);
    }
    if let Some(raw) = legacy_save_json {
        if !raw.trim().is_empty() {
            if let Ok(migrated) = CoreGameState::from_lenient_json(&raw) {
                guard.game_state = migrated.clone();
                let _ = save_state_atomic(&state.app_data_dir, &migrated);
                return Ok(migrated);
            }
        }
    }
    guard.game_state.normalize();
    Ok(guard.game_state.clone())
}

#[tauri::command]
pub fn cmd_get_state(state: State<'_, AppCoreState>) -> Result<CoreGameState, String> {
    Ok(lock(&state)?.game_state.clone())
}

#[tauri::command]
pub fn cmd_step(state: State<'_, AppCoreState>, action: GameAction) -> Result<StepOutcome, String> {
    let outcome = {
        let mut guard = lock(&state)?;
        let Inner {
            game_data,
            game_state,
            ..
        } = &mut *guard;
        engine::step(game_data, game_state, action)?
    };
    save_state_atomic(&state.app_data_dir, &outcome.state)?;
    Ok(outcome)
}

#[tauri::command]
pub fn cmd_import_save(
    state: State<'_, AppCoreState>,
    save_json: String,
) -> Result<CoreGameState, String> {
    let parsed = CoreGameState::from_lenient_json(&save_json)?;
    {
        let mut guard = lock(&state)?;
        guard.game_state = parsed.clone();
    }
    save_state_atomic(&state.app_data_dir, &parsed)?;
    Ok(parsed)
}

#[tauri::command]
pub fn cmd_export_save(state: State<'_, AppCoreState>) -> Result<String, String> {
    let guard = lock(&state)?;
    serde_json::to_string_pretty(&guard.game_state).map_err(|e| e.to_string())
}

#[tauri::command]
pub fn cmd_run_economy_simulation(
    state: State<'_, AppCoreState>,
    runs_per_archetype: u32,
    max_days: u32,
) -> Result<Vec<SimulationReport>, String> {
    let guard = lock(&state)?;
    Ok(run_all_archetypes_benchmark(
        &guard.game_data,
        runs_per_archetype,
        max_days,
    ))
}

pub fn init_app_state(app: &AppHandle) -> Result<AppCoreState, String> {
    let (game_data, source) = read_base_data()?;
    let app_data_dir = app
        .path()
        .app_data_dir()
        .map_err(|e| format!("no app data dir: {e}"))?;
    let mut initial_state = load_state_from_disk(&app_data_dir)
        .ok()
        .flatten()
        .unwrap_or_default();
    initial_state.normalize();

    Ok(AppCoreState {
        inner: Mutex::new(Inner {
            game_data,
            source,
            game_state: initial_state,
        }),
        app_data_dir,
    })
}
