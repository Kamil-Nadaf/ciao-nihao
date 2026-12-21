# Ciao Nihao for Android

A small app (0.2 MB) that opens the live website, https://kamil-nadaf.github.io/ciao-nihao/. Push to `main` as usual and the phone has the new version; the app is not rebuilt or reinstalled.

**Install:** open [Ciao-Nihao.apk](../../../releases/download/android-app/Ciao-Nihao.apk) on the phone and allow "install from this source". Android 7 or newer.

**iPhone / iPad:** open the website in Safari, Share, Add to Home Screen. It updates the same way.

## How updates arrive

- Opening the app loads the newest pages. GitHub Pages can take about 10 minutes to hand out a new version.
- Left open in the background: when you return, it compares dates with the website. On the Today screen it reloads by itself; anywhere else it shows an "Update" button, so a quiz is not lost.
- Without internet it opens the last version it saw. Recordings work offline after they have been played once.

## What the app adds to the website

| | |
|---|---|
| Listen | Keeps playing with the screen locked, with the word and the buttons on the lock screen |
| Reminders | The daily reminder also fires when the app is closed |
| Voices | Your own words are read by the phone's voice, if it has one for that language |
| Files | Download MP3 and backups go to Downloads |
| Back button | Closes a panel, leaves a screen, then goes to Today |

Progress is kept inside the app, separate from the phone's browser. Move it with Settings, Copy backup.

## Changing it

- `android/app/src/main/assets/native.js`: runs inside the pages and links them to Android. The website needs no changes.
- `android/app/src/main/java/`: `MainActivity` (the screen), `PlayerService` (lock-screen player), `ReminderReceiver`.
- `android/app/src/main/res/values/strings.xml`: the website's address. **Change it if the repository is renamed**, then reinstall the app.
- `make_icons.py`: redraws the icons from `HSK_Sprint/site/share.png`.

A push that touches this folder builds the APK and puts it on the Releases page. By hand: `cd android && ./gradlew assembleRelease` (needs the Android SDK). Raise `versionCode` in `app/build.gradle` for each new APK.
