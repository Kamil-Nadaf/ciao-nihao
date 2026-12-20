"""Builds the web app into ../site from the language packs in packs/<code>/.

    python3 build.py                 site/ for Docker and GitHub Pages
    python3 build.py --preview DIR   the same app in a few files, with the audio packed in

Audio clips are made first by gen_audio.py. Words without a clip use the device's own voice.
"""
import base64, glob, json, os, re, shutil, sys, unicodedata
H = os.path.dirname(os.path.abspath(__file__))
SHARED = os.path.join(H, '..', '..', 'shared')
sys.path.insert(0, SHARED)
from listen_text import en_say   # noqa: E402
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


def load_grammar(code):
    """packs/<code>/grammar.txt: the marks are explained at the top of that file."""
    out, sec, g, keys = [], '', None, set()
    for n, line in enumerate(read('packs', code, 'grammar.txt').split('\n'), 1):
        line = line.rstrip()
        if not line or line.startswith('//'):
            continue
        where = f'{code}/grammar.txt line {n}'
        if line.startswith('== '):
            sec = line[3:]
            continue
        if line.startswith('# '):
            key = re.sub(r'[^a-z0-9]+', '-', norm(line[2:])).strip('-')
            assert key not in keys, f'{where}: two lessons have the same title'
            keys.add(key)
            g = {'k': key, 's': sec, 't': line[2:], 'd': '', 'b': [], 'q': []}
            out.append(g)
            continue
        mark, body = line[0], line[2:].strip()
        assert line[1:2] == ':' and g, f'{where}: {line}'
        if mark == 's':
            g['d'] = body
        elif mark in 'pn':
            g['b'].append([mark, body])
        elif mark == 't':
            row = [c.strip() for c in line[2:].split(' | ')] if not line[2:].strip().startswith('|') else [''] + [c.strip() for c in line[2:].strip()[1:].split(' | ')]
            if g['b'] and g['b'][-1][0] == 't':
                assert len(row) == len(g['b'][-1][1][0]), f'{where}: this row has {len(row)} cells, the head has {len(g["b"][-1][1][0])}'
                g['b'][-1][1].append(row)
            else:
                g['b'].append(['t', [row]])
        elif mark == 'e':
            it, en = body.split(' = ', 1)
            g['b'].append(['e', it.strip(), en.strip()])
        elif mark == 'v':
            t, _, v = body.partition(' ')
            g['v'] = [t, [x for x in v.split(',') if x]]
        elif mark == 'q':
            left, en = body.rsplit(' = ', 1)
            sent, wrong = left.rsplit(' / ', 1)
            a, ans, b = sent.split('*')
            wrong = [w.strip() for w in wrong.split(',')]
            assert len(wrong) == 3 and len({w.lower() for w in wrong + [ans]}) == 4, f'{where}: needs three different wrong answers'
            g['q'].append({'p': (a + ans + b).strip(), 'm': [len(a), len(ans)], 'o': wrong, 'e': en})
        else:
            raise SystemExit(f'{where}: unknown mark {mark}')
    return out


def conjugate(info, rows, inf, aux, ger, pp, cells):
    """All tenses of one verb. Must match conjugate() in app.js."""
    f = dict(zip(('pres', 'impf', 'fut', 'cond', 'subj', 'past', 'imp'), cells))
    prog, a = rows[info['progressive']], rows[info['aux'][aux[0]]]
    refl = [x + ' ' for x in info['reflexive']] if f['pres'][0].startswith(info['reflexive'][0] + ' ') else [''] * 6
    part = [pp] * 6 if aux[0] == 'a' else [pp + '/a'] * 3 + [pp[:-1] + 'i/e'] * 3
    f['prog'] = [refl[i] + prog['pres'][i] + ' ' + ger for i in range(6)]
    f['perf'] = [refl[i] + a['pres'][i] + ' ' + part[i] for i in range(6)]
    f['plup'] = [refl[i] + a['impf'][i] + ' ' + part[i] for i in range(6)]
    return f


def load_verbs(code, info):
    names = ('pres', 'impf', 'fut', 'cond', 'subj', 'past', 'imp')
    raw = {l.split('\t')[0]: l.split('\t')[1:] for l in read('packs', code, 'verbs.txt').strip().split('\n')}
    rows = {v: dict(zip(names, [c.split(',') for c in r[3:]])) for v, r in raw.items()}
    out = []
    for line in read('packs', code, 'verbs_core.txt').strip().split('\n'):
        if line.startswith('#'):
            continue
        g, v, e, aux, flags = line.split('|')
        r = raw[v]
        assert r[0] == aux and g in info['groups'], f'{code}/verbs_core.txt: {line}'
        f = conjugate(info, rows, v, aux, r[1], r[2], [c.split(',') for c in r[3:]])
        for k, fl in (('imp', 'ni'), ('prog', 'np')):
            if fl in flags.split():
                del f[k]
        out.append({'v': v, 'e': e, 'g': g, 'a': aux, 'ger': r[1], 'pp': r[2], 'f': f, **({'only': [2, 5]} if '3' in flags.split() else {})})
    return out


