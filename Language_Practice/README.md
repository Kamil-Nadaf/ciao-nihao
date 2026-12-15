# Language Practice Sheet

The HSK Practice Sheet idea for other languages. Italian is built in: 444 basic words in 20 topics, 94 sentences, recorded audio for all of them, grammar basics and an offline dictionary of about 22,700 entries. You can add your own words to it, or start any other language from an empty list.

Developed by Kamil Nadaf. MIT licence (see the repo `LICENSE`).

## Run it with Docker

```
cd Language_Practice
docker compose up -d --build
```

Open `http://<server or Tailscale name>:8089`. The HSK app keeps port 8088, so both can run side by side. Stop it with `docker compose down`.

## Run it on GitHub Pages

`.github/workflows/pages.yml` publishes both apps on every push to `main`: HSK stays at `/HSK_Chinese/`, this one is at `/HSK_Chinese/languages/`.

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

## Change the built-in words (in the code)

Edit the files in `src/packs/it/`, then:

```
cd src
pip install gTTS
python3 gen_audio.py it     # only makes the clips that are missing
python3 build.py            # writes ../site
```

- `vocab.txt`: `# Topic`, then `word|plural|meaning|emoji`. Give nouns their article. Add `(m)` or `(f)` after a noun with l'.
- `sentences.txt`: `topic number|sentence with *words to blank*|English`
- `grammar.json`, `pack.json`: grammar notes, language name, voice and articles
- `dict.txt`: made by `build_dict_it.py`

`build.py` stops and names the line if a word is there twice, two words share a meaning, or a sentence marks a word that is not in the list.

## Add another built-in language

Copy `src/packs/it` to, say, `src/packs/es`, replace the contents, delete `dict.txt` if you have no dictionary for it, then run the two commands above with `es`. The app lists every folder it finds.

## Credits

- Dictionary: Wiktionary through [kaikki.org](https://kaikki.org/dictionary/Italian/), CC BY-SA 4.0. Word frequency: [hermitdave/FrequencyWords](https://github.com/hermitdave/FrequencyWords), CC BY-SA 4.0. `src/packs/it/dict.txt` and `site/packs/it-dict.js` stay under CC BY-SA 4.0.
- Fonts: IBM Plex Sans and IBM Plex Serif (SIL Open Font License 1.1)
- Audio: gTTS
