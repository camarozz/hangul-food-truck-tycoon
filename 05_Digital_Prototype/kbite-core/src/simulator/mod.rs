use crate::economy::{
    accept_bailout_loan, calculate_used_slots, checkout_market, deduct_ingredients,
    generate_daily_market, CartCheckoutItem, Rng64,
};
use crate::models::{CoreGameState, GameData, GameState, PolitenessLevel};
use crate::shift::{
    complete_serving_shift, evaluate_greeting, spawn_customer, SpawnCustomerParams,
};
use serde::{Deserialize, Serialize};
use std::collections::BTreeMap;
use ts_rs::TS;

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize, TS)]
#[ts(export)]
pub enum PlayerSkillArchetype {
    BEGINNER,
    INTERMEDIATE,
    MASTER,
}

#[derive(Debug, Clone, Serialize, Deserialize, TS)]
#[ts(export)]
#[serde(rename_all = "camelCase")]
pub struct SimulationConfig {
    pub runs: u32,
    pub max_days: u32,
    pub archetype: PlayerSkillArchetype,
    #[ts(type = "number")]
    pub base_seed: u64,
}

#[derive(Debug, Clone, Serialize, Deserialize, TS)]
#[ts(export)]
#[serde(rename_all = "camelCase")]
pub struct SimulationReport {
    pub archetype: PlayerSkillArchetype,
    pub runs: u32,
    pub max_days: u32,
    pub survival_rate_pct: f64,
    pub day9_rent_paid_rate_pct: f64,
    pub bank_loan_rate_pct: f64,
    pub shark_loan_rate_pct: f64,
    pub game_over_rate_pct: f64,
    #[ts(type = "number")]
    pub avg_final_money: i64,
    pub avg_final_reputation: i32,
    #[ts(type = "number")]
    pub avg_lifetime_revenue: i64,
}

