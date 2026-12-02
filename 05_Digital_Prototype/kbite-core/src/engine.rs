use crate::economy::{
    accept_bailout_loan, advance_day_state, check_bankruptcy, checkout_market,
    generate_daily_market, parse_market_order, AdvanceDayResult, CartCheckoutItem,
    MarketOrderParseResult,
};
use crate::korean::{execute_sov_step, SovExecutionResult, SovStepInput};
use crate::models::{
    CoreGameState, DayHistory, GameData, GameSettings, GameState, InventoryBatch, Location,
    MarketCache, PolitenessLevel, ThemeColor, TruckConfig, UnlockNotification,
};
use crate::shift::{
    complete_serving_shift, evaluate_greeting, spawn_customer, GreetingEvaluation,
    ShiftCompleteResult, SpawnCustomerParams, SpawnCustomerResult,
};
use serde::{Deserialize, Serialize};
use std::collections::BTreeMap;
use ts_rs::TS;

#[derive(Debug, Clone, Serialize, Deserialize, TS)]
#[ts(export)]
#[serde(tag = "type", rename_all = "camelCase")]
pub enum GameAction {
    SetScreen {
        screen: GameState,
    },
    UpdateSettings {
        settings: GameSettings,
    },
    SetTutorialFlag {
        flag: String,
        seen: bool,
    },
    SkipAllTutorials,
    SelectLocation {
        location: Location,
    },
    SetCurrentLocation {
        location: Option<Location>,
    },
    EnsureDailyMarket {
        #[ts(type = "number")]
        seed: u64,
    },
    ParseMarketOrder {
        #[serde(rename = "orderStr")]
        order_str: String,
        #[serde(rename = "cartTotals")]
        cart_totals: BTreeMap<String, u32>,
        #[serde(rename = "isTutorialStep1")]
        is_tutorial_step_1: bool,
    },
    CheckoutMarket {
        cart: Vec<CartCheckoutItem>,
        #[serde(rename = "deliveryType")]
        delivery_type: String,
    },
    TrashSpoiled,
    UnlockRecipe {
        #[serde(rename = "recipeId")]
        recipe_id: String,
    },
    SetActiveMenu {
        menu: Vec<String>,
    },
    PurchaseUpgrade {
        #[serde(rename = "upgradeId")]
        upgrade_id: String,
        name: String,
        #[ts(type = "number")]
        cost: i64,
        tier: u32,
    },
    CustomizeTruck {
        config: TruckConfig,
        #[ts(type = "number")]
        cost: i64,
    },
    SpawnCustomer {
        params: SpawnCustomerParams,
    },
    EnsureTutorialOnion,
    SubmitGreeting {
        chosen: PolitenessLevel,
        required: PolitenessLevel,
        #[serde(rename = "currentPatience")]
        current_patience: i32,
    },
    ExecuteSovStep {
        input: SovStepInput,
    },
    CompleteShift {
        #[ts(type = "number")]
        #[serde(rename = "totalEarned")]
        total_earned: i64,
        #[serde(rename = "totalRepBonus")]
        total_rep_bonus: i32,
        #[serde(rename = "wrongParticles")]
        wrong_particles: u32,
        #[serde(rename = "perfectStreak")]
        perfect_streak: u32,
        #[serde(rename = "locationId")]
        location_id: Option<String>,
    },
    CompleteAlba {
        #[ts(type = "number")]
        earned: i64,
    },
    AcceptBailout,
    AdvanceDay,
    RestartGame,
    DevGrant {
        #[ts(type = "number")]
        #[serde(rename = "moneyDelta")]
        money_delta: i64,
        #[serde(rename = "repDelta")]
        rep_delta: i32,
    },
    DevUnlockAll,
    DevSetRecipes {
        recipes: Vec<String>,
    },
}

