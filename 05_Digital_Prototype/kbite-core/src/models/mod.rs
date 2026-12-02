use serde::{Deserialize, Serialize};
use std::collections::{BTreeMap, HashSet};
use ts_rs::TS;

#[allow(non_camel_case_types)]
#[derive(Debug, Clone, Copy, PartialEq, Eq, Default, Serialize, Deserialize, TS)]
#[ts(export)]
pub enum ThemeColor {
    #[default]
    GREEN,
    AMBER,
    CYAN,
    MONOCHROME,
    CRIMSON,
    NEON_PINK,
    GOLD,
    GLITCH,
}

#[allow(non_camel_case_types)]
#[derive(Debug, Clone, Copy, PartialEq, Eq, Default, Serialize, Deserialize, TS)]
#[ts(export)]
pub enum GameState {
    #[default]
    BOOT,
    MENU,
    MAP,
    SERVING,
    KITCHEN,
    RESEARCH,
    CUSTOMIZE,
    RESTOCK,
    BAILOUT,
    GAME_OVER,
    CALENDAR,
    ALBA,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize, TS)]
#[ts(export)]
pub enum LoanType {
    BANK,
    SHARK,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize, TS)]
#[ts(export)]
pub enum PolitenessLevel {
    CASUAL,
    POLITE,
    FORMAL,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize, TS)]
#[ts(export)]
pub enum ServingPhase {
    GREETING,
    QUEUE,
    COOKING,
    SERVE,
}

#[derive(Debug, Clone, Serialize, Deserialize, TS)]
#[ts(export)]
#[serde(rename_all = "camelCase")]
pub struct RushHour {
    pub start: u32,
    pub end: u32,
    pub label: String,
}

#[derive(Debug, Clone, Serialize, Deserialize, TS)]
#[ts(export)]
#[serde(rename_all = "camelCase")]
pub struct Location {
    pub id: String,
    pub name: String,
    pub ko_name: String,
    pub description: String,
    pub demographic: String,
    pub politeness: PolitenessLevel,
    pub focus: String,
    pub trending: Vec<String>,
    pub income_level: String,
    pub order_complexity: String,
    pub distance_km: u32,
    pub fuel_cost: i32,
    pub open_time: u32,
    pub close_time: u32,
    #[serde(default)]
    pub rush_hours: Vec<RushHour>,
}

#[derive(Debug, Clone, Serialize, Deserialize, TS)]
#[ts(export)]
#[serde(rename_all = "camelCase")]
pub struct RecipeIngredient {
    pub id: String,
    pub ko_name: String,
    pub qwerty_hint: String,
}

#[derive(Debug, Clone, Serialize, Deserialize, TS)]
#[ts(export)]
#[serde(rename_all = "camelCase")]
pub struct RecipeMethod {
    pub id: String,
    pub ko_name: String,
    pub qwerty_hint: String,
}

#[derive(Debug, Clone, Serialize, Deserialize, TS)]
#[ts(export)]
#[serde(rename_all = "camelCase")]
pub struct UnifiedRecipe {
    pub name: String,
    pub ko_name: String,
    pub en_name: String,
    pub label: String,
    pub icon: String,
    pub description: String,
    pub requirements: BTreeMap<String, u32>,
    pub ingredients: Vec<RecipeIngredient>,
    pub methods: Vec<RecipeMethod>,
    pub complexity: u32,
    pub unlocked: bool,
    #[ts(type = "number")]
    pub profit_bonus: i64,
}

#[derive(Debug, Clone, Serialize, Deserialize, TS)]
#[ts(export)]
pub struct IngredientConfig {
    pub icon: String,
    pub name: String,
    #[serde(default)]
    pub infinite: bool,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize, TS)]
#[ts(export)]
pub enum MarketItemType {
    DRY,
    FRESH,
}

#[derive(Debug, Clone, Serialize, Deserialize, TS)]
#[ts(export)]
#[serde(rename_all = "camelCase")]
pub struct MarketCatalogEntry {
    pub id: String,
    pub name: String,
    pub ko_name: String,
    pub unit: String,
    pub counter: String,
    #[ts(type = "number")]
    pub base_price: i64,
    #[serde(rename = "type")]
    pub item_type: MarketItemType,
    pub shelf_life: i32,
}

