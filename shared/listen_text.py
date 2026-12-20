"""How a meaning is read aloud in Listen mode. Must match enSay() in shared/listen.js."""
import re


def en_say(e):
    s = re.sub(r'\s*\(([^)]*)\)', r', \1', e)
    s = re.sub(r'\s*[/;]\s*', ', ', s)
    s = re.sub(r'(,\s*)+', ', ', s)
    return re.sub(r'\s+', ' ', s).strip(' ,')


def fnv(t):
    b, h = t.encode('utf8'), 0x811c9dc5
    for x in b:
        h = ((h ^ x) * 16777619) & 0xffffffff
    return f'{h:08x}-{len(b):x}'
