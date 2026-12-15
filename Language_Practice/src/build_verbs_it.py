"""Builds the Italian verb tables from Wiktionary (kaikki.org, CC BY-SA 4.0).

    python3 build_verbs_it.py <kaikki Italian .jsonl>

Reads   packs/it/verbs_core.txt   group|verb|meaning: the verbs to learn and drill
Writes  packs/it/verbs.txt        the core verbs, in that order
        packs/it/verbs_all.txt    every other common verb, for look-up only
One verb a line, tab separated:
  infinitive | auxiliaries (a = avere, e = essere) | gerund | past participle | then one cell per simple tense, forms split by commas
Simple tenses: present, imperfect, future, conditional, present subjunctive, past historic (io tu lui noi voi loro), imperative (tu Lei noi voi).
Compound tenses are put together in the app from the auxiliary and the participle.
"""
import json, os, sys, unicodedata
H = os.path.dirname(os.path.abspath(__file__))
P = os.path.join(H, 'packs', 'it')
PERS = [('first-person', 'singular'), ('second-person', 'singular'), ('third-person', 'singular'), ('first-person', 'plural'), ('second-person', 'plural'), ('third-person', 'plural')]
TENSES = [{'indicative', 'present'}, {'indicative', 'imperfect'}, {'indicative', 'future'}, {'conditional'}, {'subjunctive', 'present'}, {'indicative', 'historic', 'past'}]
SKIP = {'archaic', 'obsolete', 'dated', 'rare', 'uncommon', 'poetic', 'literary', 'dialectal', 'negative', 'alternative', 'misspelling', 'regional', 'nonstandard', 'proscribed'}
SHORT = {'è', 'dà', 'può'}                    # one-syllable forms that really are written with an accent


def spell(s):
    """Wiktionary marks the stressed vowel everywhere (vàdo). Normal spelling keeps it only at the end of a longer word."""
    out = []
    for word in s.split(' '):
        w = unicodedata.normalize('NFC', word)
        base = ''.join(c for c in unicodedata.normalize('NFD', w) if not unicodedata.combining(c))
        if w in SHORT or w == base:
            out.append(w)
            continue
        vowels = sum(1 for i, c in enumerate(base) if c in 'aeiou' and not (c in 'iu' and i + 1 < len(base) and base[i + 1] in 'aeiou'))
        out.append(base[:-1] + w[-1] if vowels > 1 and w[-1] not in "'" else base)
    return ' '.join(out)


def table(d):
    fs = [(f['form'], set(f.get('tags', []))) for f in d.get('forms', []) if f.get('source') == 'conjugation' and not set(f.get('tags', [])) & SKIP]
    if not any('gerund' in t for _, t in fs):
        return None

    def first(need, ban=()):
        for f, t in fs:
            if need <= t and not t & set(ban) and f not in ('-', '—'):
                return spell(f)
        return ''
    def both(need, ban=()):
        """The usual form, plus a second one only where both are in everyday use: vendetti|vendei, vai|va'."""
        o = list(dict.fromkeys(spell(f) for f, t in fs if need <= t and not t & set(ban) and f not in ('-', '—')))
        for x in o[1:]:
            if 'historic' in need and any({o[0], x} == {o[0][:-len(a)] + a, o[0][:-len(a)] + b} for a, b in (('etti', 'ei'), ('ette', 'é'), ('ettero', 'erono')) if o[0].endswith(a)) \
                    or 'imperative' in need and x in ("va'", "fa'", "da'", "sta'"):
                return o[0] + '|' + x
        return o[0] if o else ''
    cells = [[(both if 'historic' in t else first)(t | set(p), {'imperative'}) for p in PERS] for t in TENSES]
    imp = [both({'imperative', 'second-person', 'singular'}, {'formal'}), first({'imperative', 'formal', 'singular'}), first({'imperative', 'first-person', 'plural'}), first({'imperative', 'second-person', 'plural'}, {'formal'})]
    aux = ''.join(k for k, n in (('a', 'avere'), ('e', 'essere')) if any('auxiliary' in t and spell(f) == n for f, t in fs))
    ger, pp = first({'gerund'}), first({'participle', 'past'})
    if d['word'].endswith('si') and pp.endswith('si'):      # svegliandosi, svegliatosi: the pronoun is put back in front by the app
        ger, pp = ger[:-2], pp[:-2]
    if not (all(all(c) for c in cells) and ger and pp and aux):
        return None
    return '\t'.join([aux, ger, pp] + [','.join(c) for c in cells] + [','.join(imp)])


core = [l.rstrip('\n').split('|') for l in open(f'{P}/verbs_core.txt', encoding='utf8') if l.strip() and not l.startswith('#')]
want = {c[1] for c in core}
common = {l.split('\t')[0] for l in open(f'{P}/dict.txt', encoding='utf8').read().split('\n#\n')[0].split('\n') if l.endswith('\tverb')}
got = {}
for line in open(sys.argv[1], encoding='utf8'):
    if '"pos": "verb"' not in line or 'conjugation' not in line:
        continue
    d = json.loads(line)
    w = d['word']
    if d['pos'] != 'verb' or w in got or w not in want and w not in common:
        continue
    t = table(d)
    if t:
        got[w] = t
miss = [w for w in want if w not in got]
print('core', len(want), 'missing', miss, 'all', len(got))
open(f'{P}/verbs.txt', 'w', encoding='utf8').write('\n'.join(c[1] + '\t' + c[3] + '\t' + got[c[1]].split('\t', 1)[1] for c in core if c[1] in got) + '\n')
rest = '\n'.join(f'{w}\t{got[w]}' for w in sorted(got) if w not in want) + '\n'
open(f'{P}/verbs_all.txt', 'w', encoding='utf8').write(rest)
print('look-up KB', len(rest.encode()) // 1024)
