"""Place the five voice-over lines in each film and, for the first five films (made without voice),
compute a time warp that stretches each section so its line fits.  Writes, per film:
  warp.js   (window.WARP = [[orig, new], ...] or null; window.VO_DUR)
  warp.json (same, plus the voice placement, read by mix.py)
  subtitles_fr.srt"""
import json, os
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(HERE)
W = json.load(open(os.path.join(HERE, 'words.json')))
L = ['L1', 'L2', 'L3', 'L4', 'L5']; GAP = .45
# film: (original duration, anchors in original time where each line belongs)  — None duration = native film
FILMS = {
  '1-swiss':        (26.0, [1.0, 7.25, 14.8, 17.0, 21.5]),
  '2-tableau':      (27.5, [0.4, 6.5, 14.1, 17.6, 20.6]),
  '3-pictogrammes': (30.0, [1.0, 4.75, 12.0, 21.0, 25.5]),
  '4-riso':         (27.0, [0.4, 5.0, 11.5, 16.5, 21.5]),
  '5-keynote':      (26.5, [0.4, 7.6, 12.0, 15.2, 20.0]),
}
NATIVE = [0.6, 6.6, 12.1, 20.5, 27.3]; NATIVE_DUR = 33.0
for f in ['6-plan', '7-neons', '8-pop', '9-metro', '10-lanterne']: FILMS[f] = (None, NATIVE)

def srt_time(t): ms = int(round(t * 1000)); return f'{ms // 3600000:02d}:{ms // 60000 % 60:02d}:{ms // 1000 % 60:02d},{ms % 1000:03d}'
for film, (dur, anc) in FILMS.items():
    d = os.path.join(ROOT, film)
    if not os.path.isdir(d): continue
    if dur is None:
        starts, warp, new_dur = anc, None, NATIVE_DUR
    else:
        starts = [anc[0]]
        for i in range(1, 5): starts.append(max(starts[-1] + (anc[i] - anc[i - 1]), starts[-1] + W[L[i - 1]]['dur'] + GAP))
        new_dur = max(starts[4] + (dur - anc[4]), starts[4] + W['L5']['dur'] + 1.6)
        warp = [[0, 0]] + [[a, round(s, 3)] for a, s in zip(anc, starts)] + [[dur, round(new_dur, 3)]]
    vo = [[k, round(s, 3)] for k, s in zip(L, starts)]
    json.dump({'warp': warp, 'dur': round(new_dur, 3), 'vo': vo}, open(os.path.join(d, 'warp.json'), 'w'))
    open(os.path.join(d, 'warp.js'), 'w').write(f'window.WARP = {json.dumps(warp)}; window.VO_DUR = {round(new_dur, 3)};\n')
    cues = []
    for k, s in vo:
        for a, b, txt in W[k]['cues']: cues.append((s + a, s + max(b, a + 1.8) + .3, txt))
    for i in range(len(cues) - 1): cues[i] = (cues[i][0], min(cues[i][1], cues[i + 1][0] - .05), cues[i][2])
    txt = txt_ = ''
    with open(os.path.join(d, 'subtitles_fr.srt'), 'w') as fo:
        for i, (a, b, t) in enumerate(cues): fo.write(f'{i + 1}\n{srt_time(a)} --> {srt_time(b)}\n{t.replace(" ?", " ?").replace(" :", " :")}\n\n')
    print(film, 'dur', round(new_dur, 2), 'vo', [s for _, s in vo])
