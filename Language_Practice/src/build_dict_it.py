"""Builds packs/it/dict.txt, the offline Italian dictionary used by the Dictionary tab and the add-words form.

    python3 build_dict_it.py <kaikki Italian .jsonl> <it_50k.txt>

Sources: https://kaikki.org/dictionary/Italian/ (Wiktionary, CC BY-SA 4.0)
         https://github.com/hermitdave/FrequencyWords (2018/it/it_50k.txt, CC BY-SA 4.0)

Output, tab separated:  word with article | meaning | plural with article | rank | part of speech
After a line holding only "#", inflected forms:  form | lemma,lemma
"""
import collections, json, os, re, sys, unicodedata
H = os.path.dirname(os.path.abspath(__file__))
SRC, FREQ = sys.argv[1], sys.argv[2]
rank = {}
for i, l in enumerate(open(FREQ, encoding='utf8')):
    rank.setdefault(l.split(' ')[0], i + 1)
POS = {'noun': 'noun', 'verb': 'verb', 'adj': 'adjective', 'adv': 'adverb', 'prep': 'preposition', 'conj': 'conjunction',
       'intj': 'interjection', 'pron': 'pronoun', 'num': 'number', 'phrase': 'phrase', 'prep_phrase': 'phrase', 'det': 'determiner', 'article': 'article'}
BAD = {'obsolete', 'archaic', 'form-of', 'alt-of', 'alternative', 'misspelling', 'dated', 'literary', 'poetic', 'Old-Italian', 'vulgar', 'offensive', 'slur', 'derogatory', 'ethnic'}
VOW = re.compile(r'^h?[aeiouàèéìòù]', re.I)
LO = re.compile(r'^(s[^aeiouàèéìòù]|z|gn|ps|pn|x|y|i[aeou])', re.I)


def art(w, g, plural=False):
    v, lo = bool(VOW.match(w)), bool(LO.match(w))
    if plural:
        return ('le ' if g == 'f' else 'gli ' if v or lo else 'i ') + w
    if v and not (w[0].lower() == 'i' and lo):
        return "l'" + w
    return ('la ' if g == 'f' else 'lo ' if lo else 'il ') + w


def plain(s, like):
    """Wiktionary marks stress inside words (màngio); normal spelling keeps only a final accent."""
    out = []
    for i, c in enumerate(s):
        out.append(c if i == len(s) - 1 else ''.join(x for x in unicodedata.normalize('NFD', c) if not unicodedata.combining(x)))
    return ''.join(out)


rows, forms = {}, collections.defaultdict(list)
for line in open(SRC, encoding='utf8'):
    d = json.loads(line)
    w, pos = d['word'], POS.get(d['pos'])
    if not pos or len(w) > 28 or w.startswith('-') or w.endswith('-') or not re.match(r"^[a-zàèéìòùî' !?]+$", w):
        continue
    for s in d['senses']:
        for f in s.get('form_of', []):
            lemma = f.get('word', '')
            if rank.get(w, 99999) <= 50000 and lemma and lemma != w and lemma not in forms[w]:
                forms[w].append(lemma)
    gl = []
    for s in d['senses']:
        tags = set(s.get('tags', []))
        if tags & BAD or s.get('form_of') or s.get('alt_of') or not s.get('glosses'):
            continue
        g = re.sub(r'\s+', ' ', s['glosses'][-1]).strip().rstrip('.')
        if len(g) > 90 or g.lower().startswith(('synonym of', 'alternative', 'used other than', 'obsolete', 'inflection of', 'abbreviation')) or g in gl:
            continue
        gl.append(g)
    if not gl:
        continue
    r = rank.get(w, 60000)
    plural, show = '', w
    if pos == 'noun':
        tg = [t for s in d['senses'] for t in s.get('tags', [])]
        m, f = 'masculine' in tg, 'feminine' in tg
        exp = (d.get('head_templates') or [{}])[0].get('expansion', '')
        mm = re.match(re.escape(w) + r' (m|f)\b', exp)
        g = mm.group(1) if mm else 'f' if f and not m else 'm' if m else ''
        if not g:
            continue
        plonly = 'plural-only' in tg or re.match(re.escape(w) + r' [mf] (pl|plural)\b', exp)
        show = art(w, g, bool(plonly))
        if not plonly:
            ps = [x for x in d.get('forms', []) if 'plural' in x.get('tags', []) and not set(x['tags']) & (BAD | {'uncommon', 'rare', 'dialectal', 'feminine'} - ({'feminine'} if g == 'f' else set()))]
            if ps and re.match(r"^[a-zàèéìòù' ]+$", ps[0]['form']):
                plural = art(plain(ps[0]['form'], w), g, True)
            fem = [x for x in d.get('forms', []) if {'plural', 'feminine'} <= set(x.get('tags', [])) and not set(x['tags']) & BAD]
            fem = [x for x in fem if x['form'].endswith('a')]
            if g == 'm' and fem and w != 'muro':                     # uovo -> le uova, dito -> le dita
                plural = art(plain(fem[0]['form'], w), 'f', True)
            two = re.search(r"\b([a-zàèéìòù]+a) f\b", exp)
            if not plural and g == 'm' and two:      # braccio -> le braccia
                plural = art(two.group(1), 'f', True)
            if 'invariable' in exp or (not plural and not re.search(r'[aeiou]$', w) and 'uncountable' not in tg):
                plural = art(w, g, True)             # il bar -> i bar
        if show.startswith("l'"):
            show += f' ({g})'
    k = (show, pos)
    if k in rows:
        rows[k][0] = list(dict.fromkeys(rows[k][0] + gl))
    else:
        rows[k] = [gl, plural, r, w]

have = {v[3] for v in rows.values()}
# keep words people meet: anything in the top 50,000 forms, plus every verb, and words of which an inflected form is common
common = {l for f, ls in forms.items() for l in ls}
out = []
for (show, pos), (gl, pl, r, w) in rows.items():
    if r >= 60000 and w not in common:
        continue
    if r >= 60000:
        r = 55000
    out.append((w, r, show, '; '.join(gl[:4])[:140], pl, pos))
out.sort(key=lambda x: (x[0], x[1]))
keep = {o[0] for o in out}
fl = []
for f in sorted(forms):
    ls = [l for l in forms[f] if l in keep][:2]
    if ls:
        fl.append(f + '\t' + ','.join(ls))
txt = '\n'.join('\t'.join([o[2], o[3], o[4], str(o[1]), o[5]]) for o in out) + '\n#\n' + '\n'.join(fl)
open(f'{H}/packs/it/dict.txt', 'w', encoding='utf8').write(txt)
print('entries', len(out), 'forms', len(fl), 'KB', len(txt.encode()) // 1024)
