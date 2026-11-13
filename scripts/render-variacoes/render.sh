#!/bin/sh
# Uma variação por vez: planta no data dir local, GPU conferida antes de cada render.
S=$(cd "$(dirname "$0")" && pwd)
for v in "$@"; do
  m=$(nvidia-smi --query-gpu=memory.used --format=csv,noheader,nounits)
  [ "$m" -lt 6000 ] || { echo "GPU $m MiB: parado"; exit 1; }
  python3 $S/plantas.py $v $S/data/campus.json
  w=2560; z=""
  [ "$v" = 3 ] && w=2000
  [ "$v" = 10 ] && z="1000,120,1"
  timeout 120 node $S/shot.cjs "http://127.0.0.1:4790/?v=$v" $S/v$(printf %02d $v).png 10000 $w $z || echo "falhou $v"
done
