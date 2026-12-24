#!/bin/bash
# several places at once: shots.sh out.png W H dpr '<stage>|<put json>|<cam>|<look>|<fov>|<flags json>' ...
OUT=$1; W=$2; H=$3; D=$4; shift 4; S=${SHOTS:-${TMPDIR:-/tmp}}; cd "$(dirname "$0")/.." || exit 1; i=0; F=()
for q in "$@"; do IFS='|' read -r st put cam look fov flags at <<< "$q"; f=$S/shot_$i.png; F+=($f); node tools/stage.js $st "{\"w\":$W,\"h\":$H,\"dpr\":$D,\"flags\":${flags:-{\}},\"put\":$put,\"shots\":[{\"out\":\"$f\",\"cam\":$cam,\"look\":$look,\"fov\":${fov:-60}${at:+,\"at\":$at}}]}" 2>&1 | cut -c1-600 | head -8 & i=$((i+1)); done; wait
${PYTHON:-python3} - "$OUT" "${F[@]}" <<'PY'
import sys
from PIL import Image
L=[Image.open(f) for f in sys.argv[2:]]; w=sum(i.width for i in L)+10*(len(L)-1); c=Image.new('RGB',(w,max(i.height for i in L))); x=0
for i in L: c.paste(i,(x,0)); x+=i.width+10
c.save(sys.argv[1])
PY
