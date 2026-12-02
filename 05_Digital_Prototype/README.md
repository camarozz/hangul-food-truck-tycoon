# K-BITE Tycoon (`v1.5.2`) 🍔🚐

**K-BITE Tycoon** (*Hangul Food Truck Tycoon*) is a retro CRT time-management food truck simulation and practical Korean learning game powered by a unified **Rust Core (`kbite-core`)** running on both **Web / Vercel (`wasm-bindgen`)** and **Desktop (`Tauri v2` + GNU MinGW-w64)**.

### 🎮 Play the Game Live
**[Play K-BITE Tycoon Here!](https://hangul-food-truck-tycoon.vercel.app/)** *(Web version runs the same `kbite-core` Rust reducer compiled to WebAssembly, with `localStorage` persistence).*

---

## 🏗️ Architecture (Unified Rust Reducer + Dual-Target)
- **`kbite-core/`**: Pure-Rust reducer engine (`step(data, state, action) -> StepOutcome`) owning 100% of game state, Korean number conversion, SOV grammar validation, inventory/market/loan economics, and shift logic. Exports 57 TypeScript contracts via `ts-rs` to `src/bindings/`.
- **`src-tauri/`**: Thin Tauri v2 Desktop host wrapping `kbite-core` with `#[tauri::command]`, single-instance lock, hot-reloading `gamedata.json` in dev, embedded SSOT in release, and atomic AppData disk saves.
- **`src/`**: React 19 + TypeScript 5.8 + Tailwind CSS 4 CRT UI renderer, 60fps patience/UI animations, and Web Audio API sound engine (`audioManager.ts`), communicating through the isomorphic `src/lib/coreBridge.ts`.

---

## 🚀 Quick Start

All commands run from `05_Digital_Prototype/` (or via root wrapper scripts in `../package.json`).

### 1. Prerequisites
- **Node.js** >= 20 & `npm`
- **Rust (`stable-x86_64-pc-windows-gnu` on Windows)** with target `wasm32-unknown-unknown`
- **`wasm-pack`** (`cargo install wasm-pack`)

### 2. Web Dev & Production Build
```bash
npm install
npm run dev        # Auto-builds WASM if missing, then starts Vite on port 1420
npm run build      # Generates fresh WASM + TypeScript production bundle into dist/
```

### 3. Desktop Dev & Installer Build (Tauri v2)
```bash
npm run tauri dev    # Starts Vite + Tauri desktop window with disk gamedata.json hot-reload
npm run tauri build  # Builds release .exe and NSIS installer under src-tauri/target/release/bundle/
```

### 4. Tests, Bindings & Full CI Check
```bash
npm run core:test    # Runs kbite-core unit tests + exports ts-rs bindings to src/bindings/
npm run core:wasm    # Compiles kbite-core to WebAssembly in src/wasm-pkg/
npm run audit        # TypeScript check (tsc --noEmit) + gamedata.json/mirror SSOT integrity audit
npm run ci           # Full check: cargo test + audit + clippy -D warnings
```
