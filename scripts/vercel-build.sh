#!/usr/bin/env bash
set -euo pipefail

export PATH="$HOME/.cargo/bin:$PATH"

if ! command -v rustup >/dev/null 2>&1; then
  echo "[vercel] Installing minimal Rust toolchain..."
  curl https://sh.rustup.rs -sSf | sh -s -- -y --profile minimal --default-toolchain stable
fi

rustup target add wasm32-unknown-unknown >/dev/null 2>&1 || true

if ! command -v wasm-pack >/dev/null 2>&1; then
  echo "[vercel] Installing wasm-pack..."
  curl https://rustwasm.github.io/wasm-pack/installer/init.sh -sSf | sh
fi

npm --prefix 05_Digital_Prototype run build
