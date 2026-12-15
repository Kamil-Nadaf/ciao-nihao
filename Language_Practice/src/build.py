"""Builds the web app into ../site from the language packs in packs/<code>/.

    python3 build.py                 site/ for Docker and GitHub Pages
    python3 build.py --single FILE   one self-contained HTML file with the words, dictionary and audio inside

Audio clips are made first by gen_audio.py. Words without a clip use the device's own voice.
"""
import base64, glob, json, os, re, shutil, sys, unicodedata
H = os.path.dirname(os.path.abspath(__file__))
SITE = os.path.join(H, '..', 'site')


def read(*p):
    return open(os.path.join(H, *p), encoding='utf8').read()


def norm(s):                                  # must match norm() in app.js
    s = re.sub(r"[’‘`´]", "'", unicodedata.normalize('NFC', s).lower())
    s = re.sub(r"'\s+", "'", re.sub(r'[.,;:!?¿¡"()]', ' ', s))
    return re.sub(r'\s+', ' ', s).strip()


def fnv(t):                                   # must match fnv() in app.js; names the audio files
    b, h = t.encode('utf8'), 0x811c9dc5
    for x in b:
        h = ((h ^ x) * 16777619) & 0xffffffff
    return f'{h:08x}-{len(b):x}'


def load_pack(code):
    """Reads and checks one language. Any mistake in the word files stops the build with the line at fault."""
    pk = json.loads(read('packs', code, 'pack.json'))
    arts = sorted(pk.get('articles', []), key=len, reverse=True)

    def bare(h):
        for a in arts:
            p = a if a.endswith("'") else a + ' '
            if h.lower().startswith(p) and len(h) > len(p):
                return h[len(p):]
        return h
    topics, vocab, ids, by_bare, means = [], [], set(), {}, {}
    for n, line in enumerate(read('packs', code, 'vocab.txt').split('\n'), 1):
        if not line.strip():
            continue
        if line.startswith('#'):
            topics.append({'k': f't{len(topics) + 1}', 't': line[1:].strip()})
            continue
        f = line.split('|')
        assert len(f) == 4 and f[0] and f[2], f'{code}/vocab.txt line {n}: expected word|plural|meaning|emoji: {line}'
        m = re.match(r'^(.*) \((m|f)\)$', f[0])
        h, g = (m.group(1), m.group(2)) if m else (f[0], '')
        assert norm(h) not in ids, f'{code}/vocab.txt line {n}: "{h}" is there twice'
        assert f[2] not in means, f'{code}/vocab.txt line {n}: "{f[2]}" is also the meaning of "{means.get(f[2])}"'
        ids.add(norm(h)); means[f[2]] = h
        by_bare.setdefault(norm(bare(h)), norm(h)); by_bare[norm(h)] = norm(h)
        vocab.append({'h': h, 'e': f[2], 'l': topics[-1]['k'], **({'g': g} if g else {}), **({'pl': f[1]} if f[1] else {}), **({'em': f[3]} if f[3] else {})})
    sentences = []
    for n, line in enumerate(read('packs', code, 'sentences.txt').split('\n'), 1):
        if not line.strip() or line.startswith('#'):
            continue
        t, s, e = line.split('|')
        assert 1 <= int(t) <= len(topics), f'{code}/sentences.txt line {n}: no topic {t}'
        plain, marks = '', []
        for i, part in enumerate(s.split('*')):
            if i % 2:
                assert norm(part) in by_bare, f'{code}/sentences.txt line {n}: "{part}" is not in vocab.txt'
                marks.append([len(plain), len(part), by_bare[norm(part)]])
            plain += part
        sentences.append({'p': plain, 'e': e, 'l': f't{t}', 'm': marks})
    pk.update(topics=topics, vocab=vocab, sentences=sentences, grammar=json.loads(read('packs', code, 'grammar.json')))
    pk['dict'] = os.path.exists(os.path.join(H, 'packs', code, 'dict.txt'))
    return pk


def clips(pk):
    """Every text that gets a recorded clip."""
    return list(dict.fromkeys([v['h'] for v in pk['vocab']] + [s['p'] for s in pk['sentences']] + [pk['test']]))


def js(o):
    return json.dumps(o, ensure_ascii=False, separators=(',', ':')).replace('</', '<\\/').replace(' ', '\\u2028')


def font(fam, f, w, rng):
    d = base64.b64encode(open(os.path.join(H, 'fonts', f), 'rb').read()).decode()
    return f"@font-face{{font-family:'{fam}';font-weight:{w};font-display:swap;src:url(data:font/woff2;base64,{d}) format('woff2');unicode-range:{rng}}}\n"


