pub mod economy;
pub mod engine;
pub mod korean;
pub mod models;
pub mod shift;
pub mod simulator;
pub mod wasm;

#[cfg(test)]
mod tests {
    use crate::economy::{
        accept_bailout_loan, advance_day_state, calculate_used_slots, checkout_market,
        generate_daily_market, parse_market_order, CartCheckoutItem,
    };
    use crate::engine::{step, GameAction};
    use crate::korean::{
        execute_sov_step, format_korean_time, parse_korean_quantity, to_native_korean,
        to_sino_korean, SovStepInput,
    };
    use crate::models::{
        CoreGameState, GameData, Inventory, InventoryBatch, LoanType, PolitenessLevel,
    };
    use crate::shift::{evaluate_greeting, spawn_customer, SpawnCustomerParams};
    use std::collections::BTreeMap;

    const GAMEDATA_JSON: &str = include_str!("../../public/data/gamedata.json");

    #[test]
    fn test_gamedata_ssot_validation() {
        let data = GameData::from_json_str(GAMEDATA_JSON).expect("gamedata.json must be valid");
        assert_eq!(data.recipes.len(), 6);
        assert_eq!(data.ingredients.len(), 9); // includes spicy_sauce (infinite)
        assert_eq!(data.market_catalog.len(), 9);
        assert_eq!(data.sov_words.len(), 20);
        assert!(data.ingredients.get("spicy_sauce").unwrap().infinite);
    }

    #[test]
    fn test_korean_number_conversions() {
        assert_eq!(to_sino_korean(0), "영");
        assert_eq!(to_sino_korean(10), "십");
        assert_eq!(to_sino_korean(1500), "천오백");
        assert_eq!(to_sino_korean(100_000), "십만");
        assert_eq!(to_sino_korean(150_000), "십오만");

        assert_eq!(to_native_korean(1), "하나");
        assert_eq!(to_native_korean(10), "열");
        assert_eq!(to_native_korean(20), "스물");
        assert_eq!(to_native_korean(25), "스물다섯");
        assert_eq!(to_native_korean(99), "아흔아홉");

        assert_eq!(parse_korean_quantity("열", false), Some(10));
        assert_eq!(parse_korean_quantity("한", false), Some(1));
        assert_eq!(parse_korean_quantity("스무", false), Some(20));
        assert_eq!(parse_korean_quantity("스물다섯", false), Some(25));
        assert_eq!(parse_korean_quantity("삼십", true), Some(30));

        assert_eq!(format_korean_time(660), "열하나 시 영 분");
    }

    #[test]
    fn test_sov_engine_2_phase_burger_and_garnish() {
        let data = GameData::from_json_str(GAMEDATA_JSON).unwrap();
        let inv = Inventory::default();

        let grill = data.sov_words.iter().find(|w| w.id == "l2").cloned();
        let e_seo = data.sov_words.iter().find(|w| w.id == "p3").cloned();
        let beef = data.sov_words.iter().find(|w| w.id == "o1").cloned();
        let reul = data.sov_words.iter().find(|w| w.id == "p2").cloned();
        let to_grill = data.sov_words.iter().find(|w| w.id == "v1").cloned();

        let spawned = spawn_customer(
            &data,
            &SpawnCustomerParams {
                location_id: "residence".to_string(),
                day: 0,
                reputation: 0,
                has_seen_shop_tutorial: false,
                served_count: 1, // Stage 1: Burger + Onion garnish
                active_menu: vec!["burger".to_string()],
                seed: 42,
            },
        );
        let active_item = spawned.order_queue[0].clone();

        // Phase 1: [그릴] [에서] [고기] [를] [굽다]
        let step1 = execute_sov_step(
            &data,
            &inv,
            &SovStepInput {
                location_slot: grill,
                location_cog: e_seo.clone(),
                object_slot: beef,
                object_cog: reul.clone(),
                verb_slot: to_grill,
                active_item: active_item.clone(),
                current_product: None,
                current_modifiers: Vec::new(),
                day: 1,
                has_seen_shop_tutorial: true,
            },
        );
        assert_eq!(step1.status, "SUCCESS");
        assert!(step1.is_intermediate);
        assert_eq!(step1.next_product.as_deref(), Some("burger"));

        // Phase 2 invalid particle test: [에서] is forbidden in Phase 2
        let onion = data.sov_words.iter().find(|w| w.id == "o5").cloned();
        let to_add = data.sov_words.iter().find(|w| w.id == "v3").cloned();
        let burger_loc = step1.dynamic_words.first().cloned();

        let bad_step2 = execute_sov_step(
            &data,
            &step1.updated_inventory,
            &SovStepInput {
                location_slot: burger_loc.clone(),
                location_cog: e_seo,
                object_slot: onion.clone(),
                object_cog: reul.clone(),
                verb_slot: to_add.clone(),
                active_item: active_item.clone(),
                current_product: step1.next_product.clone(),
                current_modifiers: Vec::new(),
                day: 1,
                has_seen_shop_tutorial: true,
            },
        );
        assert_eq!(bad_step2.status, "FAILURE");
        assert!(bad_step2.ruined_dish);
        assert_eq!(
            bad_step2.error_code.as_deref(),
            Some("ERR_PARTICLE_ESEO_IN_GARNISH")
        );
        assert!(bad_step2.diagnostic_card.is_some());

        // Phase 2 valid: [버거] [none/에] [양파] [를] [넣다]
        let good_step2 = execute_sov_step(
            &data,
            &step1.updated_inventory,
            &SovStepInput {
                location_slot: burger_loc,
                location_cog: None,
                object_slot: onion,
                object_cog: reul,
                verb_slot: to_add,
                active_item,
                current_product: step1.next_product,
                current_modifiers: Vec::new(),
                day: 1,
                has_seen_shop_tutorial: true,
            },
        );
        assert_eq!(good_step2.status, "SUCCESS");
        assert!(!good_step2.is_intermediate);
        assert_eq!(good_step2.output_visual, "[🍔🧅]");
    }