#[derive(Debug, Clone, Serialize, Deserialize, TS)]
#[ts(export)]
#[serde(rename_all = "camelCase")]
pub struct MarketItem {
    pub id: String,
    pub name: String,
    pub ko_name: String,
    pub unit: String,
    pub counter: String,
    #[ts(type = "number")]
    pub base_price: i64,
    #[serde(rename = "type")]
    pub item_type: MarketItemType,
    pub shelf_life: i32,
    #[ts(type = "number")]
    pub current_price: i64,
}

#[derive(Debug, Clone, Serialize, Deserialize, TS)]
#[ts(export)]
#[serde(default, rename_all = "camelCase")]
pub struct MarketCache {
    pub day: i32,
    pub catalog: Vec<MarketItem>,
}

impl Default for MarketCache {
    fn default() -> Self {
        Self {
            day: -1,
            catalog: Vec::new(),
        }
    }
}

#[derive(Debug, Clone, Serialize, Deserialize, TS)]
#[ts(export)]
pub struct GreetingPhrase {
    pub ko: String,
    pub en: String,
}

#[derive(Debug, Clone, Serialize, Deserialize, TS)]
#[ts(export)]
pub struct GreetingsConfig {
    pub formal: Vec<GreetingPhrase>,
    pub polite: Vec<GreetingPhrase>,
    pub casual: Vec<GreetingPhrase>,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize, TS)]
#[ts(export)]
pub enum CustomerArchetype {
    STUDENT,
    STANDARD,
    VIP,
}

#[derive(Debug, Clone, Serialize, Deserialize, TS)]
#[ts(export)]
pub struct CustomerTypeConfig {
    #[serde(rename = "type")]
    pub customer_type: CustomerArchetype,
    pub politeness: PolitenessLevel,
    pub label: String,
}

#[derive(Debug, Clone, Serialize, Deserialize, TS)]
#[ts(export)]
#[serde(rename_all = "camelCase")]
pub struct CustomerDialogueConfig {
    pub idle_thoughts: Vec<String>,
    pub greetings: GreetingsConfig,
    pub customer_types: Vec<CustomerTypeConfig>,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize, TS)]
#[ts(export)]
pub enum CalendarEventType {
    WEATHER,
    FESTIVAL,
    RENT,
    CUSTOM,
}

#[derive(Debug, Clone, Serialize, Deserialize, TS)]
#[ts(export)]
#[serde(rename_all = "camelCase")]
pub struct CalendarEvent {
    pub day: u32,
    pub title: String,
    pub ko_title: String,
    pub description: String,
    #[serde(rename = "type")]
    pub event_type: CalendarEventType,
    pub impact: String,
    #[serde(default)]
    pub demand_modifiers: Option<BTreeMap<String, f64>>,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize, TS)]
#[ts(export)]
#[serde(rename_all = "lowercase")]
pub enum WordType {
    Subject,
    Object,
    Verb,
    Particle,
    Location,
}

#[derive(Debug, Clone, Serialize, Deserialize, TS)]
#[ts(export)]
#[serde(rename_all = "camelCase")]
pub struct Word {
    pub id: String,
    pub text: String,
    pub meaning: String,
    #[serde(default)]
    pub icon: Option<String>,
    #[serde(rename = "type")]
    pub word_type: WordType,
    #[serde(default)]
    pub politeness: Option<PolitenessLevel>,
    #[serde(default)]
    pub ingredient_id: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize, TS)]
#[ts(export)]
#[serde(rename_all = "camelCase")]
pub struct GrammarLessonCard {
    pub code: String,
    pub category: String,
    pub title: String,
    pub ko_rule: String,
    pub en_hint: String,
    pub wrong_example: String,
    pub correct_example: String,
}