/// Runs a deterministic Monte Carlo campaign simulation across `cfg.runs` trajectories
/// using the exact `kbite-core` economy, market, spoilage, rent, and shift engines.
pub fn run_economy_simulation(game_data: &GameData, cfg: &SimulationConfig) -> SimulationReport {
    let runs = cfg.runs.max(1);
    let max_days = cfg.max_days.max(1);

    let (customers_per_day, perfect_greet_prob, ruin_prob, target_stock) = match cfg.archetype {
        PlayerSkillArchetype::BEGINNER => (4u32, 0.55f64, 0.18f64, 10u32),
        PlayerSkillArchetype::INTERMEDIATE => (6u32, 0.85f64, 0.05f64, 16u32),
        PlayerSkillArchetype::MASTER => (8u32, 0.98f64, 0.01f64, 20u32),
    };

    let mut survived_count = 0u32;
    let mut day9_rent_paid_count = 0u32;
    let mut bank_loan_count = 0u32;
    let mut shark_loan_count = 0u32;
    let mut game_over_count = 0u32;
    let mut total_final_money = 0i64;
    let mut total_final_rep = 0i64;
    let mut total_lifetime_rev = 0i64;

    for run_idx in 0..runs {
        let run_seed = cfg
            .base_seed
            .wrapping_add((run_idx as u64).wrapping_mul(1_000_000_007));
        let mut rng = Rng64::new(run_seed);

        let mut state = CoreGameState {
            day: 1,
            has_seen_shop_tutorial: true,
            has_seen_market_tutorial: true,
            has_seen_kitchen_tutorial: true,
            has_seen_research_tutorial: true,
            ..CoreGameState::default()
        };

        let mut took_bank_loan = false;
        let mut took_shark_loan = false;
        let mut paid_day9_rent = false;
        let mut is_game_over = false;

        for _day_step in 1..=max_days {
            let current_day = state.day;

            // Recipe progression for Intermediate & Master archetypes
            if cfg.archetype != PlayerSkillArchetype::BEGINNER
                && current_day >= 3
                && state.money >= 95_000
                && !state.unlocked_recipes.contains(&"cheeseburger".to_string())
            {
                state.money -= 25_000;
                state.unlocked_recipes.push("cheeseburger".to_string());
                state.active_menu.push("cheeseburger".to_string());
            }
            if cfg.archetype == PlayerSkillArchetype::MASTER
                && current_day >= 6
                && state.money >= 130_000
                && !state.unlocked_recipes.contains(&"kimchiburger".to_string())
            {
                state.money -= 45_000;
                state.unlocked_recipes.push("kimchiburger".to_string());
                state.active_menu.push("kimchiburger".to_string());
            }

            // 1. Morning Wholesale Market Restock
            let catalog = generate_daily_market(
                game_data,
                current_day,
                state.reputation,
                run_seed.wrapping_add(current_day as u64),
            );
            let mut cart = Vec::new();
            let mut projected_money = state.money;

            // Reserve cash if Day 8 -> 9 rent is approaching for Intermediate/Master
            let rent_reserve = match cfg.archetype {
                PlayerSkillArchetype::MASTER if (6..=8).contains(&current_day) => 110_000,
                PlayerSkillArchetype::INTERMEDIATE if (7..=8).contains(&current_day) => 80_000,
                _ => 15_000,
            };

            for market_item in &catalog {
                if market_item.id == "gas" {
                    if state.gas < 30
                        && projected_money > rent_reserve + market_item.current_price * 20
                    {
                        let cost = market_item.current_price * 20;
                        projected_money -= cost;
                        cart.push(CartCheckoutItem {
                            item: market_item.clone(),
                            quantity: 20,
                            cost,
                        });
                    }
                    continue;
                }

                let is_needed = market_item.id == "beef"
                    || market_item.id == "bun"
                    || market_item.id == "onion"
                    || (market_item.id == "cheese"
                        && state.active_menu.contains(&"cheeseburger".to_string()))
                    || (market_item.id == "kimchi"
                        && state.active_menu.contains(&"kimchiburger".to_string()));

                if !is_needed {
                    continue;
                }

                let current_qty: u32 = state
                    .inventory
                    .batches
                    .iter()
                    .filter(|b| b.id == market_item.id && b.days_left != 0)
                    .map(|b| b.quantity)
                    .sum();

                if current_qty < target_stock
                    && calculate_used_slots(&state.inventory) + (cart.len() as u32)
                        < state.inventory.max_storage
                {
                    let buy_qty = (target_stock - current_qty).min(10);
                    let cost = (buy_qty as i64) * market_item.current_price;
                    if projected_money - cost >= rent_reserve.min(projected_money / 2)
                        && projected_money >= cost
                    {
                        projected_money -= cost;
                        cart.push(CartCheckoutItem {
                            item: market_item.clone(),
                            quantity: buy_qty,
                            cost,
                        });
                    }
                }
            }

            if !cart.is_empty() {
                if let Ok(checkout) =
                    checkout_market(state.money, state.gas, &state.inventory, &cart, "STANDARD")
                {
                    state.money = checkout.new_money;
                    state.gas = checkout.new_gas;
                    state.inventory = checkout.new_inventory;
                }
            }

            // 2. Daily Serving Shift
            let location_id = if cfg.archetype == PlayerSkillArchetype::MASTER && current_day >= 4 {
                "univ"
            } else {
                "residence"
            };

            let mut shift_earned = 0i64;
            let mut shift_rep = 0i32;
            let mut wrong_particles = 0u32;
            let mut perfect_streak = 0u32;

            for served_idx in 0..customers_per_day {
                let spawned = spawn_customer(
                    game_data,
                    &SpawnCustomerParams {
                        location_id: location_id.to_string(),
                        day: current_day,
                        reputation: state.reputation,
                        has_seen_shop_tutorial: true,
                        served_count: served_idx,
                        active_menu: state.active_menu.clone(),
                        seed: rng.next_u64(),
                    },
                );

                // Greeting evaluation
                let chosen_politeness = if rng.next_f64() <= perfect_greet_prob {
                    spawned.customer.politeness_required
                } else {
                    PolitenessLevel::POLITE
                };
                let greet_eval = evaluate_greeting(
                    chosen_politeness,
                    spawned.customer.politeness_required,
                    spawned.patience,
                );
                if greet_eval.is_perfect {
                    perfect_streak += 1;
                } else {
                    perfect_streak = 0;
                }

                // Cook each item in the customer's queue
                for item in &spawned.order_queue {
                    let Some(recipe) = game_data.recipes.get(&item.item_type) else {
                        continue;
                    };
                    let has_stock = recipe.requirements.iter().all(|(ing_id, &req_qty)| {
                        let avail: u32 = state
                            .inventory
                            .batches
                            .iter()
                            .filter(|b| &b.id == ing_id && b.days_left != 0)
                            .map(|b| b.quantity)
                            .sum();
                        avail >= req_qty
                    });

                    if !has_stock {
                        // Out of stock -> Apologize (-1 REP)
                        shift_rep -= 1;
                        continue;
                    }

                    state.inventory = deduct_ingredients(&state.inventory, &recipe.requirements);
                    if item.modifier.contains("양파") {
                        let mut m = BTreeMap::new();
                        m.insert("onion".to_string(), 1);
                        state.inventory = deduct_ingredients(&state.inventory, &m);
                    }

                    if rng.next_f64() < ruin_prob {
                        wrong_particles += 1;
                        shift_rep -= 2;
                    } else {
                        let base_earn = match item.item_type.as_str() {
                            "cheeseburger" => 3500,
                            "kimchiburger" => 4500,
                            "fries" => 1200,
                            "soda" => 1200,
                            "juice" => 1800,
                            _ => 1500,
                        };
                        let garnish_earn = if !item.modifier.is_empty() { 1500 } else { 0 };
                        shift_earned += base_earn + garnish_earn;
                        shift_rep += if item.item_type == "kimchiburger" {
                            12
                        } else if item.item_type == "cheeseburger" {
                            10
                        } else {
                            8
                        };
                    }
                }
            }

            // 3. Complete Shift & Advance Day
            let shift_res = complete_serving_shift(
                &mut state,
                game_data,
                shift_earned,
                shift_rep,
                wrong_particles,
                perfect_streak,
                Some(location_id),
            );

            if shift_res.logs.iter().any(|l| l.starts_with("RENT PAID:")) && state.day == 9 {
                paid_day9_rent = true;
            }

            if shift_res.next_screen == GameState::BAILOUT {
                let loan = accept_bailout_loan(&mut state);
                if loan.loan_type == crate::models::LoanType::BANK {
                    took_bank_loan = true;
                } else {
                    took_shark_loan = true;
                }
            } else if shift_res.next_screen == GameState::GAME_OVER {
                is_game_over = true;
                break;
            }
        }

        if !is_game_over {
            survived_count += 1;
        } else {
            game_over_count += 1;
        }
        if paid_day9_rent {
            day9_rent_paid_count += 1;
        }
        if took_bank_loan {
            bank_loan_count += 1;
        }
        if took_shark_loan {
            shark_loan_count += 1;
        }
        total_final_money += state.money;
        total_final_rep += state.reputation as i64;
        total_lifetime_rev += state.stats.lifetime_revenue;
    }

    let pct = |c: u32| ((c as f64) / (runs as f64) * 1000.0).round() / 10.0;

    SimulationReport {
        archetype: cfg.archetype,
        runs,
        max_days,
        survival_rate_pct: pct(survived_count),
        day9_rent_paid_rate_pct: pct(day9_rent_paid_count),
        bank_loan_rate_pct: pct(bank_loan_count),
        shark_loan_rate_pct: pct(shark_loan_count),
        game_over_rate_pct: pct(game_over_count),
        avg_final_money: total_final_money / (runs as i64),
        avg_final_reputation: (total_final_rep / (runs as i64)) as i32,
        avg_lifetime_revenue: total_lifetime_rev / (runs as i64),
    }
}

/// Runs all 3 player archetypes (`BEGINNER`, `INTERMEDIATE`, `MASTER`) and returns their comparative reports.
pub fn run_all_archetypes_benchmark(
    game_data: &GameData,
    runs_per_archetype: u32,
    max_days: u32,
) -> Vec<SimulationReport> {
    [
        PlayerSkillArchetype::BEGINNER,
        PlayerSkillArchetype::INTERMEDIATE,
        PlayerSkillArchetype::MASTER,
    ]
    .into_iter()
    .map(|arch| {
        run_economy_simulation(
            game_data,
            &SimulationConfig {
                runs: runs_per_archetype,
                max_days,
                archetype: arch,
                base_seed: 2026_1109,
            },
        )
    })
    .collect()
}
