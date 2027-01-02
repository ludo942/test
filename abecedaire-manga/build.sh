#!/bin/sh
# Reconstruit la version manga (voix : ../abecedaire-formation/vo). Vidéo, tome PDF, sous-titres, affiche.
set -e; cd "$(dirname "$0")"; O=out; N=abecedaire-manga-inspiratech; mkdir -p $O vo; cp ../abecedaire-formation/vo/voix.wav vo/
node render.mjs stills $O/pages pages
python3 mix.py $O/pages/events.json $O/mix.wav & node render.mjs video $O/video.mp4 30 4 & wait
python3 srt.py; cp $O/pages/000.jpg affiche.jpg
python3 -c "import img2pdf,glob;open('$N.pdf','wb').write(img2pdf.convert(sorted(glob.glob('$O/pages/*.jpg')),layout_fun=img2pdf.get_layout_fun((img2pdf.mm_to_pt(108),img2pdf.mm_to_pt(192))),title='La formation de A à Z, version manga',author='Inspiratech'))"
ffmpeg -y -v error -i $O/video.mp4 -i $O/mix.wav -c:v libx264 -preset fast -crf 30 -tune animation -pix_fmt yuv420p -af loudnorm=I=-14:TP=-1.5:LRA=7,aresample=48000 -c:a aac -b:a 192k -movflags +faststart -shortest $N.mp4