#[derive(Debug, Clone, Serialize, Deserialize, TS)]
#[ts(export)]
#[serde(rename_all = "camelCase")]
pub struct GameData {
    pub recipes: BTreeMap<String, UnifiedRecipe>,
    pub ingredients: BTreeMap<String, IngredientConfig>,
    pub market_catalog: Vec<MarketCatalogEntry>,
    pub customer_dialogue: CustomerDialogueConfig,
    pub calendar_events: Vec<CalendarEvent>,
    pub sov_words: Vec<Word>,
    #[serde(default)]
    pub grammar_knowledge_base: BTreeMap<String, GrammarLessonCard>,
}

impl GameData {
    pub fn from_json_str(json: &str) -> Result<Self, String> {
        let data: GameData =
            serde_json::from_str(json).map_err(|e| format!("Invalid gamedata.json: {e}"))?;
        data.validate().map_err(|errs| errs.join("; "))?;
        Ok(data)
    }

    pub fn validate(&self) -> Result<(), Vec<String>> {
        let mut errors = Vec::new();
        let recipe_ids: HashSet<&str> = self.recipes.keys().map(|s| s.as_str()).collect();
        let ingredient_ids: HashSet<&str> = self.ingredients.keys().map(|s| s.as_str()).collect();
        let catalog_ids: HashSet<&str> =
            self.market_catalog.iter().map(|i| i.id.as_str()).collect();

        for (r_id, recipe) in &self.recipes {
            if recipe.icon.trim().is_empty() {
                errors.push(format!("Recipe '{r_id}' is missing a valid icon"));
            }
            for req_id in recipe.requirements.keys() {
                if !ingredient_ids.contains(req_id.as_str()) {
                    errors.push(format!(
                        "Recipe '{r_id}' requires '{req_id}' missing from ingredients"
                    ));
                }
                if !catalog_ids.contains(req_id.as_str()) {
                    errors.push(format!(
                        "Recipe '{r_id}' requires '{req_id}' missing from marketCatalog"
                    ));
                }
            }
        }

        for word in &self.sov_words {
            if let Some(ref ing_id) = word.ingredient_id {
                if !ingredient_ids.contains(ing_id.as_str()) {
                    errors.push(format!(
                        "sovWords '{}' references unknown ingredientId '{}'",
                        word.id, ing_id
                    ));
                } else {
                    let is_infinite = self
                        .ingredients
                        .get(ing_id)
                        .map(|i| i.infinite)
                        .unwrap_or(false);
                    if !is_infinite && !catalog_ids.contains(ing_id.as_str()) {
                        errors.push(format!(
                            "sovWords '{}' ingredientId '{}' is not infinite and missing from marketCatalog",
                            word.id, ing_id
                        ));
                    }
                }
            }
        }

        for ev in &self.calendar_events {
            if let Some(ref mods) = ev.demand_modifiers {
                for mod_recipe_id in mods.keys() {
                    if !recipe_ids.contains(mod_recipe_id.as_str()) {
                        errors.push(format!(
                            "CalendarEvent Day {} references unknown recipe '{}'",
                            ev.day, mod_recipe_id
                        ));
                    }
                }
            }
        }

        if errors.is_empty() {
            Ok(())
        } else {
            Err(errors)
        }
    }
}

#[derive(Debug, Clone, Serialize, Deserialize, TS)]
#[ts(export)]
#[serde(rename_all = "camelCase")]
pub struct InventoryBatch {
    pub id: String,
    pub quantity: u32,
    pub days_left: i32,
}

#[derive(Debug, Clone, Serialize, Deserialize, TS)]
#[ts(export)]
#[serde(default, rename_all = "camelCase")]
pub struct Inventory {
    pub batches: Vec<InventoryBatch>,
    pub max_storage: u32,
    pub shelf_life_modifier: i32,
}

impl Default for Inventory {
    fn default() -> Self {
        Self {
            batches: vec![
                InventoryBatch {
                    id: "bun".to_string(),
                    quantity: 12,
                    days_left: -1,
                },
                InventoryBatch {
                    id: "beef".to_string(),
                    quantity: 10,
                    days_left: 3,
                },
                InventoryBatch {
                    id: "soda".to_string(),
                    quantity: 5,
                    days_left: -1,
                },
                InventoryBatch {
                    id: "cheese".to_string(),
                    quantity: 5,
                    days_left: 4,
                },
                InventoryBatch {
                    id: "onion".to_string(),
                    quantity: 5,
                    days_left: 6,
                },
            ],
            max_storage: 10,
            shelf_life_modifier: 0,
        }
    }
}

