pub mod commands;
pub mod persistence;

use commands::*;
use tauri::Manager;

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let builder = tauri::Builder::default();
    // One window only: a second launch focuses the running app instead of opening
    // another window that would contend over the same save file.
    #[cfg(desktop)]
    let builder = builder.plugin(tauri_plugin_single_instance::init(|app, _args, _cwd| {
        if let Some(w) = app.get_webview_window("main") {
            let _ = w.unminimize();
            let _ = w.show();
            let _ = w.set_focus();
        }
    }));

    builder
        .setup(|app| {
            let core_state = init_app_state(app.handle())
                .map_err(|e| -> Box<dyn std::error::Error> { e.into() })?;
            app.manage(core_state);
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            cmd_get_data,
            cmd_reload_data,
            cmd_init_state,
            cmd_get_state,
            cmd_step,
            cmd_import_save,
            cmd_export_save,
            cmd_run_economy_simulation,
        ])
        .run(tauri::generate_context!())
        .expect("error while running K-BITE Tycoon Tauri application");
}
