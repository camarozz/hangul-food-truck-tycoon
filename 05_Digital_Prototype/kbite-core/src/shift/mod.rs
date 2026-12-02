use crate::economy::{advance_day_state, Rng64};
use crate::models::{
    CoreGameState, Customer, CustomerArchetype, CustomerTypeConfig, DayHistory, GameData,
    GameState, GreetingPhrase, GreetingsConfig, OrderQueueItem, PolitenessLevel, ThemeColor,
    UnlockNotification,
};
use serde::{Deserialize, Serialize};
use ts_rs::TS;

#[derive(Debug, Clone, Serialize, Deserialize, TS)]
#[ts(export)]
#[serde(rename_all = "camelCase")]
pub struct GreetingEvaluation {
    pub is_perfect: bool,
    pub is_good_enough: bool,
    pub new_patience: i32,
    pub feedback_message: String,
}

/// Evaluates the 3-tier Korean honorific Vibe Check (`FORMAL`, `POLITE`, `CASUAL`).
pub fn evaluate_greeting(
    chosen: PolitenessLevel,
    required: PolitenessLevel,
    current_patience: i32,
) -> GreetingEvaluation {
    let is_perfect = chosen == required;
    let is_good_enough = !is_perfect && chosen == PolitenessLevel::POLITE;

    let (new_patience, feedback_message) = if is_perfect {
        (
            (current_patience + 25).min(100),
            "PERFECT GREETING! +25% PATIENCE".to_string(),
        )
    } else if is_good_enough {
        (
            (current_patience + 10).min(100),
            "GOOD ENOUGH. +10% PATIENCE".to_string(),
        )
    } else {
        (
            (current_patience - 30).max(10),
            "TOO CASUAL / TOO FORMAL. PATIENCE -30%".to_string(),
        )
    };

    GreetingEvaluation {
        is_perfect,
        is_good_enough,
        new_patience,
        feedback_message,
    }
}

/// Calculates customer spawn delay in ms based on `day` and `reputation` (0..=100 -> 0..=5 stars).
pub fn calculate_spawn_delay(day: u32, reputation: i32, rand_0_to_1: f64) -> u32 {
    if day <= 1 {
        return (2000.0 + rand_0_to_1 * 1000.0).round() as u32;
    }
    let stars = (reputation / 20).clamp(0, 5);
    let base_delay = 8000i32;
    let rep_reduction = stars * 1000;
    let variance = (rand_0_to_1 * 2000.0 - 1000.0).round() as i32;
    (base_delay - rep_reduction + variance).max(2000) as u32
}

#[derive(Debug, Clone, Serialize, Deserialize, TS)]
#[ts(export)]
pub struct ActiveGreetingsSet {
    pub formal: GreetingPhrase,
    pub polite: GreetingPhrase,
    pub casual: GreetingPhrase,
}

#[derive(Debug, Clone, Serialize, Deserialize, TS)]
#[ts(export)]
#[serde(rename_all = "camelCase")]
pub struct SpawnCustomerParams {
    pub location_id: String,
    pub day: u32,
    pub reputation: i32,
    pub has_seen_shop_tutorial: bool,
    pub served_count: u32,
    pub active_menu: Vec<String>,
    #[ts(type = "number")]
    pub seed: u64,
}

#[derive(Debug, Clone, Serialize, Deserialize, TS)]
#[ts(export)]
#[serde(rename_all = "camelCase")]
pub struct SpawnCustomerResult {
    pub customer: Customer,
    pub order_queue: Vec<OrderQueueItem>,
    pub patience: i32,
    pub patience_multiplier: f64,
    pub shift_tutorial_step: u32,
    pub greetings: ActiveGreetingsSet,
}

fn pick_greetings(cfg: &GreetingsConfig, rng: &mut Rng64) -> ActiveGreetingsSet {
    let pick = |list: &[GreetingPhrase], r: &mut Rng64| -> GreetingPhrase {
        if list.is_empty() {
            GreetingPhrase {
                ko: String::new(),
                en: String::new(),
            }
        } else {
            list[r.next_usize(list.len())].clone()
        }
    };
    ActiveGreetingsSet {
        formal: pick(&cfg.formal, rng),
        polite: pick(&cfg.polite, rng),
        casual: pick(&cfg.casual, rng),
    }
}