    #[test]
    fn test_economy_20_slot_rule_and_market_order() {
        let data = GameData::from_json_str(GAMEDATA_JSON).unwrap();
        let inv = Inventory {
            batches: vec![
                InventoryBatch {
                    id: "bun".to_string(),
                    quantity: 45, // 20 + 20 + 5 = 3 slots
                    days_left: -1,
                },
                InventoryBatch {
                    id: "beef".to_string(),
                    quantity: 20, // 1 slot
                    days_left: 3,
                },
            ],
            max_storage: 10,
            shelf_life_modifier: 0,
        };
        assert_eq!(calculate_used_slots(&inv), 4);

        let catalog = generate_daily_market(&data, 1, 0, 12345);
        let bad_parsed = parse_market_order("고기 십 개", &catalog, &inv, &BTreeMap::new(), false);
        assert!(!bad_parsed.ok);
        assert_eq!(
            bad_parsed.error_code.as_deref(),
            Some("ERR_COUNTER_SYSTEM_MISMATCH")
        );

        let parsed = parse_market_order("고기 열 개", &catalog, &inv, &BTreeMap::new(), true);
        assert!(parsed.ok);
        assert_eq!(parsed.quantity, 10);
        assert!(parsed.advance_tutorial_step);

        let checkout = checkout_market(
            100_000,
            80,
            &inv,
            &[CartCheckoutItem {
                item: parsed.item.unwrap(),
                quantity: 10,
                cost: parsed.cost,
            }],
            "STANDARD",
        )
        .unwrap();
        assert_eq!(checkout.new_money, 100_000 - parsed.cost);
        assert_eq!(calculate_used_slots(&checkout.new_inventory), 5);
    }

    #[test]
    fn test_greeting_and_day_advance() {
        let data = GameData::from_json_str(GAMEDATA_JSON).unwrap();
        let g1 = evaluate_greeting(PolitenessLevel::FORMAL, PolitenessLevel::FORMAL, 70);
        assert!(g1.is_perfect);
        assert_eq!(g1.new_patience, 95);

        let g2 = evaluate_greeting(PolitenessLevel::POLITE, PolitenessLevel::FORMAL, 70);
        assert!(g2.is_good_enough);
        assert_eq!(g2.new_patience, 80);

        let g3 = evaluate_greeting(PolitenessLevel::CASUAL, PolitenessLevel::FORMAL, 70);
        assert!(!g3.is_perfect && !g3.is_good_enough);
        assert_eq!(g3.new_patience, 40);

        let mut state = CoreGameState::default();
        let loan = accept_bailout_loan(&mut state);
        assert_eq!(loan.loan_type, LoanType::BANK);
        assert_eq!(loan.total_due, 59_000);

        state.day = 8; // Next day is Day 9 (Monthly Rent event)
        let adv = advance_day_state(&mut state, &data);
        assert_eq!(adv.next_day, 9);
        // Base rent on day 9 = 80,000 + 9 * 8,000 = 152,000₩
        assert!(adv.logs.iter().any(|l| l.contains("152000")));
    }

