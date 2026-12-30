#!/bin/sh
# Film « Trois risques » : téléchargement, rendu 3D, habillage, son, assemblage.
# prérequis : ffmpeg, Python 3.13, pip install bpy numpy pillow scipy soundfile   (environ 2 h de rendu sur 4 cœurs)
set -e
cd "$(dirname "$0")"; PY=${PY:-python3}; O=${O:-out}; mkdir -p "$O"; N=$(cat duree.txt)
[ -d "$O/a" ] || $PY assets.py "$O/a"
$PY scene.py "$O/a" "$O/r" --track --range 1-$N --size 720x1280 --spp 12
$PY scene.py "$O/a" "$O/rr" --passe rais --range 1-$N --size 360x640
$PY post.py "$O/r" "$O/rr" "$O/r/track.json" "$O/image.mp4"
$PY son.py "$O/mix.wav"
AF=$(ffmpeg -hide_banner -i "$O/mix.wav" -af loudnorm=I=-14:TP=-1.5:LRA=7:print_format=json -f null - 2>&1 | $PY -c "
import sys, json; s = sys.stdin.read(); d = json.loads(s[s.rindex('{'):s.rindex('}') + 1])
print('loudnorm=I=-14:TP=-1.5:LRA=7:measured_I=%s:measured_TP=%s:measured_LRA=%s:measured_thresh=%s:offset=%s' % tuple(d[k] for k in ('input_i', 'input_tp', 'input_lra', 'input_thresh', 'target_offset')))")
ffmpeg -v error -y -i "$O/image.mp4" -i "$O/mix.wav" -c:v copy -af "$AF" -ar 48000 -c:a aac -b:a 256k -movflags +faststart trois-risques.mp4
ffmpeg -v error -y -ss 9 -i trois-risques.mp4 -frames:v 1 -q:v 2 poster.jpg
