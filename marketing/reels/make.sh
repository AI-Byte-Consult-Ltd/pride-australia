#!/bin/bash
# bash make.sh clips/<file>.json <video folder> <name>...   film + music, up to 3 at a time
set -e; cd "$(dirname "$0")"; mkdir -p out "$2"; f=$1; dir=$2; shift 2
one() {
  R=$(node -p "JSON.parse(fs.readFileSync('$1'))['$3'].keys?'city':'reel'"); node $R.cjs "$1" "$3"; D=$(ffprobe -v error -show_entries format=duration -of csv=p=0 out/$3.raw.mp4)
  python3 music.py out/$3.wav "$D" "$(node -p "JSON.parse(fs.readFileSync('$1'))['$3'].seed||1")"
  ffmpeg -y -loglevel error -i out/$3.raw.mp4 -i out/$3.wav -c:v copy -af loudnorm=I=-15:TP=-1.5 -ar 48000 -c:a aac -b:a 128k -shortest -movflags +faststart "$2/$3.mp4"
  rm out/$3.raw.mp4 out/$3.wav
}
export -f one; printf '%s\n' "$@" | xargs -P 3 -I{} bash -ec "one $f $dir {}"
