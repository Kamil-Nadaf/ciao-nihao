# HSK Practice Sheet

Active-recall practice for HSK 1: flashcards, quizzes, typing, stroke-order writing, sentence building, mock exam and a dictionary. Built around the class lectures; add new words as the course goes on.

**Use it now in the browser:** https://kamil-nadaf.github.io/ciao-nihao/

## Install

Download the file for your device from the [**Releases**](../../releases/latest) page (Assets).

| Device | File | Steps |
|---|---|---|
| Android | [`Ciao-Nihao.apk`](../../releases/download/android-app/Ciao-Nihao.apk) | Open it, allow "install from this source", tap Install. Chinese and Italian; it updates itself from the website ([details](Mobile_App/README.md)). |
| Android, HSK only, fully offline | `.apk` | The older app, on the Releases page. |
| Mac | `.dmg` (`arm64` = M1 to M4, `x64` = Intel) | Drag the app to Applications. First time: right-click, Open. |
| Windows | `.exe` | Run it. If SmartScreen warns: More info, Run anyway. |
| Linux | `.AppImage` or `.deb` | `chmod +x file.AppImage && ./file.AppImage`, or `sudo apt install ./file.deb`. |
| iPhone / iPad | none | Open the link above in Safari, Share, Add to Home Screen. |

Progress is saved on each device. Settings, Copy backup moves it between devices.

## Listen while you travel

Both apps have **Listen** on the Today screen: each word, then its meaning in English, as one track that keeps playing with the screen locked. The player is `shared/listen.js`. After changing word lists, run `python3 shared/gen_en_audio.py` for the English clips.

## Other languages

[`Language_Practice/`](Language_Practice/README.md) is the same idea for other languages, starting with Italian: 444 basic words with audio, cards, quizzes, grammar lessons, verb tables for every tense, a dictionary and your own words. Open the same link and choose it under Settings, Language to learn.

Both on your own server with one link: `docker compose up -d --build` in this folder, then `http://server:8088` (stop the separate HSK container first, it uses the same port).

## More

Developer notes (building, Docker, Pages): [`HSK_Sprint/README.md`](HSK_Sprint/README.md). The `HSK_*.html` / `.pdf` files are printable study sheets and homework.

Developed by Kamil Nadaf. MIT licence. Dictionary: CC-CEDICT (CC BY-SA 4.0).
