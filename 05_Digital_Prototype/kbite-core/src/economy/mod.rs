use crate::korean::numbers::parse_korean_quantity;
use crate::models::{
    CalendarEventType, CoreGameState, GameData, GameState, Inventory, InventoryBatch, Loan,
    LoanType, MarketItem, MarketItemType, ThemeColor, UnlockNotification,
};
use serde::{Deserialize, Serialize};
use std::collections::{BTreeMap, HashSet};
use ts_rs::TS;

/// 20-Item Stack Rule (Inventory Tetris):
/// 1 Slot holds up to 20 units of the same ingredient ID (excluding `gas`).
pub fn calculate_used_slots(inventory: &Inventory) -> u32 {
    let mut totals: BTreeMap<&str, u32> = BTreeMap::new();
    for batch in &inventory.batches {
        if batch.id != "gas" && batch.quantity > 0 {
            *totals.entry(batch.id.as_str()).or_insert(0) += batch.quantity;
        }
    }
    totals.values().map(|&qty| qty.div_ceil(20)).sum()
}

/// Deducts required ingredients from fresh (`days_left != 0`) batches, newest-to-oldest
/// (matching `useCookingEngine.ts` reverse loop).
pub fn deduct_ingredients(
    inventory: &Inventory,
    requirements: &BTreeMap<String, u32>,
) -> Inventory {
    let mut new_batches = inventory.batches.clone();

    for (id, &qty) in requirements {
        let mut remaining = qty;
        let mut idx = new_batches.len();
        while idx > 0 && remaining > 0 {
            idx -= 1;
            if new_batches[idx].id == *id && new_batches[idx].days_left != 0 {
                let deduct = remaining.min(new_batches[idx].quantity);
                new_batches[idx].quantity -= deduct;
                remaining -= deduct;
                if new_batches[idx].quantity == 0 {
                    new_batches.remove(idx);
                }
            }
        }
    }

    Inventory {
        batches: new_batches,
        max_storage: inventory.max_storage,
        shelf_life_modifier: inventory.shelf_life_modifier,
    }
}

/// Deterministic pseudo-random generator (SplitMix64) so market pricing & customer spawning
/// work identically in both Native Tauri and WASM without OS entropy dependencies.
#[derive(Debug, Clone)]
pub struct Rng64 {
    state: u64,
}

impl Rng64 {
    pub fn new(seed: u64) -> Self {
        Self {
            state: seed ^ 0x9E37_79B9_7F4A_7C15,
        }
    }

    pub fn next_u64(&mut self) -> u64 {
        self.state = self.state.wrapping_add(0x9E37_79B9_7F4A_7C15);
        let mut z = self.state;
        z = (z ^ (z >> 30)).wrapping_mul(0xBF58_476D_1CE4_E5B9);
        z = (z ^ (z >> 27)).wrapping_mul(0x94D0_49BB_1331_11EB);
        z ^ (z >> 31)
    }

    pub fn next_f64(&mut self) -> f64 {
        (self.next_u64() >> 11) as f64 * (1.0 / ((1u64 << 53) as f64))
    }

    pub fn next_usize(&mut self, max_exclusive: usize) -> usize {
        if max_exclusive <= 1 {
            0
        } else {
            (self.next_u64() as usize) % max_exclusive
        }
    }
}

/// Generates the daily market catalog (`beef`, `bun`, `gas` guaranteed + 2 random items)
/// with daily fluctuation, reputation discount (up to 25% at 100 rep), and 0.8%/day inflation.
pub fn generate_daily_market(
    game_data: &GameData,
    day: u32,
    reputation: i32,
    seed: u64,
) -> Vec<MarketItem> {
    let mut rng = Rng64::new(seed.wrapping_add((day as u64).wrapping_mul(1_000_003)));
    let guaranteed = ["beef", "bun", "gas"];
    let mut others: Vec<&str> = game_data
        .market_catalog
        .iter()
        .filter(|i| !guaranteed.contains(&i.id.as_str()))
        .map(|i| i.id.as_str())
        .collect();

    for i in (1..others.len()).rev() {
        let j = rng.next_usize(i + 1);
        others.swap(i, j);
    }
    let selected_others: HashSet<&str> = others.into_iter().take(2).collect();

    game_data
        .market_catalog
        .iter()
        .filter(|item| {
            guaranteed.contains(&item.id.as_str()) || selected_others.contains(item.id.as_str())
        })
        .map(|item| {
            let r = rng.next_f64();
            let mut multiplier = if day <= 7 {
                0.92 + (r * 0.16)
            } else {
                0.75 + (r * 0.50)
            };

            let rep_discount = ((reputation.max(0) as f64) / 100.0 * 0.25).max(0.0);
            multiplier *= 1.0 - rep_discount;
            let inflation = 1.0 + (day as f64 * 0.008);

            let raw_price = (item.base_price as f64) * multiplier * inflation;
            let current_price = ((raw_price / 100.0).round() as i64) * 100;

            MarketItem {
                id: item.id.clone(),
                name: item.name.clone(),
                ko_name: item.ko_name.clone(),
                unit: item.unit.clone(),
                counter: item.counter.clone(),
                base_price: item.base_price,
                item_type: item.item_type,
                shelf_life: item.shelf_life,
                current_price: current_price.max(100),
            }
        })
        .collect()
}

