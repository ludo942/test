#!/bin/sh
# Reconstruit la vidéo : découpe de la voix, événements, mixage, image, assemblage.
set -e; cd "$(dirname "$0")"; O=out; mkdir -p $O
python3 timing.py > $O/timing.log; node render.mjs stills $O/st 0 
python3 mix.py $O/st/events.json $O/mix.wav & node render.mjs video $O/video.mp4 30 4 & wait
python3 srt.py
ffmpeg -y -v error -i $O/video.mp4 -i $O/mix.wav -c:v copy -af loudnorm=I=-14:TP=-1.5:LRA=7,aresample=48000 -c:a aac -b:a 192k -movflags +faststart -shortest abecedaire-formation-inspiratech.mp4