def spoken(form):
    """sono andato/a -> sono andato; vai|va' -> vai"""
    return re.sub(r'/\w+', '', form.split('|')[0])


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
    pk.update(topics=topics, vocab=vocab, sentences=sentences, grammar=load_grammar(code))
    pk['dict'] = os.path.exists(os.path.join(H, 'packs', code, 'dict.txt'))
    pk['verbs'] = load_verbs(code, pk['verbInfo']) if 'verbInfo' in pk else []
    info = pk.get('verbInfo', {'tenses': []})
    for g in pk['grammar']:
        if 'v' in g:
            assert g['v'][0] in {t['k'] for t in info['tenses']}, f'{code}/grammar.txt: "{g["t"]}" drills an unknown tense'
            for x in g['v'][1]:
                assert x in info['groups'] or any(x == v['v'] for v in pk['verbs']), f'{code}/grammar.txt: "{g["t"]}" drills an unknown verb {x}'
    return pk


def clips(pk):
    """Every text that gets a recorded clip."""
    t = [v['h'] for v in pk['vocab']] + [s['p'] for s in pk['sentences']] + [pk['test']]
    for g in pk['grammar']:
        t += [say(b[1]) for b in g['b'] if b[0] == 'e'] + [say(q['p']) for q in g['q']]
    return list(dict.fromkeys(t))


AUDIO_TENSES = ('pres', 'perf', 'impf', 'fut')           # the other tenses use the device's voice


def verb_clips(pk):
    had = set(clips(pk))
    return [t for t in dict.fromkeys([v['v'] for v in pk['verbs']] + [spoken(f) for v in pk['verbs'] for k in AUDIO_TENSES for f in v['f'][k]]) if t not in had]


def say(t):                                   # must match sayable() in app.js
    return re.sub(r'\s*\([^)]*\)', '', t).strip()


def look_up(code):
    """verbs_all.txt with the shared start of each verb's forms taken out, which halves the download."""
    out = []
    for l in read('packs', code, 'verbs_all.txt').strip().split('\n'):
        f = l.split('\t')
        pre = os.path.commonprefix([x for c in f[4:] for x in re.split('[,|]', c) if x])
        out.append('\t'.join(f[:4] + [pre] + [','.join('|'.join(y[len(pre):] if y else '-' for y in x.split('|')) for x in c.split(',')) for c in f[4:]]))
    return '\n'.join(out)


def js(o):
    return json.dumps(o, ensure_ascii=False, separators=(',', ':')).replace('</', '<\\/').replace(' ', '\\u2028')


def font(fam, f, w, rng):
    d = base64.b64encode(open(os.path.join(H, 'fonts', f), 'rb').read()).decode()
    return f"@font-face{{font-family:'{fam}';font-weight:{w};font-display:swap;src:url(data:font/woff2;base64,{d}) format('woff2');unicode-range:{rng}}}\n"


LAT = 'U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+0304,U+0308,U+0329,U+2000-206F,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD'
EXT = 'U+0100-02BA,U+02BD-02C5,U+02C7-02CC,U+02CE-02D7,U+02DD-02FF,U+1D00-1DBF,U+1E00-1E9F,U+1EF2-1EFF,U+2020,U+20A0-20AB,U+20AD-20C0,U+2113,U+2C60-2C7F,U+A720-A7FF'


def write_pack(to, p):
    c = p['code']

    def put(name, text):
        open(os.path.join(to, name), 'w', encoding='utf8').write(text)
    put(c + '.js', f"window.PACKS=window.PACKS||{{}};window.PACKS[{js(c)}]={js(p)};\n")
    if p['dict']:
        put(c + '-dict.js', f"window.LDICT=window.LDICT||{{}};window.LDICT[{js(c)}]={js(read('packs', c, 'dict.txt'))};\n")
    if p['verbs']:
        put(c + '-verbs.js', f"window.LVERBS=window.LVERBS||{{}};window.LVERBS[{js(c)}]={js(look_up(c))};\n")


