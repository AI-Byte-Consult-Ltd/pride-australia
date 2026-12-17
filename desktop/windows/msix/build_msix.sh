#!/usr/bin/env bash
# Build the Store MSIX on Linux: cross-compile with mingw-w64 and pack with pack_msix.py.
# usage: IDENTITY_NAME=... PUBLISHER="CN=..." [PUBLISHER_DISPLAY_NAME=...] [DISPLAY_NAME=...] [VERSION=1.0.0.0] ./build_msix.sh OUT.msix
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"; app="$(dirname "$here")"
out="$(realpath -m "${1:-PRIDE-Social-Network.msix}")"
: "${IDENTITY_NAME:?set IDENTITY_NAME from Partner Center}" "${PUBLISHER:?set PUBLISHER (CN=...) from Partner Center}"
PUBLISHER_DISPLAY_NAME="${PUBLISHER_DISPLAY_NAME:-AI Byte Consult Ltd.}"
DISPLAY_NAME="${DISPLAY_NAME:-PRIDE Social Network}"
VERSION="${VERSION:-1.0.0.0}"
export IDENTITY_NAME PUBLISHER PUBLISHER_DISPLAY_NAME DISPLAY_NAME VERSION

(cd "$app" && cargo build --release --target x86_64-pc-windows-gnu)
rel="$app/target/x86_64-pc-windows-gnu/release"
stage="$(mktemp -d)"; mkdir -p "$stage/Assets"
cp "$rel/pride-social.exe" "$rel/WebView2Loader.dll" "$stage/"
# no resources.pri on Linux, so each asset ships once, unqualified, at its scale-100 size
for f in "$here"/Assets/*.scale-100.png; do b="$(basename "$f" .scale-100.png)"; cp "$f" "$stage/Assets/$b.png"; done
python3 - "$here/AppxManifest.template.xml" "$stage/AppxManifest.xml" <<'PY'
import os, sys
from xml.sax.saxutils import escape
s = open(sys.argv[1], encoding="utf-8").read()
for k in ("IDENTITY_NAME", "PUBLISHER", "PUBLISHER_DISPLAY_NAME", "DISPLAY_NAME", "VERSION"):
    s = s.replace(f"__{k}__", escape(os.environ[k], {'"': "&quot;"}))
open(sys.argv[2], "w", encoding="utf-8").write(s)
PY
python3 -I "$here/pack_msix.py" "$stage" "$out"
rm -rf "$stage"
