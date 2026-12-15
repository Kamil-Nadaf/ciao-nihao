"""Makes the missing recorded clips for one language with gTTS (pip install gTTS), same method as the HSK app.

    python3 gen_audio.py it
"""
import os, sys, time
from concurrent.futures import ThreadPoolExecutor
from gtts import gTTS
from build import SITE, clips, fnv, load_pack, verb_clips
pk = load_pack(sys.argv[1])
OUT = os.path.join(SITE, 'audio', pk['code'])
os.makedirs(OUT, exist_ok=True)
names = {}
for t in clips(pk) + verb_clips(pk):
    assert fnv(t) not in names, t
    names[fnv(t)] = t


def one(item):
    k, t = item
    fp = f'{OUT}/{k}.mp3'
    if os.path.exists(fp) and os.path.getsize(fp) > 500:
        return True
    for a in range(6):
        try:
            gTTS(t, lang=pk['gtts']).save(fp + '.part')
            if os.path.getsize(fp + '.part') > 500:
                os.replace(fp + '.part', fp)
                return True
        except Exception:
            time.sleep(1.5 * (a + 1))
    return False


with ThreadPoolExecutor(6) as ex:
    res = list(ex.map(one, names.items()))
print('clips', sum(res), 'failed', [t for t, r in zip(names.values(), res) if not r])
sys.exit(0 if all(res) else 1)
