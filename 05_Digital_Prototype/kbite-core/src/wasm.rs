//! Browser build: the same `kbite-core` reducer & Korean engine behind a JSON-string WASM API.
//! State lives inside the WASM module (matching `src-tauri`'s `Mutex<Inner>`), so JavaScript
//! only sends `GameAction` payloads and reads back `StepOutcome` snapshots.

#[cfg(feature = "wasm")]
use crate::{
    economy::calculate_used_slots,
    engine::{self, GameAction},
    korean::{
        format_korean_time, format_korean_time_with_hint, get_stock_count,
        is_stock_depleted_for_order, parse_korean_quantity, to_native_korean, to_sino_korean,
    },
    models::{CoreGameState, GameData, Inventory, OrderQueueItem, Word},
};
#[cfg(feature = "wasm")]
use std::cell::RefCell;
#[cfg(feature = "wasm")]
use std::rc::Rc;
#[cfg(feature = "wasm")]
use wasm_bindgen::prelude::*;

#[cfg(feature = "wasm")]
thread_local! {
    static DATA: RefCell<Option<Rc<GameData>>> = const { RefCell::new(None) };
    static STATE: RefCell<CoreGameState> = RefCell::new(CoreGameState::default());
}

#[cfg(feature = "wasm")]
fn err(e: impl ToString) -> JsValue {
    JsValue::from_str(&e.to_string())
}

#[cfg(feature = "wasm")]
fn with_data<T>(f: impl FnOnce(&GameData) -> Result<T, String>) -> Result<T, JsValue> {
    let data = DATA
        .with(|d| d.borrow().clone())
        .ok_or_else(|| err("game data not loaded (call wasm_load_data first)"))?;
    f(&data).map_err(err)
}

#[cfg(feature = "wasm")]
#[wasm_bindgen]
pub fn wasm_load_data(json: &str) -> Result<String, JsValue> {
    let data = GameData::from_json_str(json).map_err(err)?;
    let recipe_count = data.recipes.len();
    DATA.with(|d| *d.borrow_mut() = Some(Rc::new(data)));
    Ok(format!("v1.5.2 ({recipe_count} recipes)"))
}

#[cfg(feature = "wasm")]
#[wasm_bindgen]
pub fn wasm_get_data() -> Result<String, JsValue> {
    with_data(|d| serde_json::to_string(d).map_err(|e| e.to_string()))
}

#[cfg(feature = "wasm")]
#[wasm_bindgen]
pub fn wasm_init_state(save_json: Option<String>) -> Result<String, JsValue> {
    let next = match save_json {
        Some(raw) if !raw.trim().is_empty() => {
            CoreGameState::from_lenient_json(&raw).map_err(err)?
        }
        _ => CoreGameState::default(),
    };
    let json = serde_json::to_string(&next).map_err(err)?;
    STATE.with(|s| *s.borrow_mut() = next);
    Ok(json)
}

#[cfg(feature = "wasm")]
#[wasm_bindgen]
pub fn wasm_get_state() -> Result<String, JsValue> {
    STATE.with(|s| serde_json::to_string(&*s.borrow()).map_err(err))
}

#[cfg(feature = "wasm")]
#[wasm_bindgen]
pub fn wasm_step(action_json: &str) -> Result<String, JsValue> {
    let action: GameAction = serde_json::from_str(action_json).map_err(err)?;
    let mut current = STATE.with(|s| s.borrow().clone());
    let outcome = with_data(|d| engine::step(d, &mut current, action))?;
    STATE.with(|s| *s.borrow_mut() = current);
    serde_json::to_string(&outcome).map_err(err)
}

#[cfg(feature = "wasm")]
#[wasm_bindgen]
pub fn wasm_to_sino_korean(num: f64) -> String {
    if !num.is_finite() || num <= 0.0 {
        return "영".to_string();
    }
    to_sino_korean(num.floor() as u64)
}

#[cfg(feature = "wasm")]
#[wasm_bindgen]
pub fn wasm_to_native_korean(num: u32) -> String {
    to_native_korean(num)
}

#[cfg(feature = "wasm")]
#[wasm_bindgen]
pub fn wasm_parse_korean_quantity(qty_str: &str, use_sino: bool) -> i32 {
    parse_korean_quantity(qty_str, use_sino)
        .map(|v| v as i32)
        .unwrap_or(-1)
}

#[cfg(feature = "wasm")]
#[wasm_bindgen]
pub fn wasm_format_korean_time(minutes: u32) -> String {
    format_korean_time(minutes)
}

#[cfg(feature = "wasm")]
#[wasm_bindgen]
pub fn wasm_format_korean_time_with_hint(minutes: u32) -> String {
    format_korean_time_with_hint(minutes)
}

#[cfg(feature = "wasm")]
#[wasm_bindgen]
pub fn wasm_calculate_used_slots(inventory_json: &str) -> Result<u32, JsValue> {
    let inventory: Inventory = serde_json::from_str(inventory_json).map_err(err)?;
    Ok(calculate_used_slots(&inventory))
}

#[cfg(feature = "wasm")]
#[wasm_bindgen]
pub fn wasm_get_stock_count(inventory_json: &str, word_json: &str) -> Result<i32, JsValue> {
    let inventory: Inventory = serde_json::from_str(inventory_json).map_err(err)?;
    let word: Word = serde_json::from_str(word_json).map_err(err)?;
    with_data(|d| Ok(get_stock_count(d, &inventory, &word)))
}

#[cfg(feature = "wasm")]
#[wasm_bindgen]
pub fn wasm_is_stock_depleted(
    inventory_json: &str,
    item_json: &str,
    day: u32,
    has_seen_shop_tutorial: bool,
) -> Result<bool, JsValue> {
    let inventory: Inventory = serde_json::from_str(inventory_json).map_err(err)?;
    let item: OrderQueueItem = serde_json::from_str(item_json).map_err(err)?;
    with_data(|d| {
        Ok(is_stock_depleted_for_order(
            d,
            &inventory,
            &item,
            day,
            has_seen_shop_tutorial,
        ))
    })
}
