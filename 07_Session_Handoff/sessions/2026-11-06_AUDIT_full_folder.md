# K-BITE Tycoon — Full Folder Audit (2026-11-06)

**Scope:** Every non-generated file in `HFT/`: 7 pillar docs, handoff and session logs, `.agents` skills, archive, all 36 frontend source files, `kbite-core` (Rust), `src-tauri`, `gamedata.json`, configs and the git index. I skipped `node_modules/`, `target/`, `dist/` and git objects.
**Method:** I read the files and also ran the toolchain on a copy of the folder: `npm run audit`, `npm run build`, `cargo test -p kbite-core`, `cargo clippy`, `cargo check -p kbite-tauri`, plus a probe of save-file compatibility and a broken-link scan.

## Verified results

| Check | Result |
|---|---|
| `npm run audit` (tsc + audit-data.mjs) | PASS, 0 errors |
| `npm run build` | PASS. One warning: 606 kB JS chunk (>500 kB) |
| `cargo test -p kbite-core` | 53/53 PASS. **Only 5 are logic tests; 48 are ts-rs binding exports** |
| `cargo clippy -p kbite-core` | 1 warning (empty line after doc comment) |
| `cargo check -p kbite-tauri` | **FAIL**: `failed to open icon src-tauri/icons/icon.png` |
| tsc with `--noUnusedLocals --noUnusedParameters` | 85 unused imports and variables |

---

## 🔴 Critical

**C1. None of the Nov-5 work is committed to git.**
- The `.git/index` was last written on 2026-05-24. The last commit was on 2026-05-22 (branch `dev`).
- The index still has the old flat layout (`src/`, `package.json`, `rewrite.js`, `keys.txt` at the root).
- These are all untracked: the 7-pillar restructure, the docs, `gamedata.json`, `kbite-core`, `src-tauri` and the handoff files.
- One disk failure loses all of it.
- Also, when you commit: Vercel deploys `camarozz/hangul-food-truck-tycoon` from the repo root, but the app now lives in `05_Digital_Prototype/`. Vercel's **Root Directory** setting must change, or the live deploy breaks.

**C2. The `.gitignore` files don't exclude the Rust build output.**
- Neither the root nor `05_Digital_Prototype/.gitignore` ignores `target/` or `src-tauri/gen/`.
- A plain `git add .` would commit hundreds of MB of build artifacts.
- Fix: add `target/` and `src-tauri/gen/`.

**C3. The desktop (Tauri) app doesn't compile.**
- `src-tauri/icons/` doesn't exist, so `generate_context!` panics.
- The handoff reports PASS only for `kbite-core`. The Tauri shell was never built.
- Fix: run `npx tauri icon <png>` to generate the icons.

## 🟠 High

**H1. "Dual-target" is really two separate engines.**
- `coreBridge.ts` never loads the WASM build.
- On the web, `executeSovStepBridge` and `parseMarketOrderBridge` return `null`, so the game falls back to the old TypeScript logic in `useCookingEngine.ts` and `RestockStation.tsx`.
- So the web (Vercel) version runs TypeScript game logic, and the desktop version runs Rust game logic. They can drift apart without anyone noticing, and no parity test exists.
- 13 of the 18 Tauri commands are never called from the frontend: `advance_day`, `cmd_complete_serving_shift`, `buy_market_cart`, `cmd_spawn_customer`, `cmd_generate_daily_market` and others.
- Day advance, rent, loans and spoilage live in both `GameContext.tsx` and `economy/mod.rs`.

**H2. The generated TypeScript bindings are wrong.**
- `ts-rs` is built with `default-features = false`, which turns off its `serde-compat` feature.
- So the bindings ignore `#[serde(rename_all = "camelCase")]` and emit `days_left`, `max_storage` and so on, while the real JSON uses `daysLeft` and `maxStorage`.
- They also type `i64` as `bigint`, but the JSON is a plain `number`.
- Fix: enable the `serde-compat` feature explicitly, or don't rely on the bindings.

**H3. The bindings are written to a different folder than the handoff says.**
- `export_to = "../src/bindings/"` resolves to `kbite-core/src/bindings/`, not `05_Digital_Prototype/src/bindings/`.
- Nothing imports them, so H2 has no effect today. That will change as soon as someone imports them.

**H4. Desktop saves are fragile.**
- `CoreGameState` has no `#[serde(default)]`, and `reputation`, `gas` and `money` are integers. I tested the TypeScript `SaveData` against it:
  - A fresh save loads: **OK**.
  - An older save with no `stats` field: **FAIL**.
  - Any fractional value, such as `reputation: 12.5` or `gas: 87.5`: **FAIL**.
- The bridge catches the error and falls back to localStorage, so on desktop, saves to disk silently stop working.
- Fix: add `#[serde(default)]` at the struct level, and either round values on the TypeScript side or use `f64`.

## 🟡 Medium (gameplay and logic)

