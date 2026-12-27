#!/bin/bash
# Membangun program dan folder publish/ (paket siap kirim). Pemakaian: bash scripts/publish.sh [mac]
# Mac: dibangun langsung. Windows: lewat Docker (mengunduh mingw saat pertama). Argumen "mac" melewati Windows.
set -e
cd "$(dirname "$0")/.."
command -v cargo >/dev/null || PATH="$HOME/.cargo/bin:$PATH"

paket() { # nama program hasil pemasang
  dir="publish/$1"
  mkdir -p "$dir"
  cp "$2" "$dir/$3"
  cp "scripts/paket/$4" scripts/paket/BACA-DULU.txt "$dir/"
  chmod 755 "$dir/$3" "$dir/$(basename "$4")"
  (cd publish && zip -qrX "$1.zip" "$1")
  echo "Jadi: $dir dan $dir.zip"
}

rm -rf publish
mkdir -p publish bin

if [ "$(uname)" = Darwin ]; then
  cargo build --release --manifest-path rust/Cargo.toml
  program=rust/target/release/wirely
  if rustup target list --installed | grep -q x86_64-apple-darwin; then
    for t in aarch64-apple-darwin x86_64-apple-darwin; do cargo build --release --manifest-path rust/Cargo.toml --target "$t"; done
    program=rust/target/wirely-universal
    lipo -create -output "$program" rust/target/aarch64-apple-darwin/release/wirely rust/target/x86_64-apple-darwin/release/wirely
  else
    echo "Mac Intel dilewati (rustup target add x86_64-apple-darwin): paket Mac hanya untuk chip Apple."
  fi
  # manifest plugin mencari program di bin/. Hapus dulu: menimpa program yang sedang dipakai membuat macOS menolaknya.
  rm -f bin/wirely
  cp "$program" bin/wirely
  paket wirely-mac "$program" wirely mac/pasang.command
fi

if [ "$1" != mac ]; then
  docker run --rm -v "$PWD:/src" -w /src/rust -v wirely-cargo:/usr/local/cargo/registry rust:1-slim-bookworm sh -c \
    'apt-get update -qq && apt-get install -y -qq --no-install-recommends gcc-mingw-w64-x86-64 >/dev/null && rustup target add x86_64-pc-windows-gnu && cargo build --release --locked --target x86_64-pc-windows-gnu --target-dir target/windows'
  paket wirely-windows rust/target/windows/x86_64-pc-windows-gnu/release/wirely.exe wirely.exe windows/pasang.cmd
fi