#[derive(Debug, Clone, Serialize, Deserialize, TS)]
#[ts(export)]
#[serde(rename_all = "camelCase")]
pub struct MarketOrderParseResult {
    pub ok: bool,
    pub message: String,
    pub item: Option<MarketItem>,
    pub quantity: u32,
    #[ts(type = "number")]
    pub cost: i64,
    pub advance_tutorial_step: bool,
    pub error_code: Option<String>,
}

/// Parses a Korean wholesale order phrase `<Item koName> <Korean Quantity> <Counter>`
/// and checks 20-item slot capacity & tutorial step locks.
pub fn parse_market_order(
    order_str: &str,
    catalog: &[MarketItem],
    inventory: &Inventory,
    cart_totals: &BTreeMap<String, u32>,
    is_tutorial_step_1: bool,
) -> MarketOrderParseResult {
    let parts: Vec<&str> = order_str.split_whitespace().collect();
    if parts.len() < 3 {
        return MarketOrderParseResult {
            ok: false,
            message: "INCOMPLETE ORDER. FORMAT: [ITEM] [QUANTITY] [COUNTER]".to_string(),
            item: None,
            quantity: 0,
            cost: 0,
            advance_tutorial_step: false,
            error_code: None,
        };
    }

    let (item_name, qty_str, counter_str) = (parts[0], parts[1], parts[2]);
    let Some(item) = catalog.iter().find(|i| i.ko_name == item_name) else {
        return MarketOrderParseResult {
            ok: false,
            message: format!("UNKNOWN ITEM: \"{item_name}\". CHECK CATALOG."),
            item: None,
            quantity: 0,
            cost: 0,
            advance_tutorial_step: false,
            error_code: None,
        };
    };

    let use_sino = item.id == "gas";
    let Some(quantity) = parse_korean_quantity(qty_str, use_sino) else {
        return MarketOrderParseResult {
            ok: false,
            message: format!(
                "INVALID QUANTITY: \"{qty_str}\". USE {} NUMBERS.",
                if use_sino { "SINO" } else { "NATIVE" }
            ),
            item: None,
            quantity: 0,
            cost: 0,
            advance_tutorial_step: false,
            error_code: Some("ERR_COUNTER_SYSTEM_MISMATCH".to_string()),
        };
    };

    if counter_str != item.counter {
        return MarketOrderParseResult {
            ok: false,
            message: format!(
                "WRONG COUNTER! WE DON'T SELL {} BY \"{counter_str}\". DID YOU MEAN \"{}\"",
                item.ko_name, item.counter
            ),
            item: None,
            quantity: 0,
            cost: 0,
            advance_tutorial_step: false,
            error_code: Some("ERR_COUNTER_SYSTEM_MISMATCH".to_string()),
        };
    }

    // Check projected 20-unit slot usage
    if item.id != "gas" {
        let mut totals: BTreeMap<String, u32> = BTreeMap::new();
        for b in &inventory.batches {
            if b.id != "gas" && b.quantity > 0 {
                *totals.entry(b.id.clone()).or_insert(0) += b.quantity;
            }
        }
        for (k, &v) in cart_totals {
            if k != "gas" {
                *totals.entry(k.clone()).or_insert(0) += v;
            }
        }
        *totals.entry(item.id.clone()).or_insert(0) += quantity;

        let projected_slots: u32 = totals.values().map(|&q| q.div_ceil(20)).sum();
        if projected_slots > inventory.max_storage {
            return MarketOrderParseResult {
                ok: false,
                message: "STORAGE FULL! CANNOT ADD MORE ITEMS.".to_string(),
                item: None,
                quantity: 0,
                cost: 0,
                advance_tutorial_step: false,
                error_code: None,
            };
        }
    }

    if is_tutorial_step_1 && (item.id != "beef" || quantity != 10) {
        return MarketOrderParseResult {
            ok: false,
            message: "TUTORIAL OVERRIDE: Please type exactly '고기 열 개' (10 Meat).".to_string(),
            item: None,
            quantity: 0,
            cost: 0,
            advance_tutorial_step: false,
            error_code: None,
        };
    }

    let cost = (quantity as i64) * item.current_price;
    MarketOrderParseResult {
        ok: true,
        message: format!("ADDED: {} {qty_str} {counter_str} ({cost}₩)", item.ko_name),
        item: Some(item.clone()),
        quantity,
        cost,
        advance_tutorial_step: is_tutorial_step_1 && item.id == "beef" && quantity == 10,
        error_code: None,
    }
}