#[derive(Debug, Clone, Serialize, Deserialize, TS)]
#[ts(export)]
#[serde(rename_all = "camelCase")]
pub struct Loan {
    pub id: String,
    #[serde(rename = "type")]
    pub loan_type: LoanType,
    #[ts(type = "number")]
    pub principal: i64,
    pub interest_rate: f64,
    #[ts(type = "number")]
    pub total_due: i64,
    pub days_remaining: i32,
    #[serde(default)]
    pub is_paid: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize, TS)]
#[ts(export)]
#[serde(rename_all = "camelCase")]
pub struct DayHistory {
    pub day: u32,
    #[ts(type = "number")]
    pub earnings: i64,
    #[serde(default)]
    pub is_alba: bool,
    #[serde(default = "default_true")]
    pub clear: bool,
}

fn default_true() -> bool {
    true
}

#[derive(Debug, Clone, Serialize, Deserialize, TS)]
#[ts(export)]
#[serde(default, rename_all = "camelCase")]
pub struct GameSettings {
    pub romanization: bool,
    pub crt_effects: bool,
    pub phosphor_flash: bool,
    pub bgm_volume: u32,
    pub sfx_volume: u32,
    pub theme_color: ThemeColor,
    pub is_color_setting_unlocked: bool,
    pub unlocked_themes: Vec<ThemeColor>,
    #[serde(rename = "autoSOV")]
    pub auto_sov: bool,
}

impl Default for GameSettings {
    fn default() -> Self {
        Self {
            romanization: true,
            crt_effects: true,
            phosphor_flash: true,
            bgm_volume: 50,
            sfx_volume: 70,
            theme_color: ThemeColor::GREEN,
            is_color_setting_unlocked: false,
            unlocked_themes: vec![
                ThemeColor::GREEN,
                ThemeColor::AMBER,
                ThemeColor::CYAN,
                ThemeColor::MONOCHROME,
            ],
            auto_sov: true,
        }
    }
}

#[derive(Debug, Clone, Default, Serialize, Deserialize, TS)]
#[ts(export)]
#[serde(default, rename_all = "camelCase")]
pub struct GameStats {
    pub wrong_particles: u32,
    pub loan_shark_paid: bool,
    #[ts(type = "number")]
    pub max_daily_profit: i64,
    pub university_perfect_streak: u32,
    #[ts(type = "number")]
    pub lifetime_revenue: i64,
    pub days_played: u32,
}

#[derive(Debug, Clone, Serialize, Deserialize, TS)]
#[ts(export)]
pub struct TruckAdjective {
    pub id: String,
    pub text: String,
    pub meaning: String,
    #[serde(default)]
    pub attraction: BTreeMap<String, f64>,
}

#[derive(Debug, Clone, Serialize, Deserialize, TS)]
#[ts(export)]
pub struct TruckColor {
    pub id: String,
    pub text: String,
    pub meaning: String,
    pub hex: String,
}

#[derive(Debug, Clone, Serialize, Deserialize, TS)]
#[ts(export)]
pub struct TruckPartAscii {
    pub id: String,
    pub text: String,
    pub meaning: String,
    pub ascii: String,
}

#[derive(Debug, Clone, Serialize, Deserialize, TS)]
#[ts(export)]
pub struct TruckUnderglow {
    pub id: String,
    pub text: String,
    pub meaning: String,
    pub ascii: String,
    pub hex: String,
}

#[derive(Debug, Clone, Serialize, Deserialize, TS)]
#[ts(export)]
#[serde(default, rename_all = "camelCase")]
pub struct TruckConfig {
    pub adjective: TruckAdjective,
    pub color: TruckColor,
    pub signboard: String,
    pub prop: TruckPartAscii,
    pub window: TruckPartAscii,
    pub wheel: TruckPartAscii,
    pub grill: TruckPartAscii,
    pub underglow: TruckUnderglow,
    pub has_double_tires: bool,
}