pub fn parse_order_modifiers(raw_order: &str) -> (Vec<String>, Vec<String>) {
    let mut mods = Vec::new();
    let mut negs = Vec::new();

    if raw_order.contains("양파") {
        if raw_order.contains("없이") || raw_order.contains("빼주세요") {
            negs.push("- 양파".to_string());
        } else if raw_order.contains("추가") {
            mods.push("+ 양파".to_string());
        }
    }

    if raw_order.contains("매운 소스")
        || raw_order.contains("맵게")
        || raw_order.contains("맵지 않게")
    {
        if raw_order.contains("맵지 않게")
            || raw_order.contains("없이")
            || raw_order.contains("빼주세요")
        {
            negs.push("- 매운 소스".to_string());
        } else if raw_order.contains("추가") || raw_order.contains("맵게") {
            mods.push("+ 매운 소스".to_string());
        }
    }

    (mods, negs)
}

/// Spawns either a scripted Day-0 tutorial customer (stages 0..=2) or a dynamic location-weighted customer.
pub fn spawn_customer(game_data: &GameData, params: &SpawnCustomerParams) -> SpawnCustomerResult {
    let mut rng = Rng64::new(
        params
            .seed
            .wrapping_add((params.served_count as u64).wrapping_mul(7919)),
    );

    let find_type = |arch: CustomerArchetype| -> CustomerTypeConfig {
        game_data
            .customer_dialogue
            .customer_types
            .iter()
            .find(|t| t.customer_type == arch)
            .cloned()
            .unwrap_or(CustomerTypeConfig {
                customer_type: arch,
                politeness: match arch {
                    CustomerArchetype::STUDENT => PolitenessLevel::CASUAL,
                    CustomerArchetype::STANDARD => PolitenessLevel::POLITE,
                    CustomerArchetype::VIP => PolitenessLevel::FORMAL,
                },
                label: format!("{arch:?}"),
            })
    };

    let greetings = pick_greetings(&game_data.customer_dialogue.greetings, &mut rng);

    // Scripted Tutorial Sequence (Day 0, customers 0..=2)
    if !params.has_seen_shop_tutorial && params.served_count < 3 {
        let stage_idx = params.served_count as usize;
        let (type_cfg, raw_order, modifiers, modifier_label) = match stage_idx {
            0 => (
                find_type(CustomerArchetype::STUDENT),
                "버거 하나 주세요".to_string(),
                Vec::new(),
                String::new(),
            ),
            1 => (
                find_type(CustomerArchetype::STANDARD),
                "양파 추가해주세요. 버거 하나 주세요".to_string(),
                vec!["+ 양파".to_string()],
                "양파 추가".to_string(),
            ),
            _ => (
                find_type(CustomerArchetype::VIP),
                "매운 소스 추가해주세요. 버거 하나 주세요".to_string(),
                vec!["+ 매운 소스".to_string()],
                "매운 소스 추가".to_string(),
            ),
        };

        let burger_recipe = game_data
            .recipes
            .get("burger")
            .map(|r| r.requirements.clone())
            .unwrap_or_default();

        let item = OrderQueueItem {
            item_type: "burger".to_string(),
            name: "버거".to_string(),
            icon: "🍔".to_string(),
            visual: "[🍔]".to_string(),
            recipe: burger_recipe,
            completed: false,
            is_completed: false,
            cooked_result: None,
            modifier: modifier_label,
            instance_id: format!("burger-{}-{stage_idx}", params.seed),
            item_id: None,
        };
        let queue = vec![item];

        let customer = Customer {
            id: format!("tutorial-{stage_idx}"),
            name: type_cfg.label,
            customer_type: type_cfg.customer_type,
            order: "burger".to_string(),
            target_items: queue.clone(),
            count: 1,
            picky: !modifiers.is_empty(),
            modifiers,
            negated_modifiers: Vec::new(),
            raw_order,
            politeness_required: type_cfg.politeness,
            ticket_id: 100 + params.served_count,
        };

        return SpawnCustomerResult {
            customer,
            order_queue: queue,
            patience: 100,
            patience_multiplier: 0.5,
            shift_tutorial_step: params.served_count + 1,
            greetings,
        };
    }

    // Normal random spawn
    let possible_types: Vec<CustomerTypeConfig> = game_data
        .customer_dialogue
        .customer_types
        .iter()
        .filter(|t| match params.location_id.as_str() {
            "univ" => t.customer_type == CustomerArchetype::STUDENT,
            "business" => {
                t.customer_type == CustomerArchetype::VIP
                    || t.customer_type == CustomerArchetype::STANDARD
            }
            _ => true,
        })
        .cloned()
        .collect();

    let type_info = if possible_types.is_empty() {
        find_type(CustomerArchetype::STANDARD)
    } else {
        possible_types[rng.next_usize(possible_types.len())].clone()
    };

    let menu_pool = if params.active_menu.is_empty() {
        vec!["burger".to_string()]
    } else {
        params.active_menu.clone()
    };

    let num_items = menu_pool
        .len()
        .min(if rng.next_f64() > 0.7 { 2 } else { 1 });
    let mut shuffled = menu_pool;
    for i in (1..shuffled.len()).rev() {
        let j = rng.next_usize(i + 1);
        shuffled.swap(i, j);
    }
    let selected_ids: Vec<String> = shuffled.into_iter().take(num_items).collect();

    let mut target_items: Vec<OrderQueueItem> = selected_ids
        .iter()
        .enumerate()
        .map(|(idx, id)| {
            let recipe_entry = game_data.recipes.get(id);
            let ko_name = recipe_entry
                .map(|r| r.ko_name.clone())
                .unwrap_or_else(|| id.clone());
            let icon = recipe_entry
                .map(|r| r.icon.clone())
                .unwrap_or_else(|| "🍔".to_string());
            let reqs = recipe_entry
                .map(|r| r.requirements.clone())
                .unwrap_or_default();

            OrderQueueItem {
                item_type: id.clone(),
                name: ko_name,
                visual: format!("[{icon}]"),
                icon,
                recipe: reqs,
                completed: false,
                is_completed: false,
                cooked_result: None,
                modifier: String::new(),
                instance_id: format!("{id}-{}-{idx}", params.seed),
                item_id: None,
            }
        })
        .collect();

    let mut is_picky = rng.next_f64() > 0.4;
    if params.location_id == "business" {
        is_picky = true;
    }

    let mut raw_order = format!(
        "{} 주세요",
        target_items
            .iter()
            .map(|item| format!("{} 하나", item.name))
            .collect::<Vec<_>>()
            .join(", ")
    );

    if is_picky && !target_items.is_empty() && target_items[0].item_type.contains("burger") {
        if rng.next_f64() > 0.5 {
            raw_order = format!("양파 추가해주세요. {raw_order}");
            target_items[0].modifier = "양파 추가".to_string();
        } else {
            raw_order = format!("매운 소스 추가해주세요. {raw_order}");
            target_items[0].modifier = "매운 소스 추가".to_string();
        }
    }

    let (mods, negs) = parse_order_modifiers(&raw_order);
    let ticket_id = (rng.next_usize(100)) as u32;

    let customer = Customer {
        id: format!("cust-{}", rng.next_u64()),
        name: type_info.label,
        customer_type: type_info.customer_type,
        order: target_items[0].item_type.clone(),
        target_items: target_items.clone(),
        count: num_items as u32,
        picky: is_picky,
        modifiers: mods,
        negated_modifiers: negs,
        raw_order,
        politeness_required: type_info.politeness,
        ticket_id,
    };

    SpawnCustomerResult {
        customer,
        order_queue: target_items,
        patience: 100,
        patience_multiplier: 1.0,
        shift_tutorial_step: 0,
        greetings,
    }
}