#[derive(Debug, Clone, Serialize, Deserialize, TS)]
#[ts(export)]
pub struct CartCheckoutItem {
    pub item: MarketItem,
    pub quantity: u32,
    #[ts(type = "number")]
    pub cost: i64,
}

#[derive(Debug, Clone, Serialize, Deserialize, TS)]
#[ts(export)]
#[serde(rename_all = "camelCase")]
pub struct MarketCheckoutResult {
    #[ts(type = "number")]
    pub new_money: i64,
    pub new_gas: i32,
    pub new_inventory: Inventory,
}

pub fn checkout_market(
    money: i64,
    gas: i32,
    inventory: &Inventory,
    cart: &[CartCheckoutItem],
    delivery_type: &str,
) -> Result<MarketCheckoutResult, String> {
    let delivery_fee = if delivery_type == "BAEDAL" { 5000 } else { 0 };
    let total_cost: i64 = cart.iter().map(|c| c.cost).sum::<i64>() + delivery_fee;
    if total_cost > money {
        return Err("INSUFFICIENT FUNDS!".to_string());
    }

    let spoiled_batches = inventory
        .batches
        .iter()
        .filter(|b| b.days_left == 0)
        .count() as i64;
    let discount = spoiled_batches * 300;

    let mut new_batches = inventory.batches.clone();
    let mut new_gas = gas;

    for c in cart {
        if c.item.id == "gas" {
            new_gas = (new_gas + c.quantity as i32).min(100);
        } else {
            let shelf_life = if c.item.item_type == MarketItemType::FRESH {
                c.item.shelf_life + inventory.shelf_life_modifier
            } else {
                -1
            };
            new_batches.push(InventoryBatch {
                id: c.item.id.clone(),
                quantity: c.quantity,
                days_left: shelf_life,
            });
        }
    }

    Ok(MarketCheckoutResult {
        new_money: (money - total_cost + discount).max(0),
        new_gas,
        new_inventory: Inventory {
            batches: new_batches,
            max_storage: inventory.max_storage,
            shelf_life_modifier: inventory.shelf_life_modifier,
        },
    })
}

pub fn check_bankruptcy(
    money: i64,
    inventory: &Inventory,
    gas: i32,
    active_loan: Option<&Loan>,
) -> bool {
    let active_ids: HashSet<&str> = inventory
        .batches
        .iter()
        .filter(|b| b.quantity > 0)
        .map(|b| b.id.as_str())
        .collect();
    if money < 500 && active_ids.is_empty() && gas < 10 {
        return active_loan.is_none();
    }
    false
}

#[derive(Debug, Clone, Serialize, Deserialize, TS)]
#[ts(export)]
#[serde(rename_all = "camelCase")]
pub struct AdvanceDayResult {
    pub next_day: u32,
    pub logs: Vec<String>,
    pub unlocked_theme: Option<UnlockNotification>,
    pub forced_screen: Option<GameState>,
    pub state: CoreGameState,
}