impl Default for TruckConfig {
    fn default() -> Self {
        let mut attraction = BTreeMap::new();
        attraction.insert("residence".to_string(), 1.0);
        attraction.insert("park".to_string(), 1.0);
        Self {
            adjective: TruckAdjective {
                id: "standard".to_string(),
                text: "기본".to_string(),
                meaning: "Standard".to_string(),
                attraction,
            },
            color: TruckColor {
                id: "yellow".to_string(),
                text: "노란".to_string(),
                meaning: "Yellow".to_string(),
                hex: "#ffff00".to_string(),
            },
            signboard: "버거".to_string(),
            prop: TruckPartAscii {
                id: "none".to_string(),
                text: "없음".to_string(),
                meaning: "None".to_string(),
                ascii: "".to_string(),
            },
            window: TruckPartAscii {
                id: "standard".to_string(),
                text: "기본".to_string(),
                meaning: "Clear".to_string(),
                ascii: "=".to_string(),
            },
            wheel: TruckPartAscii {
                id: "standard".to_string(),
                text: "기본".to_string(),
                meaning: "Standard".to_string(),
                ascii: "(@)".to_string(),
            },
            grill: TruckPartAscii {
                id: "standard".to_string(),
                text: "기본".to_string(),
                meaning: "Standard".to_string(),
                ascii: "==".to_string(),
            },
            underglow: TruckUnderglow {
                id: "none".to_string(),
                text: "없음".to_string(),
                meaning: "None".to_string(),
                ascii: "_____________".to_string(),
                hex: "transparent".to_string(),
            },
            has_double_tires: false,
        }
    }
}

#[derive(Debug, Clone, Serialize, Deserialize, TS)]
#[ts(export)]
#[serde(rename_all = "camelCase")]
pub struct OrderQueueItem {
    #[serde(rename = "type")]
    pub item_type: String,
    pub name: String,
    pub icon: String,
    pub visual: String,
    pub recipe: BTreeMap<String, u32>,
    pub completed: bool,
    pub is_completed: bool,
    pub cooked_result: Option<String>,
    pub modifier: String,
    pub instance_id: String,
    #[serde(default)]
    pub item_id: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize, TS)]
#[ts(export)]
#[serde(rename_all = "camelCase")]
pub struct Customer {
    pub id: String,
    pub name: String,
    #[serde(rename = "type")]
    pub customer_type: CustomerArchetype,
    pub order: String,
    pub target_items: Vec<OrderQueueItem>,
    pub count: u32,
    pub picky: bool,
    pub modifiers: Vec<String>,
    pub negated_modifiers: Vec<String>,
    pub raw_order: String,
    pub politeness_required: PolitenessLevel,
    pub ticket_id: u32,
}

#[derive(Debug, Clone, Serialize, Deserialize, TS)]
#[ts(export)]
pub struct UnlockNotification {
    pub milestone: String,
    pub reward: String,
    pub theme: ThemeColor,
}

#[derive(Debug, Clone, Serialize, Deserialize, TS)]
#[ts(export)]
#[serde(default, rename_all = "camelCase")]
pub struct CoreGameState {
    pub game_screen: GameState,
    #[ts(type = "number")]
    pub money: i64,
    pub reputation: i32,
    pub day: u32,
    pub gas: i32,
    pub dishes_mastered: u32,
    pub permits: Vec<String>,
    pub unlocked_upgrades: Vec<String>,
    pub has_fryer: bool,
    pub has_beverage_station: bool,
    pub is_extended_belt_unlocked: bool,
    pub inventory: Inventory,
    pub truck_config: TruckConfig,
    pub current_location: Option<Location>,
    pub market_cache: MarketCache,
    pub active_loan: Option<Loan>,
    pub loan_strike: u32,
    pub history: Vec<DayHistory>,
    pub unlocked_recipes: Vec<String>,
    pub active_menu: Vec<String>,
    pub game_settings: GameSettings,
    pub stats: GameStats,
    pub has_seen_research_tutorial: bool,
    pub has_seen_kitchen_tutorial: bool,
    pub has_seen_market_tutorial: bool,
    pub has_seen_shop_tutorial: bool,
    pub last_updated: Option<String>,
}