#[derive(Debug, Clone, Serialize, Deserialize, TS)]
#[ts(export)]
#[serde(rename_all = "camelCase")]
pub struct StepOutcome {
    pub state: CoreGameState,
    pub logs: Vec<String>,
    pub unlocked_themes: Vec<UnlockNotification>,
    pub screen_override: Option<GameState>,
    pub sov_result: Option<SovExecutionResult>,
    pub greeting_eval: Option<GreetingEvaluation>,
    pub spawn_result: Option<SpawnCustomerResult>,
    pub market_parse: Option<MarketOrderParseResult>,
    pub advance_day_result: Option<AdvanceDayResult>,
    pub shift_complete_result: Option<ShiftCompleteResult>,
    pub feedback: Option<String>,
}

fn empty_outcome(state: &CoreGameState) -> StepOutcome {
    StepOutcome {
        state: state.clone(),
        logs: Vec::new(),
        unlocked_themes: Vec::new(),
        screen_override: None,
        sov_result: None,
        greeting_eval: None,
        spawn_result: None,
        market_parse: None,
        advance_day_result: None,
        shift_complete_result: None,
        feedback: None,
    }
}

fn recompute_storage_cap(state: &mut CoreGameState) {
    let has_wide_prep = state.unlocked_upgrades.iter().any(|u| u == "8");
    let has_chassis = state.unlocked_upgrades.iter().any(|u| u == "4");
    let computed = 10 + if has_wide_prep { 5 } else { 0 } + if has_chassis { 15 } else { 0 };
    state.inventory.max_storage = computed.min(30);
}

