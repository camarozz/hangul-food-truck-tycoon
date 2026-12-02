use crate::economy::deduct_ingredients;
use crate::models::{GameData, GrammarLessonCard, Inventory, OrderQueueItem, Word, WordType};
use serde::{Deserialize, Serialize};
use std::collections::BTreeMap;
use ts_rs::TS;

#[derive(Debug, Clone, Serialize, Deserialize, TS)]
#[ts(export)]
#[serde(rename_all = "camelCase")]
pub struct SovStepInput {
    pub location_slot: Option<Word>,
    pub location_cog: Option<Word>,
    pub object_slot: Option<Word>,
    pub object_cog: Option<Word>,
    pub verb_slot: Option<Word>,
    pub active_item: OrderQueueItem,
    pub current_product: Option<String>,
    pub current_modifiers: Vec<String>,
    pub day: u32,
    pub has_seen_shop_tutorial: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize, TS)]
#[ts(export)]
#[serde(rename_all = "camelCase")]
pub struct SovExecutionResult {
    pub status: String,
    pub ruined_dish: bool,
    pub feedback_message: String,
    pub feedback_type: String,
    #[ts(type = "number")]
    pub earned: i64,
    pub rep_delta: i32,
    pub is_intermediate: bool,
    pub next_product: Option<String>,
    pub next_modifiers: Vec<String>,
    pub output_visual: String,
    pub dynamic_words: Vec<Word>,
    pub sfx: Option<String>,
    pub updated_inventory: Inventory,
    pub error_code: Option<String>,
    pub diagnostic_card: Option<GrammarLessonCard>,
}

/// Offline RAG Retrieval: fetches the matching GrammarLessonCard from `GameData.grammar_knowledge_base`.
pub fn retrieve_grammar_card(game_data: &GameData, code: &str) -> Option<GrammarLessonCard> {
    game_data.grammar_knowledge_base.get(code).cloned()
}

/// Returns stock count for a word (`-1` represents `Infinity` for infinite garnishes like `spicy_sauce`).
pub fn get_stock_count(game_data: &GameData, inventory: &Inventory, word: &Word) -> i32 {
    let ingredient_id = word
        .ingredient_id
        .as_deref()
        .or_else(|| {
            game_data
                .sov_words
                .iter()
                .find(|w| w.id == word.id)
                .and_then(|w| w.ingredient_id.as_deref())
        })
        .unwrap_or(word.id.as_str());

    if let Some(cfg) = game_data.ingredients.get(ingredient_id) {
        if cfg.infinite {
            return -1;
        }
    }

    inventory
        .batches
        .iter()
        .filter(|b| b.id == ingredient_id && b.days_left != 0)
        .map(|b| b.quantity as i32)
        .sum()
}

pub fn is_stock_depleted_for_order(
    game_data: &GameData,
    inventory: &Inventory,
    item: &OrderQueueItem,
    day: u32,
    has_seen_shop_tutorial: bool,
) -> bool {
    if !has_seen_shop_tutorial && day == 0 {
        return false;
    }
    let recipe_key = if !item.item_type.is_empty() {
        item.item_type.as_str()
    } else {
        item.item_id.as_deref().unwrap_or("")
    };
    let Some(recipe) = game_data.recipes.get(recipe_key) else {
        return true;
    };
    for (ing_id, required_qty) in &recipe.requirements {
        let available: u32 = inventory
            .batches
            .iter()
            .filter(|b| &b.id == ing_id && b.days_left != 0)
            .map(|b| b.quantity)
            .sum();
        if available < *required_qty {
            return true;
        }
    }
    false
}

