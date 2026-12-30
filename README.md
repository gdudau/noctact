<p align="center">
  <a href="https://gdudau.github.io/noctact/"><img src="docs/images/mix.webp" alt="The NOCTACT console: two decks with coloured waveforms, a five band mixer and the track library" width="100%"></a>
</p>

# NOCTACT

A free DJ console for Linux, Windows and Android tablets: two decks, a full mixer, a library that remembers your cues and beat grids, and help with the question every DJ asks: what do I play next?

**[Hear a mix and try it in the browser](https://gdudau.github.io/noctact/)** · **[Download](https://github.com/gdudau/noctact/releases/latest)** · [Manual, in Romanian](docs/manual.md) · [Roadmap](#roadmap)

NOCTACT is young and grows from what DJs report. Tell us how your set went in the [issues](https://github.com/gdudau/noctact/issues).

## Install

| System | File | Notes |
| --- | --- | --- |
| Fedora | `.rpm` | `sudo dnf install ./NOCTACT-*.rpm` |
| Debian, Ubuntu | `.deb` | `sudo apt install ./NOCTACT-*.deb` |
| Other Linux | `.AppImage` | Make it executable and run it. Install FFmpeg separately. |
| Windows, 64 bit | `.exe` | FFmpeg is included. The installer is not signed, so SmartScreen shows a warning. |
| Android 11 or newer | `.apk` | For tablets from about 10 inches. Allow your browser or file manager to install apps. [What it can do](#android-tablets-first-version) |

On Linux, FFmpeg comes from your system. It reads tags and covers, measures tempo, key and energy, checks your files, and writes MP3. Without it you can still mix and record WAV.

## First mix

1. Press **Folder** or **Add tracks**, or drag music onto the library.
2. Press **A** on one track and **B** on another.
3. Start deck A. Press **SYNC** on deck B, then start it.
4. Move the crossfader from A to B.

Or add a few tracks to the **Sidelist** with **+** and press **AutoMix**. Not sure what fits? Open **Up next**, on the right of the library.

## What it does

### Mix

- Two decks with a five band EQ, filter, gain, volume and level meters, a crossfader and a limiter on the output.
- Automatic gain brings tracks to about −12 LUFS.
- Echo, delay, reverb and flanger on each deck, usable together.
- Listening ahead in headphones, on a second audio output.
- Eight sampler pads with their own start, length, volume and keys.
- Recording of the mix as WAV (16, 24 or 32 bit, up to 96 kHz) or MP3 (CBR, VBR or ABR, up to 320 kbps).

### Find the next track

- **Up next** suggests up to ten tracks for the one that is playing, by tempo, key, energy, rating and what you played after it before. Each suggestion shows its reasons.
- Keep the energy steady, raise it or lower it.
- **Transition advice** tells you when to start the waiting track, how long to blend and how much its tempo changes. Press **Do it** and NOCTACT makes that one transition, then gives the decks back.
- It works with your files and with tracks from Jellyfin and Plex whose tempo is known.

The suggestions are computed on your device, with plain rules. No AI service is involved.

<img src="docs/images/next.webp" alt="The Up next panel: eight tracks that fit after the one on deck A, each with its tempo change, key, energy and rating" width="380">

### Stay on the beat

- Tempo, beat grid and first beat of the bar, found automatically and easy to correct by tapping, typing or dragging.
- Continuous SYNC, which follows the other deck through pauses, jumps and tempo changes.
- Key lock, and a tempo range from ±6% to ±50%.
- A way back after STOP or a jump, and a warning before the end of a track.
- Intros, breaks and outros marked under the waveform, with suggested hot cues that you accept or ignore.
- Eight hot cues per track, loops from the deck's memory, slip, loop roll, beat jump and quantize.
- Scratching with the mouse or a MIDI jog wheel.
- Waveforms coloured by frequency: red for bass, green for the middle, blue for treble.

### AutoMix

Plays the Sidelist or a whole playlist. It starts transitions on the first beat of a bar, matches tempo, and passes the bass from one track to the other in the middle. Touch the crossfader to take over.

Turn on **Choose the tracks by itself** and it goes on when the Sidelist is empty, from all your music or from one playlist, with steady, rising or waving energy. It does not repeat tracks of the same set, and the history shows why each one was chosen.

### Library

- Folders, tags, covers, ratings, colour tags, notes, and detection of missing or moved files.
- Playlists and smart playlists with rules for rating, tempo, key, energy, length, plays, text or folder.
- An energy value from 1 to 10 for each track, which you can correct.
- A filter for tracks in a compatible key with either deck, also across the whole catalog of a server once it is analyzed.
- **Checkup**, on the computer: finds duplicates by their sound, distorted or unreadable files, long silences and FLAC files that were probably made from an MP3. It only reports.
- History of every set, with a mark on tracks already played tonight.
- A daily backup of the library, notes, key profiles and MIDI mappings.
- Your audio files are never modified.

![The library view: a track list with ratings, tempo, key and colour tags, under two compact decks](docs/images/library.webp)

### Bring your collection

| Program | Import | Export |
| --- | --- | --- |
| Rekordbox (XML) | Playlists, hot cues, grids, ratings, keys, colours | Playlists, hot cues, corrected grids, ratings, keys, one colour |
| Traktor (NML) | Playlists, hot cues, grids, ratings, keys, colours | |
| Serato (`_Serato_`) | Crates, hot cues, grids, keys, colours | |
| M3U | Playlists | Playlists |

Import fills in only what is missing. Grids with changing tempo are detected again by NOCTACT.

### Make it yours

Light and dark themes are included and switch while the music plays. A theme of your own is a short list of colours: [see how to make one](docs/themes.md).

![The same console in the Light theme](docs/images/mix-light.webp)

### Connect

- Jellyfin and Plex, with several servers at once. Tracks from servers and local files can share a playlist.
- MIDI controllers: press **Learn** and move a control. LEDs follow the console on controllers that use standard messages.
- Keyboard profiles, also per playlist.
- Extensions in a separate process, with permissions you approve. Install extensions, themes and languages straight from a ZIP, or start your own from a template. See the [SDK](packages/extension-sdk/README.md).
- English and Romanian interface. More languages install as [packs](docs/limbi.md).

NOCTACT has no account and no tracking. It goes online only for servers and extensions you set up, and for missing covers if you turn that on.

## Android tablets, first version

The same console as an APK, for tablets from about 10 inches with Android 11 or newer. It has the two decks, the mixer, effects, SYNC, AutoMix, Up next, transition advice, the library with playlists, Jellyfin and Plex, USB MIDI controllers, M3U import and export, and WAV or MP3 recording. BPM, key and energy are found in the background after you add your music. The music keeps playing with the screen off.

Not there yet: a separate headphone output, extensions, installable themes and languages, Checkup, the analysis of a whole server catalog, and exchange with Rekordbox, Traktor and Serato. Keep Android System WebView up to date: before version 152, MP3 tracks can sound up to 26 ms off the beat.

## Known limits

- Beat grids have one constant tempo and bars of four beats.
- Transition advice needs the first beat of the bar on both tracks. When NOCTACT is not sure, it stays silent, and you can set it from **Grid**.
- Energy is an estimate and can be too high for slow or acoustic music.
- Checkup looks at local files only, and finds duplicates only when their titles are similar.
- Headphones need a separate audio device. Channels 3–4 of one sound card cannot be chosen.
- MIDI controllers that need the maker's own messages do not light their LEDs.
- The browser version has no saved library, playlists, servers or recording.

## Roadmap

**Next**
- Two outputs on Android, for speakers and headphones
- More interface languages

**Later**
- Sync between a computer and a tablet on the same network
- An Android version for phones, with its own layout
- Beat grids for tracks that change tempo
- Signed installers

There are no dates. Problems reported from real use move up the list.

## Build from source

You need Node 22.13 or newer, npm, and FFmpeg.

```
git clone https://github.com/gdudau/noctact
cd noctact
npm ci
npm start
```

| Command | Result |
| --- | --- |
| `npm run dev` | Interface in the browser, with live reload |
| `npm test` | Tests |
| `npm run build` | Size audit, tests, TypeScript and bundle |
| `npm run pack:linux` | `.rpm`, `.deb` and AppImage in `release/` |
| `npm run pack:windows` | Windows installer in `release/` |
| `npm run pack:android` | Android APK in `release/`. Needs the Android SDK and a JDK |
| `npm run site` | Browser version for the project page, in `docs/demo` |

The interface, the audio engine, the music sources and the desktop process are separate modules under `packages/` and `apps/desktop/`. Source files stay under 200 lines and 12 KiB, which `npm run audit:size` checks. Texts in the code are Romanian keys with an English translation in `packages/language/en`.

## License

NOCTACT is released under the [MIT License](LICENSE). You may use, change, share and sell it, as long as the copyright and license notice stays with the copies.

Montserrat and Source Code Pro are under the SIL Open Font License. FFmpeg, included in the Windows installer, is under the LGPL. So is LAME, which writes the MP3 recordings on Android. Other components keep their own licenses.
