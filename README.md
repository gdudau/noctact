<p align="center">
  <a href="https://gdudau.github.io/noctact/"><img src="docs/images/mix.webp" alt="The NOCTACT console: two decks with coloured waveforms, a five band mixer and the track library" width="100%"></a>
</p>

# NOCTACT

A free DJ console for Linux and Windows: two decks, a full mixer, AutoMix and a library that remembers your cues and beat grids.

**[Hear a mix and try it in the browser](https://gdudau.github.io/noctact/)** · **[Download](https://github.com/gdudau/noctact/releases/latest)** · [Manual, in Romanian](docs/manual.md) · [Roadmap](#roadmap)

NOCTACT is young. It is tested mostly with generated music, so reports from real sets, controllers and collections are very welcome.

## Install

| System | File | Notes |
| --- | --- | --- |
| Fedora | `.rpm` | `sudo dnf install ./NOCTACT-*.rpm` |
| Debian, Ubuntu | `.deb` | `sudo apt install ./NOCTACT-*.deb` |
| Other Linux | `.AppImage` | Make it executable and run it. Install FFmpeg separately. |
| Windows, 64 bit | `.exe` | FFmpeg is included. The installer is not signed, so SmartScreen shows a warning. |

On Linux, FFmpeg comes from your system. It reads tags and covers, measures tempo and key, and writes MP3. Without it you can still mix and record WAV.

## First mix

1. Press **Folder** or **Add tracks**, or drag music onto the library.
2. Press **A** on one track and **B** on another.
3. Start deck A. Press **SYNC** on deck B, then start it.
4. Move the crossfader from A to B.

Or add a few tracks to the **Sidelist** with **+** and press **AutoMix**.

## What it does

### Mix

- Two decks with a five band EQ, filter, gain, volume and level meters, a crossfader and a limiter on the output.
- Automatic gain brings tracks to about −12 LUFS.
- Echo, delay, reverb and flanger on each deck, usable together.
- Listening ahead in headphones, on a second audio output.
- Eight sampler pads with their own start, length, volume and keys.
- Recording of the mix as WAV (16, 24 or 32 bit, up to 96 kHz) or MP3 (CBR, VBR or ABR, up to 320 kbps).

### Stay on the beat

- Tempo, beat grid and first beat of the bar, found automatically and easy to correct by tapping, typing or dragging.
- Continuous SYNC, which follows the other deck through pauses, jumps and tempo changes.
- Key lock, and a tempo range from ±6% to ±50%.
- A way back after STOP or a jump, and a warning before the end of a track.
- Eight hot cues per track, loops from the deck's memory, slip, loop roll, beat jump and quantize.
- Scratching with the mouse or a MIDI jog wheel.
- Waveforms coloured by frequency: red for bass, green for the middle, blue for treble.

### AutoMix

Plays the Sidelist or a whole playlist. It starts transitions on the first beat of a bar, matches tempo, and passes the bass from one track to the other in the middle. Touch the crossfader to take over.

### Library

- Folders, tags, covers, ratings, colour tags, notes, and detection of missing or moved files.
- Playlists and smart playlists with rules for rating, tempo, key, length, plays, text or folder.
- A filter for tracks in a compatible key with either deck.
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

NOCTACT has no account and no tracking. It goes online only for servers and extensions you set up.

## Known limits

- Beat grids have one constant tempo and bars of four beats.
- Headphones need a separate audio device. Channels 3–4 of one sound card cannot be chosen.
- MIDI controllers that need the maker's own messages do not light their LEDs.
- The browser version has no saved library, playlists, servers or recording.
- The track list follows the pattern for screen readers, but has not been tried with a real one.

## Roadmap

**First**
- Checks with real sets, controllers, servers and collections
- The track list with a real screen reader
- The interface on its own address instead of `file://`

**Then**
- An Android version for tablets, starting with an APK
- Larger touch targets
- Two outputs on Android, for speakers and headphones
- More interface languages

**Later**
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
| `npm run site` | Browser version for the project page, in `docs/demo` |

The interface, the audio engine, the music sources and the desktop process are separate modules under `packages/` and `apps/desktop/`. Source files stay under 200 lines and 12 KiB, which `npm run audit:size` checks. Texts in the code are Romanian keys with an English translation in `packages/language/en`.

## License

NOCTACT has its own [license](LICENSE), based on the MIT text. You may use, change, share and sell the code. If you distribute a variant:

- give it its own name and logo;
- show “Based on NOCTACT by dGa” in the interface and in its README;
- do not present it as NOCTACT or as a product of dGa.

Because of these conditions it is not the standard MIT license. Montserrat and Source Code Pro are under the SIL Open Font License, and other components keep their own licenses.