#[derive(Debug, Clone, Serialize, Deserialize, TS)]
#[ts(export)]
#[serde(rename_all = "camelCase")]
pub struct ShiftCompleteResult {
    #[ts(type = "number")]
    pub final_earned: i64,
    pub next_screen: GameState,
    pub logs: Vec<String>,
    pub unlocked_themes: Vec<UnlockNotification>,
    pub state: CoreGameState,
}

/// Finalizes a serving shift, calculating tips, location bonus, reputation multiplier,
/// event demand boost, theme unlocks (`GOLD`, `GLITCH`, `NEON_PINK`), and advances the day.
pub fn complete_serving_shift(
    state: &mut CoreGameState,
    game_data: &GameData,
    total_earned: i64,
    total_rep_bonus: i32,
    wrong_particles: u32,
    perfect_streak: u32,
    location_id: Option<&str>,
) -> ShiftCompleteResult {
    let mut logs = Vec::new();
    let mut unlocked_themes = Vec::new();
    let started_day = state.day;

    if !state.has_seen_shop_tutorial {
        state.has_seen_shop_tutorial = true;
        state.game_settings.is_color_setting_unlocked = true;
    }

    let mut demand_multiplier = 1.0f64;
    if let Some(ev) = game_data
        .calendar_events
        .iter()
        .find(|e| e.day == started_day && e.demand_modifiers.is_some())
    {
        if let Some(ref mods) = ev.demand_modifiers {
            for &val in mods.values() {
                if val > demand_multiplier {
                    demand_multiplier = val;
                }
            }
            logs.push(format!(
                "EVENT BOOST: {} → ×{demand_multiplier:.1} earnings",
                ev.title
            ));
        }
    }

    let tip_rate = if perfect_streak >= 3 { 0.25 } else { 0.12 };
    let tip = ((total_earned as f64) * tip_rate).floor() as i64;
    let location_bonus = if location_id == Some("univ") {
        ((total_earned as f64) * 0.15).floor() as i64
    } else {
        0
    };
    let rep_multiplier_bonus =
        ((total_earned as f64) * ((state.reputation as f64) / 200.0)).floor() as i64;
    let final_earned = (((total_earned + tip + location_bonus + rep_multiplier_bonus) as f64)
        * demand_multiplier)
        .round() as i64;

    state.money += final_earned;
    state.reputation = (state.reputation + total_rep_bonus).clamp(0, 100);
    logs.push(format!("Shift complete. Total Earned: {final_earned}₩"));
    state.history.push(DayHistory {
        day: started_day,
        earnings: final_earned,
        is_alba: false,
        clear: true,
    });

    let mut try_unlock = |theme: ThemeColor, milestone: &str, reward: &str| {
        if !state.game_settings.unlocked_themes.contains(&theme) {
            state.game_settings.unlocked_themes.push(theme);
            unlocked_themes.push(UnlockNotification {
                milestone: milestone.to_string(),
                reward: reward.to_string(),
                theme,
            });
            logs.push(format!("SYSTEM: New Terminal Theme Unlocked: {theme:?}!"));
        }
    };

    if final_earned >= 1_000_000 {
        try_unlock(
            ThemeColor::GOLD,
            "Chaebol Executive",
            "CRT PHOSPHOR COLOR: GOLD / YELLOW",
        );
    }
    if wrong_particles >= 50 {
        try_unlock(
            ThemeColor::GLITCH,
            "Syntax Error",
            "CRT PHOSPHOR COLOR: GLITCH GREY",
        );
    }
    if location_id == Some("univ") && perfect_streak >= 30 {
        try_unlock(
            ThemeColor::NEON_PINK,
            "Night Market",
            "CRT PHOSPHOR COLOR: NEON PINK",
        );
    }

    state.stats.wrong_particles += wrong_particles;
    state.stats.max_daily_profit = state.stats.max_daily_profit.max(final_earned);
    state.stats.lifetime_revenue += final_earned;
    if location_id == Some("univ") {
        state.stats.university_perfect_streak =
            state.stats.university_perfect_streak.max(perfect_streak);
    }

    let adv = advance_day_state(state, game_data);
    logs.extend(adv.logs);
    if let Some(u) = adv.unlocked_theme {
        unlocked_themes.push(u);
    }

    let next_screen = if let Some(forced) = adv.forced_screen {
        forced
    } else if started_day == 0 {
        logs.push("> ORIENTATION COMPLETE. Full system access granted.".to_string());
        GameState::MENU
    } else {
        GameState::CALENDAR
    };

    ShiftCompleteResult {
        final_earned,
        next_screen,
        logs,
        unlocked_themes,
        state: state.clone(),
    }
}
