use kbite_core::models::CoreGameState;
use std::fs;
use std::path::{Path, PathBuf};

const SAVE_FILE_NAME: &str = "kbite_save_data.json";
const SAVE_TMP_FILE_NAME: &str = "kbite_save_data.json.tmp";

/// Resolves the save file path inside the OS AppData directory.
pub fn resolve_save_path(app_data_dir: &Path) -> PathBuf {
    app_data_dir.join(SAVE_FILE_NAME)
}

/// Atomically writes `CoreGameState` to disk by writing to a `.tmp` file first and renaming.
pub fn save_state_atomic(app_data_dir: &Path, state: &CoreGameState) -> Result<PathBuf, String> {
    fs::create_dir_all(app_data_dir)
        .map_err(|e| format!("Failed to create AppData directory: {e}"))?;

    let tmp_path = app_data_dir.join(SAVE_TMP_FILE_NAME);
    let final_path = resolve_save_path(app_data_dir);

    let json = serde_json::to_string_pretty(state)
        .map_err(|e| format!("Failed to serialize save data: {e}"))?;

    fs::write(&tmp_path, json.as_bytes())
        .map_err(|e| format!("Failed to write temporary save file: {e}"))?;

    fs::rename(&tmp_path, &final_path)
        .map_err(|e| format!("Failed to commit atomic save rename: {e}"))?;

    Ok(final_path)
}

/// Loads `CoreGameState` from disk leniently if present, otherwise returns `Ok(None)`.
pub fn load_state_from_disk(app_data_dir: &Path) -> Result<Option<CoreGameState>, String> {
    let final_path = resolve_save_path(app_data_dir);
    if !final_path.exists() {
        return Ok(None);
    }

    let raw = fs::read_to_string(&final_path)
        .map_err(|e| format!("Failed to read save file {}: {e}", final_path.display()))?;

    let state = CoreGameState::from_lenient_json(&raw)?;
    Ok(Some(state))
}