    #[test]
    fn test_lenient_save_deserialization_and_reducer_upgrades() {
        // Legacy partial save with missing fields + fractional reputation/gas
        let legacy_json = r#"{
            "money": 125000.4,
            "reputation": 12.6,
            "day": 3,
            "gas": 87.5,
            "inventory": {
                "batches": [
                    { "id": "soda_stock", "quantity": 5, "daysLeft": 2 },
                    { "id": "cup", "quantity": 10, "daysLeft": -1 }
                ],
                "maxStorage": 10,
                "shelfLifeModifier": 0
            },
            "unlockedUpgrades": ["11"]
        }"#;
        let state = CoreGameState::from_lenient_json(legacy_json).expect("lenient save must parse");
        assert_eq!(state.money, 125_000);
        assert_eq!(state.reputation, 13);
        assert_eq!(state.gas, 88);
        assert!(state.has_fryer);
        assert_eq!(state.inventory.batches.len(), 1);
        assert_eq!(state.inventory.batches[0].id, "soda");
        assert_eq!(state.inventory.batches[0].days_left, -1);

        // Verify order-independent storage capacity (upgrade '8' then '4' == '4' then '8' == 30)
        let data = GameData::from_json_str(GAMEDATA_JSON).unwrap();
        let mut s_a = CoreGameState {
            money: 1_000_000,
            ..CoreGameState::default()
        };
        step(
            &data,
            &mut s_a,
            GameAction::PurchaseUpgrade {
                upgrade_id: "11".to_string(),
                name: "Fryer".to_string(),
                cost: 25_000,
                tier: 1,
            },
        )
        .unwrap();
        step(
            &data,
            &mut s_a,
            GameAction::PurchaseUpgrade {
                upgrade_id: "8".to_string(),
                name: "Wide Prep".to_string(),
                cost: 80_000,
                tier: 1,
            },
        )
        .unwrap();
        step(
            &data,
            &mut s_a,
            GameAction::PurchaseUpgrade {
                upgrade_id: "4".to_string(),
                name: "Chassis".to_string(),
                cost: 450_000,
                tier: 2,
            },
        )
        .unwrap();
        assert_eq!(s_a.inventory.max_storage, 30);

        let mut s_b = CoreGameState {
            money: 1_000_000,
            ..CoreGameState::default()
        };
        step(
            &data,
            &mut s_b,
            GameAction::PurchaseUpgrade {
                upgrade_id: "11".to_string(),
                name: "Fryer".to_string(),
                cost: 25_000,
                tier: 1,
            },
        )
        .unwrap();
        step(
            &data,
            &mut s_b,
            GameAction::PurchaseUpgrade {
                upgrade_id: "2".to_string(),
                name: "Neon".to_string(),
                cost: 25_000,
                tier: 1,
            },
        )
        .unwrap();
        step(
            &data,
            &mut s_b,
            GameAction::PurchaseUpgrade {
                upgrade_id: "4".to_string(),
                name: "Chassis".to_string(),
                cost: 450_000,
                tier: 2,
            },
        )
        .unwrap();
        step(
            &data,
            &mut s_b,
            GameAction::PurchaseUpgrade {
                upgrade_id: "8".to_string(),
                name: "Wide Prep".to_string(),
                cost: 80_000,
                tier: 1,
            },
        )
        .unwrap();
        assert_eq!(s_b.inventory.max_storage, 30);
    }

    #[test]
    fn test_monte_carlo_economy_simulator() {
        use crate::simulator::{run_all_archetypes_benchmark, PlayerSkillArchetype};

        let data = GameData::from_json_str(GAMEDATA_JSON).unwrap();
        let reports = run_all_archetypes_benchmark(&data, 25, 15);
        assert_eq!(reports.len(), 3);
        assert_eq!(reports[0].archetype, PlayerSkillArchetype::BEGINNER);
        assert_eq!(reports[2].archetype, PlayerSkillArchetype::MASTER);
        // Master archetype must earn significantly more lifetime revenue than Beginner
        assert!(reports[2].avg_lifetime_revenue > reports[0].avg_lifetime_revenue);
    }
}