- **M1. Upgrade order changes storage capacity.**
  - Upgrade `'8'` (Wide Prep Board) adds +5 slots. Upgrade `'4'` sets `maxStorage = 30` outright (`GameContext.tsx:666-667`).
  - Buying 8 then 4 gives 30, and the +5 is lost. Buying 4 then 8 gives 35, which is above the documented maximum of 30.
- **M2. Spoiling ingredients can be charged twice in dev.**
  - `advanceDay` calls `setMoney`, `setActiveLoan` and `setReputation` inside other state-setter callbacks.
  - Under `<StrictMode>` in dev, React runs those callbacks twice. That can charge rent or loans twice and apply the spoilage penalty twice.
  - Production builds run them once, but the pattern is fragile.
- **M3. Failed cooking attempts still use up ingredients.**
  - In the TypeScript path, ingredients are deducted *before* the SOV sentence is checked (`useCookingEngine.ts:373-382`).
  - Check whether the Rust path does the same, and document whichever behavior you intend.
- **M4. The Mini-Fridge text doesn't match what it does.**
  - The upgrade says "Fresh goods last 4 days instead of 2". Base shelf lives are actually 3–6 days, and the effect is just `shelfLifeModifier: 2`.
  - Also, the modifier only applies to new purchases, not to stock you already have.
- **M5. Rent doesn't work the way the docs describe.**
  - The docs give the formula `80,000 + day×8,000`, which reads like a daily rent. The code only charges on `RENT` event days, and the only one is Day 9.
  - On Day 9 it charges 152,000₩, while the event and the ledger say 150,000₩.
- **M6. Fresh ingredients don't age at all for the first 3 days** (`prevDay < 3`), in both engines. This isn't documented.
- **M7. Hard-coded data is still left over,** which goes against the SSOT rule in the context brief:
  - `InventoryPanel.tsx:45` hard-codes the Korean names.
  - `useCookingEngine.ts:378` has a special case for `'beef'` that deducts the burger requirements.
  - The burger variants are listed in about 8 places.
  - The dev panel in `App.tsx:307,351` has its own recipe lists.
- **M8. The two engines start with different default trucks.** TypeScript uses `standard`/`yellow`; Rust's `TruckConfig::default` uses `adj1`/`c3 green`.

## 🔵 Docs and hygiene

- **D1. The REP scale doesn't match the code.** The GDD says `0.0–5.0 ★`; the code uses 0–100 everywhere.
- **D2. There are 14 broken links in the docs.**
  - Pillars II, III and IV and the CHANGELOG link to `../src/...` and `../public/...`. Those paths need `05_Digital_Prototype/` in them.
  - The handoff links to `05_Digital_Prototype/src/bindings/`, which doesn't exist.
- **D3. Changes after the handoff weren't logged.**
  - `ServingStation.tsx`, `useCookingEngine.ts` and `AutomationEngine.tsx` were edited at 17:24–17:25 on Nov 5, after the last handoff entry at 17:12.
  - A backup folder, `backup_..._serving_restore_20261106`, was created, but no handoff entry or CHANGELOG line explains the "serving restore".
- **D4. Version numbers disagree.** The CHANGELOG says `1.5.2-dev`, while `package.json` says `1.5.1c` and the Cargo/Tauri files say `1.5.1`. Also, `package.json` still has `"name": "react-example"`.
- **D5. The README is stale.** It lists Firebase/Firestore as the backend, but there is no Firebase code or dependency.
- **D6. There's a dead dependency that could leak an API key.**
  - `@google/genai` is never imported.
  - `vite.config.ts` still `define`s `GEMINI_API_KEY`. Anyone who sets it in `.env` will have the key compiled into the public client bundle.
  - Fix: remove both.
- **D7. The audit script is much weaker than the handoff implies.**
  - `audit-data.mjs` only checks references inside `gamedata.json`.
  - It doesn't check that Rust and TypeScript agree, that the docs are consistent, that links work, or that the Tauri build passes.
  - It also checks for `rewrite.js` and `keys.txt` in `05_Digital_Prototype/`, but those used to live at the repo root.
- **D8. Small cleanup items:**
  - The context brief still points to the old path, `c:\Users\Admin\Desktop\food truck dev`.
  - Tauri's `csp: null` turns off the content-security policy.
  - The soda item is `음료수` in the market but `탄산음료` in the SOV words. That's confusing for learners.
  - The `.agents/deploy-release` skill pushes and publishes a release without running the audit first.

---

## Suggested order of work
1. Add `target/` and `src-tauri/gen/` to `.gitignore`, then commit everything on a branch (C1, C2). Update the Vercel root directory before merging.
2. Generate the Tauri icons and confirm `cargo check -p kbite-tauri` passes (C3).
3. Pick one engine, either Rust everywhere via WASM or TypeScript only, or add parity tests (H1). Fix ts-rs `serde-compat` and the export path (H2, H3) and the save defaults (H4).
4. Fix the upgrade-order and Mini-Fridge logic (M1, M4) and move the `advanceDay` side effects out of the state-setter callbacks (M2).
5. Do a docs pass: the REP scale, the broken links, the versions, the README, and a handoff entry for the serving restore (D1–D5).