def main():
    codes = sorted(d for d in os.listdir(os.path.join(H, 'packs')) if os.path.isfile(os.path.join(H, 'packs', d, 'pack.json')))
    codes.sort(key=lambda c: c != 'it')       # Italian is the default language
    packs = [load_pack(c) for c in codes]
    for pk in packs:
        have = {os.path.basename(f)[:-4] for f in glob.glob(os.path.join(SITE, 'audio', pk['code'], '*.mp3'))}
        want = {fnv(t): t for t in clips(pk) + verb_clips(pk)}
        pk['audio'] = sorted(have & set(want))
        print(f"{pk['name']}: {len(pk['vocab'])} words, {len(pk['topics'])} topics, {len(pk['sentences'])} sentences, {len(pk['grammar'])} lessons, {sum(len(g['q']) for g in pk['grammar'])} exercises, {len(pk['verbs'])} verbs, {len(pk['audio'])}/{len(want)} clips"
              + (f", {len(have - set(want))} unused clips" if have - set(want) else ''))
    fonts = ''.join(font('IBM Plex Sans', f'ibm-plex-sans-{s}-{w}-normal.woff2', w, r) for w in (400, 600) for s, r in (('latin', LAT), ('latin-ext', EXT)))
    fonts += ''.join(font('IBM Plex Serif', f'ibm-plex-serif-{s}-600-normal.woff2', 600, r) for s, r in (('latin', LAT), ('latin-ext', EXT)))
    lst = [{'code': p['code'], 'name': p['name'], 'flag': p['flag'], 'words': len(p['vocab'])} for p in packs]
    page = read('index.tpl.html').replace('/*FONTS*/', fonts).replace('/*CSS*/', read('style.css')).replace('/*PACKLIST*/', js(lst)).replace('/*APP*/', (open(os.path.join(SHARED, 'listen.js'), encoding='utf8').read() + '\n' + read('app.js')).replace('</script', '<\\/script'))

    if '--preview' in sys.argv:               # a few files with the audio packed in, for places that cannot serve the mp3 folder
        out = sys.argv[sys.argv.index('--preview') + 1]
        os.makedirs(os.path.join(out, 'packs'), exist_ok=True)
        tag = '<meta name="claude:search" content="Language practice app, starting with Italian: flash cards with spaced repetition, quizzes, grammar lessons, verb tables and conjugation drills, an offline dictionary and the learner\'s own word lists. Looks like a warm ruled exercise book.">'
        open(os.path.join(out, 'index.html'), 'w', encoding='utf8').write(page.replace('<!--PWA-->\n', '').replace('</title>', '</title>\n' + tag, 1).replace('<!--INLINE-->', '<script>window.PREVIEW=1;</script>'))
        for p in packs:
            write_pack(os.path.join(out, 'packs'), p)
            words = {fnv(t) for t in clips(p)}
            en = {'en/' + fnv(en_say(v['e'])) for v in p['vocab']}
            en = sorted(k for k in en if os.path.exists(os.path.join(SITE, 'audio', k + '.mp3')))
            for name, keys in (('audio', [a for a in p['audio'] if a in words] + en), ('audio-verbs', [a for a in p['audio'] if a not in words])):
                d = {a: base64.b64encode(open(os.path.join(SITE, 'audio', a + '.mp3') if a.startswith('en/') else os.path.join(SITE, 'audio', p['code'], a + '.mp3'), 'rb').read()).decode() for a in keys}
                open(os.path.join(out, 'packs', f"{p['code']}-{name}.js"), 'w', encoding='utf8').write('window.AUDIODATA=Object.assign(window.AUDIODATA||{},' + js(d) + ');\n')
        return
    pwa = '<link rel="manifest" href="manifest.webmanifest">\n<link rel="icon" href="icon-192.png">\n<link rel="apple-touch-icon" href="icon-192.png">'
    os.makedirs(os.path.join(SITE, 'packs'), exist_ok=True)
    open(os.path.join(SITE, 'index.html'), 'w', encoding='utf8').write(page.replace('<!--PWA-->', pwa).replace('<!--INLINE-->\n', ''))
    for p in packs:
        write_pack(os.path.join(SITE, 'packs'), p)
    open(os.path.join(SITE, 'packs', 'list.json'), 'w', encoding='utf8').write(js(lst) + '\n')   # read by the HSK app's language switch
    shutil.copy(os.path.join(SHARED, 'listen.js'), os.path.join(H, '..', '..', 'HSK_Sprint', 'site', 'listen.js'))   # the Chinese app loads the same player
    for f in glob.glob(os.path.join(H, 'pwa', '*')):
        shutil.copy(f, SITE)


if __name__ == '__main__':
    main()
