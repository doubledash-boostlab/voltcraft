#!/bin/bash
# Memasang Wirely, menyambungkannya ke Claude, lalu membukanya.
cd "$(dirname "$0")" || exit 1
chmod +x wirely
# Program ini tidak ditandatangani Apple, jadi tanda "diunduh dari internet" dilepas dulu.
xattr -d com.apple.quarantine wirely 2>/dev/null
./wirely setup || { echo "Pemasangan gagal."; exit 1; }
echo
echo "Membuka Wirely..."
exec ./wirely