/// Pure, data-driven SOV sentence & 2-phase cooking validator.
pub fn execute_sov_step(
    game_data: &GameData,
    inventory: &Inventory,
    input: &SovStepInput,
) -> SovExecutionResult {
    let is_any_burger_phase_2 = matches!(
        input.current_product.as_deref(),
        Some("burger" | "cheeseburger" | "kimchiburger")
    );

    let is_tutorial_mode = !input.has_seen_shop_tutorial && input.day == 0;
    let mut updated_inventory = inventory.clone();

    // Data-driven ingredient deduction via ingredient_id
    if let Some(ref object) = input.object_slot {
        if !is_tutorial_mode {
            let ing_id = object.ingredient_id.as_deref().or_else(|| {
                game_data
                    .sov_words
                    .iter()
                    .find(|w| w.id == object.id)
                    .and_then(|w| w.ingredient_id.as_deref())
            });
            if let Some(ing_key) = ing_id {
                let is_infinite = game_data
                    .ingredients
                    .get(ing_key)
                    .map(|c| c.infinite)
                    .unwrap_or(false);
                if !is_infinite {
                    if ing_key == "beef" {
                        let reqs = game_data
                            .recipes
                            .get("burger")
                            .map(|r| r.requirements.clone())
                            .unwrap_or_else(|| {
                                let mut m = BTreeMap::new();
                                m.insert("beef".to_string(), 1);
                                m.insert("bun".to_string(), 1);
                                m
                            });
                        updated_inventory = deduct_ingredients(&updated_inventory, &reqs);
                    } else {
                        let mut reqs = BTreeMap::new();
                        reqs.insert(ing_key.to_string(), 1);
                        updated_inventory = deduct_ingredients(&updated_inventory, &reqs);
                    }
                }
            }
        }
    }

    let sfx = input.verb_slot.as_ref().and_then(|v| match v.id.as_str() {
        "v1" => Some("GRILL_HISS".to_string()),
        "v2" => Some("FRYER_BUBBLE".to_string()),
        "v4" => Some("POUR_DRINK".to_string()),
        _ => None,
    });

    let fail = |msg: &str, code: Option<&str>, inv: Inventory, sfx_opt: Option<String>| {
        let diagnostic_card = code.and_then(|c| retrieve_grammar_card(game_data, c));
        SovExecutionResult {
            status: "FAILURE".to_string(),
            ruined_dish: true,
            feedback_message: msg.to_string(),
            feedback_type: "error".to_string(),
            earned: 0,
            rep_delta: 0,
            is_intermediate: false,
            next_product: input.current_product.clone(),
            next_modifiers: input.current_modifiers.clone(),
            output_visual: String::new(),
            dynamic_words: Vec::new(),
            sfx: sfx_opt,
            updated_inventory: inv,
            error_code: code.map(|c| c.to_string()),
            diagnostic_card,
        }
    };

    // Rule 1: In Phase 2 (Burger garnish), '에서' (p3) is forbidden
    if is_any_burger_phase_2 {
        if let Some(ref l_cog) = input.location_cog {
            if l_cog.id == "p3" || l_cog.text == "에서" {
                return fail(
                    "ERR: [에서] not allowed in garnish stage. Use [에] or nothing.",
                    Some("ERR_PARTICLE_ESEO_IN_GARNISH"),
                    updated_inventory,
                    sfx,
                );
            }
        }
    }

    // Rule 2: Required slots check (location particle is optional only in Phase 2)
    let Some(ref location_slot) = input.location_slot else {
        return fail(
            "ERR: RECIPE INVALID OR MISMATCHED PARTICLES",
            Some("ERR_MISSING_LOCATION_PARTICLE"),
            updated_inventory,
            sfx,
        );
    };
    if !is_any_burger_phase_2 && input.location_cog.is_none() {
        return fail(
            "ERR: RECIPE INVALID OR MISMATCHED PARTICLES",
            Some("ERR_MISSING_LOCATION_PARTICLE"),
            updated_inventory,
            sfx,
        );
    }
    let Some(ref object) = input.object_slot else {
        return fail(
            "ERR: RECIPE INVALID OR MISMATCHED PARTICLES",
            Some("ERR_WRONG_INGREDIENT_FOR_ORDER"),
            updated_inventory,
            sfx,
        );
    };
    let Some(ref verb) = input.verb_slot else {
        return fail(
            "ERR: RECIPE INVALID OR MISMATCHED PARTICLES",
            Some("ERR_LOCATION_VERB_MISMATCH"),
            updated_inventory,
            sfx,
        );
    };
    let Some(ref o_cog) = input.object_cog else {
        return fail(
            "ERR: RECIPE INVALID OR MISMATCHED PARTICLES",
            Some("ERR_MISSING_OBJECT_PARTICLE"),
            updated_inventory,
            sfx,
        );
    };

    let l_cog_id = input.location_cog.as_ref().map(|c| c.id.as_str());
    let is_garnish_action = verb.id == "v3" && (is_any_burger_phase_2 || l_cog_id == Some("p6"));
    let is_cooking_action = (verb.id == "v1" || verb.id == "v2") && l_cog_id == Some("p3");
    let is_pouring_action = verb.id == "v4" && l_cog_id == Some("p6");

    if !is_garnish_action && !is_cooking_action && !is_pouring_action {
        let diag_code = if (verb.id == "v1" || verb.id == "v2") && l_cog_id == Some("p6") {
            Some("ERR_PARTICLE_E_FOR_DYNAMIC_COOK")
        } else if verb.id == "v4" && l_cog_id == Some("p3") {
            Some("ERR_PARTICLE_ESEO_IN_GARNISH")
        } else {
            Some("ERR_MISSING_LOCATION_PARTICLE")
        };
        return fail(
            "ERR: RECIPE INVALID OR MISMATCHED PARTICLES",
            diag_code,
            updated_inventory,
            sfx,
        );
    }

    if is_cooking_action {
        let is_grill_combo = location_slot.id == "l2" && verb.id == "v1";
        let is_fryer_combo = location_slot.id == "l1" && verb.id == "v2";
        if !is_grill_combo && !is_fryer_combo {
            return fail(
                "CATASTROPHIC FAILURE: COOKING METHOD MISMATCH!",
                Some("ERR_LOCATION_VERB_MISMATCH"),
                updated_inventory,
                sfx,
            );
        }
    }

    let item_type = if !input.active_item.item_type.is_empty() {
        input.active_item.item_type.as_str()
    } else {
        input.active_item.item_id.as_deref().unwrap_or("")
    };

    let obj_ing = object.ingredient_id.as_deref().unwrap_or("");

    // Phase 1: Base cooking for Burgers (beef + grill)
    if matches!(item_type, "burger" | "cheeseburger" | "kimchiburger")
        && (obj_ing == "beef" || object.id == "o1")
        && verb.id == "v1"
    {
        let needs_phase_2 = item_type != "burger" || !input.active_item.modifier.is_empty();
        if needs_phase_2 {
            return SovExecutionResult {
                status: "SUCCESS".to_string(),
                ruined_dish: false,
                feedback_message: "SUCCESS: BASE BURGER READY. ADD INGREDIENTS!".to_string(),
                feedback_type: "success".to_string(),
                earned: 1000,
                rep_delta: 5,
                is_intermediate: true,
                next_product: Some("burger".to_string()),
                next_modifiers: Vec::new(),
                output_visual: "[🍔]".to_string(),
                dynamic_words: vec![Word {
                    id: "intermediate_burger".to_string(),
                    text: "버거".to_string(),
                    meaning: "Burger".to_string(),
                    icon: Some("🍔".to_string()),
                    word_type: WordType::Location,
                    politeness: None,
                    ingredient_id: None,
                }],
                sfx,
                updated_inventory,
                error_code: None,
                diagnostic_card: None,
            };
        } else {
            return SovExecutionResult {
                status: "SUCCESS".to_string(),
                ruined_dish: false,
                feedback_message: "SUCCESS: PLAIN BURGER COMPLETED!".to_string(),
                feedback_type: "success".to_string(),
                earned: 1500,
                rep_delta: 10,
                is_intermediate: false,
                next_product: Some("burger".to_string()),
                next_modifiers: Vec::new(),
                output_visual: "[🍔]".to_string(),
                dynamic_words: Vec::new(),
                sfx,
                updated_inventory,
                error_code: None,
                diagnostic_card: None,
            };
        }
    }

    // Fries (potato + fry)
    if item_type == "fries" && (obj_ing == "potato" || object.id == "o2") && verb.id == "v2" {
        return SovExecutionResult {
            status: "SUCCESS".to_string(),
            ruined_dish: false,
            feedback_message: "SUCCESS: FRENCH FRIES PRODUCED!".to_string(),
            feedback_type: "success".to_string(),
            earned: 1200,
            rep_delta: 6,
            is_intermediate: false,
            next_product: Some("fries".to_string()),
            next_modifiers: Vec::new(),
            output_visual: "[🍟]".to_string(),
            dynamic_words: Vec::new(),
            sfx,
            updated_inventory,
            error_code: None,
            diagnostic_card: None,
        };
    }

    // Beverages (soda / juice + cup + pour)
    if matches!(item_type, "soda" | "juice") && location_slot.id == "l3" && verb.id == "v4" {
        let matches_drink = obj_ing == item_type
            || (item_type == "soda" && object.id == "o8")
            || (item_type == "juice" && object.id == "o9");
        if !matches_drink {
            return fail(
                &format!(
                    "ERR: INCORRECT INGREDIENT. EXPECTED {}.",
                    item_type.to_uppercase()
                ),
                Some("ERR_WRONG_INGREDIENT_FOR_ORDER"),
                updated_inventory,
                sfx,
            );
        }
        let is_soda = item_type == "soda";
        return SovExecutionResult {
            status: "SUCCESS".to_string(),
            ruined_dish: false,
            feedback_message: format!("SUCCESS: {} PRODUCED!", item_type.to_uppercase()),
            feedback_type: "success".to_string(),
            earned: if is_soda { 1200 } else { 1800 },
            rep_delta: if is_soda { 5 } else { 8 },
            is_intermediate: false,
            next_product: Some(item_type.to_string()),
            next_modifiers: Vec::new(),
            output_visual: if is_soda {
                "[🥤]".to_string()
            } else {
                "[🧃]".to_string()
            },
            dynamic_words: Vec::new(),
            sfx,
            updated_inventory,
            error_code: None,
            diagnostic_card: None,
        };
    }

    // Phase 2: Add core ingredients (Cheese / Kimchi) or garnish modifiers (Onion / Spicy Sauce)
    if is_any_burger_phase_2 && verb.id == "v3" && (o_cog.id == "p2" || o_cog.text == "를") {
        let has_modifiers = !input.active_item.modifier.is_empty();
        let current_prod = input.current_product.as_deref().unwrap_or("");
        let is_core_missing =
            matches!(item_type, "cheeseburger" | "kimchiburger") && current_prod == "burger";

        // Cheese
        if (obj_ing == "cheese" || object.id == "o3")
            && item_type == "cheeseburger"
            && current_prod == "burger"
        {
            return SovExecutionResult {
                status: "SUCCESS".to_string(),
                ruined_dish: false,
                feedback_message: if has_modifiers {
                    "SUCCESS: CHEESE ADDED. ADD GARNISH!".to_string()
                } else {
                    "SUCCESS: CHEESEBURGER COMPLETED!".to_string()
                },
                feedback_type: "success".to_string(),
                earned: 2500,
                rep_delta: 8,
                is_intermediate: has_modifiers,
                next_product: Some("cheeseburger".to_string()),
                next_modifiers: input.current_modifiers.clone(),
                output_visual: "[🧀🍔]".to_string(),
                dynamic_words: vec![Word {
                    id: "intermediate_burger".to_string(),
                    text: "버거".to_string(),
                    meaning: "Burger".to_string(),
                    icon: Some("🍔".to_string()),
                    word_type: WordType::Location,
                    politeness: None,
                    ingredient_id: None,
                }],
                sfx,
                updated_inventory,
                error_code: None,
                diagnostic_card: None,
            };
        }

        // Kimchi
        if (obj_ing == "kimchi" || object.id == "o4")
            && item_type == "kimchiburger"
            && current_prod == "burger"
        {
            return SovExecutionResult {
                status: "SUCCESS".to_string(),
                ruined_dish: false,
                feedback_message: if has_modifiers {
                    "SUCCESS: KIMCHI ADDED. ADD GARNISH!".to_string()
                } else {
                    "SUCCESS: KIMCHIBURGER COMPLETED!".to_string()
                },
                feedback_type: "success".to_string(),
                earned: 3500,
                rep_delta: 10,
                is_intermediate: has_modifiers,
                next_product: Some("kimchiburger".to_string()),
                next_modifiers: input.current_modifiers.clone(),
                output_visual: "[🥬🍔]".to_string(),
                dynamic_words: vec![Word {
                    id: "intermediate_burger".to_string(),
                    text: "버거".to_string(),
                    meaning: "Burger".to_string(),
                    icon: Some("🍔".to_string()),
                    word_type: WordType::Location,
                    politeness: None,
                    ingredient_id: None,
                }],
                sfx,
                updated_inventory,
                error_code: None,
                diagnostic_card: None,
            };
        }

        // Garnish Modifiers (Onion / Spicy Sauce)
        if matches!(obj_ing, "onion" | "spicy_sauce") || matches!(object.id.as_str(), "o5" | "o6") {
            if is_core_missing {
                let missing_name = if item_type == "cheeseburger" {
                    "CHEESE"
                } else {
                    "KIMCHI"
                };
                return fail(
                    &format!("ERR: MUST ADD {missing_name} BEFORE GARNISH!"),
                    Some("ERR_GARNISH_BEFORE_CORE"),
                    updated_inventory,
                    sfx,
                );
            }

            if (obj_ing == "onion" || object.id == "o5")
                && input.active_item.modifier.contains("양파")
            {
                let mut next_mods = input.current_modifiers.clone();
                next_mods.push("onion".to_string());
                let visual = match current_prod {
                    "cheeseburger" => "[🧀🍔🧅]",
                    "kimchiburger" => "[🥬🍔🧅]",
                    _ => "[🍔🧅]",
                };
                return SovExecutionResult {
                    status: "SUCCESS".to_string(),
                    ruined_dish: false,
                    feedback_message: "SUCCESS: ONION GARNISH ADDED!".to_string(),
                    feedback_type: "success".to_string(),
                    earned: 1500,
                    rep_delta: 7,
                    is_intermediate: false,
                    next_product: input.current_product.clone(),
                    next_modifiers: next_mods,
                    output_visual: visual.to_string(),
                    dynamic_words: Vec::new(),
                    sfx,
                    updated_inventory,
                    error_code: None,
                    diagnostic_card: None,
                };
            }

            if (obj_ing == "spicy_sauce" || object.id == "o6")
                && input.active_item.modifier.contains("매운 소스")
            {
                let mut next_mods = input.current_modifiers.clone();
                next_mods.push("spicy".to_string());
                let visual = match current_prod {
                    "cheeseburger" => "[🧀🍔🌶️]",
                    "kimchiburger" => "[🥬🍔🌶️]",
                    _ => "[🍔🌶️]",
                };
                return SovExecutionResult {
                    status: "SUCCESS".to_string(),
                    ruined_dish: false,
                    feedback_message: "SUCCESS: SPICY GARNISH ADDED!".to_string(),
                    feedback_type: "success".to_string(),
                    earned: 1500,
                    rep_delta: 7,
                    is_intermediate: false,
                    next_product: input.current_product.clone(),
                    next_modifiers: next_mods,
                    output_visual: visual.to_string(),
                    dynamic_words: Vec::new(),
                    sfx,
                    updated_inventory,
                    error_code: None,
                    diagnostic_card: None,
                };
            }
        }
    }

    fail(
        "ENGINE GRIND: INVALID GRAMMAR COG SEQUENCE.",
        Some("ERR_WRONG_INGREDIENT_FOR_ORDER"),
        updated_inventory,
        sfx,
    )
}
