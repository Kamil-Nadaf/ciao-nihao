# Language Practice Sheet

The HSK Practice Sheet idea for other languages. Italian is built in: 444 basic words in 20 topics, 94 sentences, recorded audio for all of them, 42 grammar lessons with exercises, 54 key verbs in 10 tenses, and an offline dictionary of about 22,700 entries. You can add your own words to it, or start any other language from an empty list.

Developed by Kamil Nadaf. MIT licence (see the repo `LICENSE`).

## Run it with Docker

```
cd Language_Practice
docker compose up -d --build
```

Open `http://<server or Tailscale name>:8089`. The HSK app keeps port 8088, so both can run side by side. Stop it with `docker compose down`.

## Run it on GitHub Pages

`.github/workflows/pages.yml` publishes both apps on every push to `main`: HSK stays at `/ciao-nihao/`, this one is at `/ciao-nihao/languages/`.

## Where things are saved

Words and progress are saved in the browser, separately for each address. Settings has a backup you can download and restore on another device. Installing as an app and working offline need `https` (GitHub Pages, or `tailscale serve`) or `localhost`; over plain `http` the app works but only while the server is reachable.

## Add your own words (in the app)

**My words**: start typing in Italian or English and pick a match, or write your own meaning. **Add many at once** takes pasted lines or a `.docx`, `.txt`, `.md` or `.csv` file:

```
# Lesson 1
la formica | ant
volentieri | gladly
la zanzara
```

A heading starts a new list. A line with no meaning is filled in from the dictionary.

Built-in words and sentences have recorded audio. Words you add use the device's own voice.

## Listen

**Listen** (on Today and on each topic) reads each word, then its meaning in English, as one track. It keeps playing with the screen locked, and earphone buttons skip words. Choose today's words, a topic, the words you have learned, weak words or everything; word or meaning first; pause length; speed. **Download MP3** saves the track for offline listening. The English clips are in `site/audio/en/`, made by `shared/gen_en_audio.py`. Words you add yourself have no recording, so they are left out.

## Grammar

The **Grammar** tab has the lessons, verb tables and verb drills. Tables exist for the 54 key verbs and about 3,400 others; search by infinitive, by any form (capiscono) or in English. Drills let you pick the tenses and verb groups, then choose the form, type it or name the tense. Forms you get wrong come back more often.

## Change the built-in words and grammar (in the code)

Edit the files in `src/packs/it/`, then:

```
cd src
pip install gTTS
python3 gen_audio.py it     # only makes the clips that are missing
python3 build.py            # writes ../site
```

- `vocab.txt`: `# Topic`, then `word|plural|meaning|emoji`. Give nouns their article. Add `(m)` or `(f)` after a noun with l'.
- `sentences.txt`: `topic number|sentence with *words to blank*|English`
- `grammar.txt`: the lessons and their exercises. The marks are explained at the top of the file.
- `verbs_core.txt`: the verbs to learn and drill. `verbs.txt` and `verbs_all.txt` are made from it by `build_verbs_it.py`.
- `pack.json`: language name, voice, articles, and the tenses with their descriptions
- `dict.txt`: made by `build_dict_it.py`

Recorded audio covers words, sentences, lessons, and four tenses (presente, passato prossimo, imperfetto, futuro). The other tenses use the device's own voice; change `AUDIO_TENSES` in `build.py` to record more.

`build.py` stops and names the line if a word is there twice, two words share a meaning, a sentence marks a word that is not in the list, or an exercise does not have three different wrong answers.

## Add another built-in language

Copy `src/packs/it` to, say, `src/packs/es`, replace the contents, delete `dict.txt` if you have no dictionary for it and the `verbInfo` part of `pack.json` if you have no verb tables, then run the two commands above with `es`. The app lists every folder it finds.

## Credits

- Dictionary and verb tables: Wiktionary through [kaikki.org](https://kaikki.org/dictionary/Italian/), CC BY-SA 4.0. Word frequency: [hermitdave/FrequencyWords](https://github.com/hermitdave/FrequencyWords), CC BY-SA 4.0. The dictionary and verb files in `src/packs/it/` and `site/packs/` stay under CC BY-SA 4.0.
- Fonts: IBM Plex Sans and IBM Plex Serif (SIL Open Font License 1.1)
- Audio: gTTS