LAT = 'U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+0304,U+0308,U+0329,U+2000-206F,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD'
EXT = 'U+0100-02BA,U+02BD-02C5,U+02C7-02CC,U+02CE-02D7,U+02DD-02FF,U+1D00-1DBF,U+1E00-1E9F,U+1EF2-1EFF,U+2020,U+20A0-20AB,U+20AD-20C0,U+2113,U+2C60-2C7F,U+A720-A7FF'


def main():
    codes = sorted(d for d in os.listdir(os.path.join(H, 'packs')) if os.path.isfile(os.path.join(H, 'packs', d, 'pack.json')))
    codes.sort(key=lambda c: c != 'it')       # Italian is the default language
    packs = [load_pack(c) for c in codes]
    for pk in packs:
        have = {os.path.basename(f)[:-4] for f in glob.glob(os.path.join(SITE, 'audio', pk['code'], '*.mp3'))}
        want = {fnv(t): t for t in clips(pk)}
        pk['audio'] = sorted(have & set(want))
        print(f"{pk['name']}: {len(pk['vocab'])} words, {len(pk['topics'])} topics, {len(pk['sentences'])} sentences, {len(pk['audio'])}/{len(want)} clips"
              + (f", {len(have - set(want))} unused clips" if have - set(want) else ''))
    fonts = ''.join(font('IBM Plex Sans', f'ibm-plex-sans-{s}-{w}-normal.woff2', w, r) for w in (400, 600) for s, r in (('latin', LAT), ('latin-ext', EXT)))
    fonts += ''.join(font('IBM Plex Serif', f'ibm-plex-serif-{s}-600-normal.woff2', 600, r) for s, r in (('latin', LAT), ('latin-ext', EXT)))
    lst = [{'code': p['code'], 'name': p['name'], 'flag': p['flag'], 'words': len(p['vocab'])} for p in packs]
    page = read('index.tpl.html').replace('/*FONTS*/', fonts).replace('/*CSS*/', read('style.css')).replace('/*PACKLIST*/', js(lst)).replace('/*APP*/', read('app.js').replace('</script', '<\\/script'))

    if '--single' in sys.argv:
        out = sys.argv[sys.argv.index('--single') + 1]
        audio = {a: base64.b64encode(open(os.path.join(SITE, 'audio', p['code'], a + '.mp3'), 'rb').read()).decode() for p in packs for a in p['audio']}
        inl = 'window.SINGLE=1;window.PACKS=' + js({p['code']: p for p in packs}) + ';window.LDICT=' + js({p['code']: read('packs', p['code'], 'dict.txt') for p in packs if p['dict']}) + ';window.AUDIODATA=' + js(audio) + ';'
        open(out, 'w', encoding='utf8').write(page.replace('<!--PWA-->\n', '').replace('</title>', '</title>\n<meta name="claude:search" content="Language practice app, starting with Italian: flash cards with spaced repetition, quizzes, listening, typing, a sentence builder, an offline dictionary and the learner\'s own word lists. Looks like a warm ruled exercise book.">', 1).replace('<!--INLINE-->', f'<script>{inl}</script>'))
        print('wrote', out, os.path.getsize(out) // 1024, 'KB')
        return
    pwa = '<link rel="manifest" href="manifest.webmanifest">\n<link rel="icon" href="icon-192.png">\n<link rel="apple-touch-icon" href="icon-192.png">'
    os.makedirs(os.path.join(SITE, 'packs'), exist_ok=True)
    open(os.path.join(SITE, 'index.html'), 'w', encoding='utf8').write(page.replace('<!--PWA-->', pwa).replace('<!--INLINE-->\n', ''))
    for p in packs:
        open(os.path.join(SITE, 'packs', p['code'] + '.js'), 'w', encoding='utf8').write(f"window.PACKS=window.PACKS||{{}};window.PACKS[{js(p['code'])}]={js(p)};\n")
        if p['dict']:
            open(os.path.join(SITE, 'packs', p['code'] + '-dict.js'), 'w', encoding='utf8').write(f"window.LDICT=window.LDICT||{{}};window.LDICT[{js(p['code'])}]={js(read('packs', p['code'], 'dict.txt'))};\n")
    for f in glob.glob(os.path.join(H, 'pwa', '*')):
        shutil.copy(f, SITE)


if __name__ == '__main__':
    main()
