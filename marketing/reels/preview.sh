#!/bin/bash
# bash preview.sh clips/<file>.json <name>...   one contact sheet per clip: out/<name>-sheet.jpg
set -e; cd "$(dirname "$0")"; mkdir -p out; f=$1; shift
for n in "$@"; do rm -f out/$n-[0-9]*.jpg; done
printf '%s\n' "$@" | xargs -P 3 -I{} bash -c "node \$(node -p \"JSON.parse(fs.readFileSync('$f'))['{}'].keys?'city':'reel'\").cjs '$f' {} preview"
python3 -I - "$@" <<'P'
import sys, glob
from PIL import Image
for name in sys.argv[1:]:
    fs = sorted(glob.glob(f'out/{name}-[0-9]*.jpg')); o = Image.new('RGB', (180*len(fs), 320))
    for i, p in enumerate(fs): o.paste(Image.open(p).resize((180, 320)), (i*180, 0))
    o.save(f'out/{name}-sheet.jpg')
P