/// Advances the game by 1 day, applying loan maturity, rent (`80,000 + next_day * 8,000`),
/// fresh ingredient spoilage (`prev_day >= 3`), and storage/bankruptcy checks.
pub fn advance_day_state(state: &mut CoreGameState, game_data: &GameData) -> AdvanceDayResult {
    let prev_day = state.day;
    let next_day = prev_day + 1;
    state.day = next_day;
    state.stats.days_played += 1;

    let mut logs = Vec::new();
    let mut unlocked_theme: Option<UnlockNotification> = None;
    let mut forced_screen: Option<GameState> = None;

    // 1. Loan handling
    if let Some(mut loan) = state.active_loan.take() {
        let remaining = loan.days_remaining - 1;
        if remaining <= 0 {
            if state.money >= loan.total_due {
                state.money -= loan.total_due;
                if loan.loan_type == LoanType::SHARK {
                    state.stats.loan_shark_paid = true;
                    if !state
                        .game_settings
                        .unlocked_themes
                        .contains(&ThemeColor::CRIMSON)
                    {
                        state
                            .game_settings
                            .unlocked_themes
                            .push(ThemeColor::CRIMSON);
                        unlocked_theme = Some(UnlockNotification {
                            milestone: "Loan Shark".to_string(),
                            reward: "CRT PHOSPHOR COLOR: CRIMSON RED".to_string(),
                            theme: ThemeColor::CRIMSON,
                        });
                        logs.push("SYSTEM: New Terminal Theme Unlocked: CRIMSON!".to_string());
                    }
                }
                logs.push(format!(
                    "LOAN PAID: {}₩ deducted. Debt cleared.",
                    loan.total_due
                ));
            } else {
                logs.push(format!(
                    "LOAN DEFAULT: Could not repay {:?} loan.",
                    loan.loan_type
                ));
                forced_screen = Some(if loan.loan_type == LoanType::BANK {
                    GameState::BAILOUT
                } else {
                    GameState::GAME_OVER
                });
            }
        } else {
            loan.days_remaining = remaining;
            if remaining == 1 {
                logs.push(format!(
                    "URGENT: {:?} loan due TOMORROW ({}₩)",
                    loan.loan_type, loan.total_due
                ));
            } else {
                logs.push(format!(
                    "LOAN REMINDER: {}₩ due in {} days.",
                    loan.total_due, remaining
                ));
            }
            state.active_loan = Some(loan);
        }
    }

    // 2. Rent handling (`80,000 + next_day * 8,000`)
    let base_rent = 80_000 + (next_day as i64 * 8_000);
    let has_rent_event = game_data
        .calendar_events
        .iter()
        .any(|e| e.day == next_day && e.event_type == CalendarEventType::RENT);
    if has_rent_event {
        if state.money >= base_rent {
            state.money -= base_rent;
            logs.push(format!(
                "RENT PAID: {base_rent}₩ deducted for parking space."
            ));
        } else {
            state.reputation = (state.reputation - 15).max(0);
            logs.push(format!(
                "RENT DEFAULT: Could not pay {base_rent}₩ rent! Reputation -15."
            ));
        }
    }

    // 3. Spoilage (`prev_day >= 3`)
    if prev_day >= 3 {
        let processed: Vec<InventoryBatch> = state
            .inventory
            .batches
            .iter()
            .filter(|b| b.quantity > 0)
            .map(|b| InventoryBatch {
                id: b.id.clone(),
                quantity: b.quantity,
                days_left: if b.days_left > 0 {
                    b.days_left - 1
                } else {
                    b.days_left
                },
            })
            .collect();

        let spoiled_count = processed.iter().filter(|b| b.days_left == 0).count() as i32;
        let final_batches: Vec<InventoryBatch> =
            processed.into_iter().filter(|b| b.days_left != 0).collect();

        if spoiled_count > 0 {
            let penalty = (spoiled_count * 2).min(8);
            state.reputation = (state.reputation - penalty).max(0);
            logs.push(format!(
                "SPOILAGE: {spoiled_count} batches spoiled & discarded. Reputation -{penalty}"
            ));
        }

        state.inventory.batches = final_batches;
        let active_slots = calculate_used_slots(&state.inventory);
        if active_slots >= state.inventory.max_storage {
            logs.push(format!(
                "> WARNING: Storage is {active_slots}/{}. Capacity exceeded.",
                state.inventory.max_storage
            ));
        } else {
            logs.push(format!(
                "> [ STORAGE CHECK ]: {active_slots}/{} Slots active. Status Nominal.",
                state.inventory.max_storage
            ));
        }
    }

    if check_bankruptcy(
        state.money,
        &state.inventory,
        state.gas,
        state.active_loan.as_ref(),
    ) && forced_screen.is_none()
    {
        forced_screen = Some(GameState::BAILOUT);
    }

    logs.push(format!("Day {next_day} started. Market prices updated."));

    AdvanceDayResult {
        next_day,
        logs,
        unlocked_theme,
        forced_screen,
        state: state.clone(),
    }
}

pub fn accept_bailout_loan(state: &mut CoreGameState) -> Loan {
    let loan_type = if state.loan_strike == 0 {
        LoanType::BANK
    } else {
        LoanType::SHARK
    };
    let principal = 50_000i64;
    let interest_rate = if loan_type == LoanType::BANK {
        0.18
    } else {
        0.45
    };
    let total_due = (((principal as f64) * (1.0 + interest_rate) / 100.0).round() as i64) * 100;
    let days_remaining = if loan_type == LoanType::BANK { 4 } else { 3 };

    let loan = Loan {
        id: format!("loan-{}-{}", state.day, state.loan_strike + 1),
        loan_type,
        principal,
        interest_rate,
        total_due,
        days_remaining,
        is_paid: false,
    };

    state.money += principal;
    state.loan_strike += 1;
    state.active_loan = Some(loan.clone());
    loan
}
