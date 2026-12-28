# Make a theme for NOCTACT

A theme is a list of colours. You need a text editor and the NOCTACT desktop app, but no programming. [Citește în română](teme.md).

![The Light theme included with NOCTACT](images/mix-light.webp)

## Quick start

1. In NOCTACT, open **Settings → Extensions → Themes** and press **Light theme template** or **Dark theme template**. Choose a folder. NOCTACT creates `noctact-tema` in it, with three files:
   - `manifest.json`: the name of the theme;
   - `theme.json`: every colour, ready to change;
   - `guide.json`: what each colour is for. NOCTACT does not read this file back.
2. In `manifest.json`, change `id`, `name` and `description`.
3. In `theme.json`, change a few colours. Start with `screen`, `panel` and `ink`.
4. Press **Install from a folder**, choose `noctact-tema`, then press **Use this theme**.
5. To see another change, save the file and install the same folder again. It replaces the old version.

To go back, choose Dark or Light in **Settings → General → Appearance**.

## Example: Dance Floor

This theme starts from Light and changes only eight colours. The other 36 come from Light. The files are in [examples/theme-dance-floor](../examples/theme-dance-floor), ready to install.

**1. Name it.** This is `manifest.json`:

```json
{
  "apiVersion": 2,
  "kind": "theme",
  "id": "dga.dance-floor",
  "name": "Dance Floor",
  "version": "1.0.0",
  "description": "A light theme with a yellow floor. An example with only a few colours."
}
```

- `id` has two parts separated by a dot, in lowercase letters, digits and hyphens. Keep it the same when you update the theme.
- `apiVersion` and `kind` stay as they are.

**2. Pick the floor.** `screen` is the largest surface, so it sets the mood. Here it is yellow, `#ffd84d`.

**3. Set the text.** `ink` is the main text and `dim` the secondary text. Both are dark purple, so they stay easy to read on yellow.

**4. Match the surfaces.** `bar`, `side` and `well` are paler yellows, so the panels look like part of the same room.

**5. Match the lines.** `line` and `seam` are darker yellows. The violet ones of Light would look foreign here.

The result is `theme.json`:

```json
{
  "base": "light",
  "colors": {
    "screen": "#ffd84d",
    "ink": "#2b1145",
    "dim": "#5b4372",
    "bar": "#ffe9a3",
    "side": "#fff8df",
    "well": "#fff0bd",
    "line": "#ecca5a",
    "seam": "#e0b93c"
  }
}
```

**6. Read the warnings.** After installation, the theme's card lists the texts that are hard to read, for example “Hard to read: dim on screen, contrast 3.9”. Darken the text or lighten the surface until the warning disappears. You can use a theme that still has warnings.

**7. Try it in use.** Load a track on each deck, then look at the waveforms, a selected row, Settings and the level meters.

## Rules of the format

- `base` is `light` or `dark`. Any colour you leave out comes from that theme. It also decides which logo and shadows are used.
- Colours are written as `#` and six digits, such as `#1f1033`. Names like `red`, short forms like `#fff` and transparency are refused, and the message names the wrong colour.
- Deck A and deck B must be easy to tell apart, including from each other's waveform.
- Vinyl, fader caps, fonts, sizes and layout cannot be changed.

## Share it

Send the folder, for example as a ZIP archive. The other person presses **Install from a ZIP**, or drags the archive onto **Settings → Extensions**, without extracting it. For an update, raise `version`.

**Export the theme**, on its card, writes the files again with every colour filled in. Use it if you lost the folder, or to start a new theme from an existing one. In that case, change `id`.

A theme contains no code and asks for no permissions. Themes work only in the desktop app, not in the browser demo.

## All colours

| Name | Used for | Light | Dark |
| --- | --- | --- | --- |
| `ink` | Main text | `#1f1033` | `#f2f5f8` |
| `soft` | Text in the rows of the list | `#3d2c57` | `#c8d1dc` |
| `dim` | Secondary text and labels | `#5f5078` | `#96a6b7` |
| `on-accent` | Text on filled buttons in the colour of the deck | `#ffffff` | `#071617` |
| `focus` | Outline of the element reached with the keyboard | `#1f1033` | `#ffffff` |
| `deck-a` | Deck A and active buttons | `#00746c` | `#4ce5cf` |
| `deck-b` | Deck B | `#b5400f` | `#ff9566` |
| `screen` | Window background | `#efe8fa` | `#090d12` |
| `panel` | Decks, mixer and Settings | `#fcfaff` | `#191e25` |
| `panel-lift` | The brighter edge of the decks | `#ffffff` | `#242a32` |
| `list` | Track list | `#ffffff` | `#13181e` |
| `side` | Explorer and the panel on the right | `#f8f4fe` | `#10151b` |
| `bar` | Library toolbar and list headings | `#f0e9fb` | `#1d242d` |
| `field` | Input fields and drop-down lists | `#ffffff` | `#232b35` |
| `well` | Sunken areas: effects, keys, empty pads | `#f0e9fb` | `#0e1217` |
| `popup` | Messages over the interface | `#ffffff` | `#2a333e` |
| `hover` | The row under the pointer | `#f3ecff` | `#28303b` |
| `picked` | The selected row | `#e3d6fb` | `#273443` |
| `chosen` | Background of the chosen tab or source | `#d8f3ee` | `#173031` |
| `chosen-line` | Outline of the chosen tab | `#6dbfb5` | `#386460` |
| `line` | Lines between areas | `#dccff0` | `#363d47` |
| `edge` | Outline of buttons and fields | `#b7a4d6` | `#4a535f` |
| `seam` | Slider tracks and the edge of the platters | `#cfc0e6` | `#090b0f` |
| `button-top` | Top of the buttons | `#ffffff` | `#303640` |
| `button-bottom` | Bottom of the buttons | `#f1ebfa` | `#252a32` |
| `knob-light` | Knobs, the lit side | `#ffffff` | `#59626e` |
| `knob-dark` | Knobs, the shaded side | `#c9b9e2` | `#171a1f` |
| `knob-edge` | Outline of the knobs | `#a48fc6` | `#757e88` |
| `meter` | Normal sound level | `#00a37f` | `#51f2b4` |
| `meter-off` | Unlit segments of the level meter | `#dfd3f0` | `#39434e` |
| `wave-back` | Waveform background | `#ffffff` | `#0f1318` |
| `wave-low` | Bass in the waveforms | `#d3224a` | `#ff4848` |
| `wave-mid` | Middle range in the waveforms | `#0a9a4a` | `#46e878` |
| `wave-high` | Treble in the waveforms | `#2b5fe0` | `#4a9cff` |
| `beat` | Beat lines and playback position | `#1f1033` | `#ffffff` |
| `cue` | CUE point and loop | `#b37400` | `#ffd44c` |
| `note` | Notices and shared controls | `#8a5600` | `#ffda8c` |
| `fault` | Errors and recording | `#b3202a` | `#ff8f83` |
| `star` | Lit stars | `#c98200` | `#ffcf4a` |
| `star-off` | Unlit stars | `#cdbfe2` | `#4a5663` |
| `alert` | Background of error messages | `#ffdfe2` | `#542632` |
| `on-alert` | Text of error messages | `#6b0f1f` | `#ffffff` |
| `danger` | Buttons that delete. Their text is white | `#a81f38` | `#7a2c3a` |
| `shadow` | Shadows | `#3b1f6b` | `#000000` |