/// Single authoritative reducer: executes one `GameAction` against `CoreGameState` using `GameData`.
pub fn step(
    data: &GameData,
    state: &mut CoreGameState,
    action: GameAction,
) -> Result<StepOutcome, String> {
    state.normalize();
    let mut out = empty_outcome(state);

    match action {
        GameAction::SetScreen { screen } => {
            state.game_screen = screen;
            out.screen_override = Some(screen);
        }
        GameAction::UpdateSettings { settings } => {
            state.game_settings = settings;
        }
        GameAction::SetTutorialFlag { flag, seen } => match flag.as_str() {
            "research" => state.has_seen_research_tutorial = seen,
            "kitchen" => state.has_seen_kitchen_tutorial = seen,
            "market" => state.has_seen_market_tutorial = seen,
            "shop" => state.has_seen_shop_tutorial = seen,
            _ => return Err(format!("Unknown tutorial flag: {flag}")),
        },
        GameAction::SkipAllTutorials => {
            state.has_seen_shop_tutorial = true;
            state.has_seen_kitchen_tutorial = true;
            state.has_seen_research_tutorial = true;
            state.has_seen_market_tutorial = true;
            state.game_settings.is_color_setting_unlocked = true;
            state.game_screen = GameState::MENU;
            out.screen_override = Some(GameState::MENU);
            out.logs
                .push("> TUTORIAL SKIPPED. Advancing to Day 001...".to_string());
        }
        GameAction::SelectLocation { location } => {
            if location.id == "univ" && !state.permits.iter().any(|p| p == "univ") {
                return Err("Campus Parking Permit required for University.".to_string());
            }
            if location.id == "park" && !state.permits.iter().any(|p| p == "park") {
                return Err("Park Permit required for Park Sector.".to_string());
            }
            if location.id == "business" && !state.permits.iter().any(|p| p == "business") {
                return Err("Business District Permit required.".to_string());
            }
            if state.gas < location.fuel_cost {
                return Err("NOT ENOUGH FUEL!".to_string());
            }
            state.gas = (state.gas - location.fuel_cost).clamp(0, 100);
            let loc_name = location.name.clone();
            let fuel_cost = location.fuel_cost;
            state.current_location = Some(location);
            state.game_screen = GameState::SERVING;
            out.screen_override = Some(GameState::SERVING);
            out.logs
                .push(format!("Deployed to {loc_name}. Fuel: -{fuel_cost}%"));
        }
        GameAction::SetCurrentLocation { location } => {
            state.current_location = location;
        }
        GameAction::EnsureDailyMarket { seed } => {
            if state.market_cache.day != state.day as i32 || state.market_cache.catalog.is_empty() {
                let catalog = generate_daily_market(data, state.day, state.reputation, seed);
                state.market_cache = MarketCache {
                    day: state.day as i32,
                    catalog,
                };
            }
        }
        GameAction::ParseMarketOrder {
            order_str,
            cart_totals,
            is_tutorial_step_1,
        } => {
            let parsed = parse_market_order(
                &order_str,
                &state.market_cache.catalog,
                &state.inventory,
                &cart_totals,
                is_tutorial_step_1,
            );
            out.market_parse = Some(parsed);
        }
        GameAction::CheckoutMarket {
            cart,
            delivery_type,
        } => {
            let res = checkout_market(
                state.money,
                state.gas,
                &state.inventory,
                &cart,
                &delivery_type,
            )?;
            state.money = res.new_money;
            state.gas = res.new_gas;
            state.inventory = res.new_inventory;
            out.logs
                .push("Restock complete. Inventory updated.".to_string());

            let next = if check_bankruptcy(
                state.money,
                &state.inventory,
                state.gas,
                state.active_loan.as_ref(),
            ) {
                out.logs.push(
                    "CRITICAL: Bankruptcy imminent. Initiating Bailout Protocol...".to_string(),
                );
                GameState::BAILOUT
            } else {
                GameState::MENU
            };
            state.game_screen = next;
            out.screen_override = Some(next);
        }
        GameAction::TrashSpoiled => {
            let spoiled_count = state
                .inventory
                .batches
                .iter()
                .filter(|b| b.days_left == 0)
                .count();
            if spoiled_count == 0 {
                return Err("NO SPOILED ITEMS TO TRASH.".to_string());
            }
            state.inventory.batches.retain(|b| b.days_left != 0);
            state.reputation = (state.reputation - 2).clamp(0, 100);
            let msg = format!("TRASHED {spoiled_count} BATCHES. REPUTATION -2");
            out.feedback = Some(msg);
            out.logs.push(format!(
                "Inventory cleaned. Reputation: -2 (now {})",
                state.reputation
            ));

            let next = if check_bankruptcy(
                state.money,
                &state.inventory,
                state.gas,
                state.active_loan.as_ref(),
            ) {
                out.logs.push(
                    "CRITICAL: Bankruptcy imminent. Initiating Bailout Protocol...".to_string(),
                );
                GameState::BAILOUT
            } else {
                GameState::MENU
            };
            state.game_screen = next;
            out.screen_override = Some(next);
        }
        GameAction::UnlockRecipe { recipe_id } => {
            if !state.unlocked_recipes.contains(&recipe_id) {
                state.unlocked_recipes.push(recipe_id.clone());
                state.dishes_mastered += 1;
                state.reputation = (state.reputation + 5).min(100);
                out.logs.push(format!(
                    "KITCHEN: Recipe \"{recipe_id}\" synthesized. New menu item unlocked!"
                ));
            }
        }
        GameAction::SetActiveMenu { menu } => {
            if !menu.is_empty() {
                state.active_menu = menu;
            }
        }
        GameAction::PurchaseUpgrade {
            upgrade_id,
            name,
            cost,
            tier,
        } => {
            if state.unlocked_upgrades.contains(&upgrade_id) {
                return Err("UPGRADE ALREADY UNLOCKED.".to_string());
            }
            if tier == 2 {
                // Tier 1 upgrade IDs in ResearchCenter: 11, 2, 7, 12, 8, 1, 13
                let tier1_ids = ["11", "2", "7", "12", "8", "1", "13"];
                let tier1_count = state
                    .unlocked_upgrades
                    .iter()
                    .filter(|id| tier1_ids.contains(&id.as_str()))
                    .count();
                if tier1_count < 2 {
                    return Err(
                        "TIER 2 LOCKED: PURCHASE AT LEAST 2 UPGRADES FROM TIER 1.".to_string()
                    );
                }
            }
            if upgrade_id == "6" && state.reputation < 80 {
                return Err(
                    "THE BUSINESS DISTRICT HASN'T NOTICED YOU YET. NEED 4 STARS (80 REP)."
                        .to_string(),
                );
            }
            if upgrade_id == "7" && (state.reputation < 60 || state.day < 3) {
                return Err(
                    "NOT READY FOR CAMPUS. NEED DAY 3 AND 3-STAR REPUTATION (60).".to_string(),
                );
            }

            let is_tutorial_refund = !state.has_seen_research_tutorial && upgrade_id == "11";
            if !is_tutorial_refund && state.money < cost {
                return Err(format!("NOT ENOUGH WON. YOU NEED {cost}₩."));
            }
            if !is_tutorial_refund {
                state.money -= cost;
            } else {
                out.logs.push(format!(
                    "TUTORIAL BONUS: Research cost for {name} refunded!"
                ));
            }

            state.unlocked_upgrades.push(upgrade_id.clone());

            match upgrade_id.as_str() {
                "3" => {
                    state.is_extended_belt_unlocked = true;
                    out.logs
                        .push("TRUCK UPGRADE: Advanced SOV Engine installed.".to_string());
                }
                "11" => {
                    state.has_fryer = true;
                    out.logs.push(
                        "EQUIPMENT UNLOCKED: Deep Fryer installed. You can now cook fries!"
                            .to_string(),
                    );
                }
                "13" => {
                    state.has_beverage_station = true;
                    out.logs.push(
                        "EQUIPMENT UNLOCKED: Beverage Station installed. Soda and Juice unlocked!"
                            .to_string(),
                    );
                }
                "1" => {
                    state.truck_config.has_double_tires = true;
                }
                "8" => {
                    recompute_storage_cap(state);
                    out.logs.push(
                        "TRUCK UPGRADE: Wide Prep Board installed. +5 Dry Slots.".to_string(),
                    );
                }
                "4" => {
                    recompute_storage_cap(state);
                    out.logs
                        .push("TRUCK UPGRADE: Chassis expanded (up to 30 slots).".to_string());
                }
                "5" => {
                    state.inventory.shelf_life_modifier = 2;
                    out.logs.push(
                        "TRUCK UPGRADE: Mini-Fridge installed. Freshness extended.".to_string(),
                    );
                }
                "6" => {
                    if !state.permits.iter().any(|p| p == "business") {
                        state.permits.push("business".to_string());
                    }
                    out.logs
                        .push("PERMIT ACQUIRED: Business District access granted.".to_string());
                }
                "7" => {
                    if !state.permits.iter().any(|p| p == "univ") {
                        state.permits.push("univ".to_string());
                    }
                    out.logs
                        .push("PERMIT ACQUIRED: Campus Parking Permit granted.".to_string());
                }
                "12" => {
                    if !state.permits.iter().any(|p| p == "park") {
                        state.permits.push("park".to_string());
                    }
                    out.logs
                        .push("PERMIT ACQUIRED: Park Sector Permit granted.".to_string());
                }
                "9" => {
                    out.logs.push(
                        "TRUCK UPGRADE: Auto-Fryer installed. Object particles automated."
                            .to_string(),
                    );
                }
                _ => {}
            }

            out.logs
                .push(format!("Research started: {name}. Cost: {cost} KRW."));
        }
        GameAction::CustomizeTruck { config, cost } => {
            if state.money < cost {
                return Err(format!("NOT ENOUGH WON FOR TUNING ({cost}₩)."));
            }
            state.money -= cost;
            let adj_text = config.adjective.text.clone();
            let col_text = config.color.text.clone();
            state.truck_config = config;
            state.game_screen = GameState::MENU;
            out.screen_override = Some(GameState::MENU);
            out.logs.push(format!(
                "TUNING COMPLETE: Truck updated to [{adj_text} {col_text}]. Cost: {cost}₩"
            ));
        }
        GameAction::EnsureTutorialOnion => {
            if state.day == 0 && !state.has_seen_shop_tutorial {
                let has_onion = state.inventory.batches.iter().any(|b| b.id == "onion");
                if !has_onion {
                    state.inventory.batches.push(InventoryBatch {
                        id: "onion".to_string(),
                        quantity: 10,
                        days_left: 3,
                    });
                    out.logs
                        .push("> AUTO-RESTORE: Tutorial Onion stock re-injected.".to_string());
                }
            }
        }
        GameAction::SpawnCustomer { params } => {
            let spawned = spawn_customer(data, &params);
            out.spawn_result = Some(spawned);
        }
        GameAction::SubmitGreeting {
            chosen,
            required,
            current_patience,
        } => {
            let eval = evaluate_greeting(chosen, required, current_patience);
            out.greeting_eval = Some(eval);
        }
        GameAction::ExecuteSovStep { input } => {
            let res = execute_sov_step(data, &state.inventory, &input);
            state.inventory = res.updated_inventory.clone();
            out.sov_result = Some(res);
        }
        GameAction::CompleteShift {
            total_earned,
            total_rep_bonus,
            wrong_particles,
            perfect_streak,
            location_id,
        } => {
            let res = complete_serving_shift(
                state,
                data,
                total_earned,
                total_rep_bonus,
                wrong_particles,
                perfect_streak,
                location_id.as_deref(),
            );
            state.game_screen = res.next_screen;
            out.logs.extend(res.logs.clone());
            out.unlocked_themes.extend(res.unlocked_themes.clone());
            out.screen_override = Some(res.next_screen);
            out.shift_complete_result = Some(res);
        }
        GameAction::CompleteAlba { earned } => {
            state.money += earned;
            state.history.push(DayHistory {
                day: state.day,
                earnings: earned,
                is_alba: true,
                clear: true,
            });
            state.game_screen = GameState::MENU;
            out.screen_override = Some(GameState::MENU);
            out.logs
                .push(format!("ALBA COMPLETE: Earned {earned}₩. Funds updated."));
        }
        GameAction::AcceptBailout => {
            let loan = accept_bailout_loan(state);
            state.game_screen = GameState::MENU;
            out.screen_override = Some(GameState::MENU);
            out.logs.push(format!(
                "LOAN ACCEPTED: Received {}₩. Repay {}₩ in {} days.",
                loan.principal, loan.total_due, loan.days_remaining
            ));
        }
        GameAction::AdvanceDay => {
            let adv = advance_day_state(state, data);
            out.logs.extend(adv.logs.clone());
            if let Some(ref u) = adv.unlocked_theme {
                out.unlocked_themes.push(u.clone());
            }
            if let Some(forced) = adv.forced_screen {
                state.game_screen = forced;
                out.screen_override = Some(forced);
            }
            out.advance_day_result = Some(adv);
        }
        GameAction::RestartGame => {
            let settings_keep = state.game_settings.clone();
            *state = CoreGameState {
                game_screen: GameState::MENU,
                game_settings: GameSettings {
                    is_color_setting_unlocked: false,
                    theme_color: ThemeColor::GREEN,
                    unlocked_themes: vec![
                        ThemeColor::GREEN,
                        ThemeColor::AMBER,
                        ThemeColor::CYAN,
                        ThemeColor::MONOCHROME,
                    ],
                    ..settings_keep
                },
                ..CoreGameState::default()
            };
            out.screen_override = Some(GameState::MENU);
            out.logs.extend([
                "> SYSTEM REBOOT COMPLETE: Logistics initialized.".to_string(),
                "> STARTUP GRANT: 100,000₩ (십만 원) redeployed.".to_string(),
                "> INVENTORY CHECK: Inherited stock found (12 Buns, 10 Beefs, 5 Cheese, 5 Onions)."
                    .to_string(),
                "> LINGUISTICS: Particle Cogs [이/가] [을/를] online.".to_string(),
            ]);
        }
        GameAction::DevGrant {
            money_delta,
            rep_delta,
        } => {
            state.money = (state.money + money_delta).max(0);
            state.reputation = (state.reputation + rep_delta).clamp(0, 100);
        }
        GameAction::DevUnlockAll => {
            state.unlocked_recipes = vec![
                "burger".to_string(),
                "cheeseburger".to_string(),
                "fries".to_string(),
                "kimchiburger".to_string(),
                "soda".to_string(),
                "juice".to_string(),
            ];
            state.has_seen_shop_tutorial = true;
            state.has_seen_kitchen_tutorial = true;
            state.has_seen_research_tutorial = true;
            state.has_seen_market_tutorial = true;
            state.game_settings.is_color_setting_unlocked = true;
            out.logs.push("DEV: UNLOCKED EVERYTHING".to_string());
        }
        GameAction::DevSetRecipes { recipes } => {
            state.unlocked_recipes = recipes;
        }
    }

    out.state = state.clone();
    Ok(out)
}
