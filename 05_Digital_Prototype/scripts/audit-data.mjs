/**
 * K-BITE Tycoon — Automated Canon & Data Integrity Audit Script
 * Checks cross-references inside public/data/gamedata.json and workspace hygiene.
 */

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, '..');
const gameDataPath = path.join(rootDir, 'public', 'data', 'gamedata.json');

let errors = 0;
let warnings = 0;

function logError(msg) {
  console.error(`  [ERROR] ❌ ${msg}`);
  errors++;
}

function logWarn(msg) {
  console.warn(`  [WARN]  ⚠️  ${msg}`);
  warnings++;
}

function logOk(msg) {
  console.log(`  [PASS]  ✅ ${msg}`);
}

console.log('==========================================================');
console.log('🔍 K-BITE TYCOON — DATA & ARCHITECTURE SELF-AUDIT');
console.log('==========================================================');

if (!fs.existsSync(gameDataPath)) {
  logError(`Missing SSOT data file: ${gameDataPath}`);
  process.exit(1);
}

const raw = fs.readFileSync(gameDataPath, 'utf8');
let data;
try {
  data = JSON.parse(raw);
  logOk('public/data/gamedata.json is valid JSON.');
} catch (err) {
  logError(`Invalid JSON in gamedata.json: ${err.message}`);
  process.exit(1);
}

const recipes = data.recipes || {};
const ingredients = data.ingredients || {};
const marketCatalog = data.marketCatalog || [];
const calendarEvents = data.calendarEvents || [];
const sovWords = data.sovWords || [];

const recipeIds = new Set(Object.keys(recipes));
const ingredientIds = new Set(Object.keys(ingredients));
const catalogIds = new Set(marketCatalog.map((i) => i.id));

// 1. Check Recipe requirements & ingredients against ingredients and marketCatalog
for (const [rId, recipe] of Object.entries(recipes)) {
  for (const reqId of Object.keys(recipe.requirements || {})) {
    if (!ingredientIds.has(reqId)) {
      logError(`Recipe "${rId}" requires "${reqId}", which is missing from gamedata.ingredients.`);
    }
    if (!catalogIds.has(reqId)) {
      logError(`Recipe "${rId}" requires "${reqId}", which is missing from gamedata.marketCatalog.`);
    }
  }
  for (const ing of recipe.ingredients || []) {
    if (!ingredientIds.has(ing.id)) {
      logError(`Recipe "${rId}" ingredient "${ing.id}" is missing from gamedata.ingredients.`);
    }
  }
}

// 2. Check Market Catalog vs Ingredients (except 'gas' and infinite garnishes)
for (const item of marketCatalog) {
  if (item.id !== 'gas' && !ingredientIds.has(item.id)) {
    logWarn(`Market item "${item.id}" exists in marketCatalog but not in gamedata.ingredients.`);
  }
}
for (const [ingId, ingCfg] of Object.entries(ingredients)) {
  if (!ingCfg.infinite && !catalogIds.has(ingId)) {
    logWarn(`Ingredient "${ingId}" exists in gamedata.ingredients but cannot be bought in marketCatalog.`);
  }
}

// 3. Check SOV Words ingredientId references
for (const word of sovWords) {
  if (word.ingredientId) {
    if (!ingredientIds.has(word.ingredientId)) {
      logWarn(`sovWords "${word.id}" (${word.text}) references ingredientId "${word.ingredientId}" missing from gamedata.ingredients.`);
    }
    const isInfinite = Boolean(ingredients[word.ingredientId]?.infinite);
    if (!isInfinite && !catalogIds.has(word.ingredientId)) {
      logWarn(`sovWords "${word.id}" (${word.text}) references ingredientId "${word.ingredientId}" missing from gamedata.marketCatalog.`);
    }
  }
}

// 4. Check Calendar Events demandModifiers against recipes
for (const ev of calendarEvents) {
  if (ev.demandModifiers) {
    for (const modRecipeId of Object.keys(ev.demandModifiers)) {
      if (!recipeIds.has(modRecipeId)) {
        logError(`CalendarEvent Day ${ev.day} ("${ev.title}") references unknown recipe "${modRecipeId}" in demandModifiers.`);
      }
    }
  }
}

// 5. Check Offline RAG Grammar Knowledge Base (grammarKnowledgeBase)
const grammarKB = data.grammarKnowledgeBase || {};
const requiredDiagnosticCodes = [
  'ERR_PARTICLE_ESEO_IN_GARNISH',
  'ERR_PARTICLE_E_FOR_DYNAMIC_COOK',
  'ERR_MISSING_LOCATION_PARTICLE',
  'ERR_MISSING_OBJECT_PARTICLE',
  'ERR_LOCATION_VERB_MISMATCH',
  'ERR_GARNISH_BEFORE_CORE',
  'ERR_WRONG_INGREDIENT_FOR_ORDER',
  'ERR_COUNTER_SYSTEM_MISMATCH'
];
for (const code of requiredDiagnosticCodes) {
  const card = grammarKB[code];
  if (!card) {
    logError(`Missing required diagnostic card "${code}" in gamedata.grammarKnowledgeBase.`);
  } else {
    for (const field of ['code', 'category', 'title', 'koRule', 'enHint', 'wrongExample', 'correctExample']) {
      if (!card[field] || typeof card[field] !== 'string') {
        logError(`grammarKnowledgeBase["${code}"] is missing valid string field "${field}".`);
      }
    }
  }
}
if (Object.keys(grammarKB).length >= requiredDiagnosticCodes.length && errors === 0) {
  logOk(`grammarKnowledgeBase validated (${Object.keys(grammarKB).length} diagnostic cards ready for Offline RAG).`);
}

// 6. Check root scratch files (both 05_Digital_Prototype and repo root)
const repoRootDir = path.resolve(rootDir, '..');
for (const scratchFile of ['rewrite.js', 'keys.txt']) {
  if (fs.existsSync(path.join(rootDir, scratchFile)) || fs.existsSync(path.join(repoRootDir, scratchFile))) {
    logWarn(`Temporary scratch file "${scratchFile}" still exists outside _archive.`);
  }
}

console.log('----------------------------------------------------------');
console.log(`Audit Summary: ${errors} error(s), ${warnings} warning(s).`);
console.log('==========================================================');

if (errors > 0) {
  process.exit(1);
}
