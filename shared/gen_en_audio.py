"""Records the English meanings that Listen mode reads after each word (gTTS, pip install gTTS).

    python3 shared/gen_en_audio.py        makes only the clips that are missing

Chinese: HSK_Sprint/src/vocab.txt  -> HSK_Sprint/site/audio/en/
Italian: Language_Practice/src/packs/it/vocab.txt -> Language_Practice/site/audio/en/
Words you add in the app have no English clip; Listen then reads only the word.
"""
import os, sys, time
from concurrent.futures import ThreadPoolExecutor
from gtts import gTTS
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(R, 'shared'))
from listen_text import en_say, fnv


def meanings(path, field):
    out = []
    for line in open(path, encoding='utf8'):
        if line.strip() and not line.startswith('#'):
            out.append(line.rstrip('\n').split('|')[field])
    return out


JOBS = [(os.path.join(R, 'HSK_Sprint/src/vocab.txt'), 2, os.path.join(R, 'HSK_Sprint/site/audio/en')),
        (os.path.join(R, 'Language_Practice/src/packs/it/vocab.txt'), 2, os.path.join(R, 'Language_Practice/site/audio/en'))]


def one(item):
    t, fp = item
    if os.path.exists(fp) and os.path.getsize(fp) > 500:
        return True
    for a in range(6):
        try:
            gTTS(t, lang='en', tld='co.uk').save(fp + '.part')
            if os.path.getsize(fp + '.part') > 500:
                os.replace(fp + '.part', fp)
                return True
        except Exception:
            time.sleep(1.5 * (a + 1))
    return False


bad = 0
for src, field, out in JOBS:
    os.makedirs(out, exist_ok=True)
    texts = {}
    for e in meanings(src, field):
        t = en_say(e)
        if t:
            k = fnv(t)
            assert texts.get(k, t) == t, t
            texts[k] = t
    with ThreadPoolExecutor(6) as ex:
        res = list(ex.map(one, [(t, f'{out}/{k}.mp3') for k, t in texts.items()]))
    unused = {f[:-4] for f in os.listdir(out) if f.endswith('.mp3')} - set(texts)
    print(os.path.relpath(out, R), 'clips', sum(res), 'of', len(res), 'unused', len(unused))
    bad += res.count(False)
sys.exit(1 if bad else 0)