impl Default for CoreGameState {
    fn default() -> Self {
        Self {
            game_screen: GameState::BOOT,
            money: 100_000,
            reputation: 0,
            day: 0,
            gas: 100,
            dishes_mastered: 0,
            permits: Vec::new(),
            unlocked_upgrades: Vec::new(),
            has_fryer: false,
            has_beverage_station: false,
            is_extended_belt_unlocked: false,
            inventory: Inventory::default(),
            truck_config: TruckConfig::default(),
            current_location: None,
            market_cache: MarketCache::default(),
            active_loan: None,
            loan_strike: 0,
            history: Vec::new(),
            unlocked_recipes: vec!["burger".to_string()],
            active_menu: vec!["burger".to_string()],
            game_settings: GameSettings::default(),
            stats: GameStats::default(),
            has_seen_research_tutorial: false,
            has_seen_kitchen_tutorial: false,
            has_seen_market_tutorial: false,
            has_seen_shop_tutorial: false,
            last_updated: None,
        }
    }
}

impl CoreGameState {
    /// Parses either a complete or partial/legacy save JSON and normalizes derived flags & batches.
    /// Rounds any fractional numbers on integer fields (such as `reputation: 12.5`) before decoding.
    pub fn from_lenient_json(json: &str) -> Result<Self, String> {
        let mut val: serde_json::Value =
            serde_json::from_str(json).map_err(|e| format!("Invalid save JSON: {e}"))?;
        round_integer_fields(&mut val);
        let mut state: CoreGameState =
            serde_json::from_value(val).map_err(|e| format!("Invalid save JSON: {e}"))?;
        state.normalize();
        Ok(state)
    }

    pub fn normalize(&mut self) {
        self.money = self.money.max(0);
        self.reputation = self.reputation.clamp(0, 100);
        self.gas = self.gas.clamp(0, 100);

        // Migrate legacy batch IDs
        self.inventory.batches = self
            .inventory
            .batches
            .drain(..)
            .filter(|b| b.id != "cup" && b.quantity > 0)
            .map(|mut b| {
                if b.id == "soda_stock" {
                    b.id = "soda".to_string();
                    b.days_left = -1;
                }
                b
            })
            .collect();

        if self.inventory.max_storage == 0 {
            self.inventory.max_storage = 10;
        }

        // Sync equipment flags from unlocked_upgrades
        if self.unlocked_upgrades.iter().any(|u| u == "11") {
            self.has_fryer = true;
        }
        if self.unlocked_upgrades.iter().any(|u| u == "13") {
            self.has_beverage_station = true;
        }
        if self.unlocked_upgrades.iter().any(|u| u == "3") {
            self.is_extended_belt_unlocked = true;
        }

        // Ensure default 4 base themes are always unlocked
        for base in [
            ThemeColor::GREEN,
            ThemeColor::AMBER,
            ThemeColor::CYAN,
            ThemeColor::MONOCHROME,
        ] {
            if !self.game_settings.unlocked_themes.contains(&base) {
                self.game_settings.unlocked_themes.push(base);
            }
        }
        if self.unlocked_recipes.is_empty() {
            self.unlocked_recipes.push("burger".to_string());
        }
        if self.active_menu.is_empty() {
            self.active_menu.push("burger".to_string());
        }
    }
}

fn round_integer_fields(val: &mut serde_json::Value) {
    fn walk(v: &mut serde_json::Value, key: &str) {
        if key == "interestRate" || key == "attraction" {
            return;
        }
        match v {
            serde_json::Value::Number(n) => {
                if n.is_f64() {
                    if let Some(f) = n.as_f64() {
                        *v = serde_json::json!(f.round() as i64);
                    }
                }
            }
            serde_json::Value::Array(arr) => {
                for item in arr {
                    walk(item, key);
                }
            }
            serde_json::Value::Object(map) => {
                for (k, child) in map.iter_mut() {
                    walk(child, k);
                }
            }
            _ => {}
        }
    }
    walk(val, "");
}
