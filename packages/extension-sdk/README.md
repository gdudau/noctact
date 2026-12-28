# NOCTACT SDK

Versiunea 2 adaugă evenimente, date despre piese și mixer, setări și rezultate cu butoane. Extensiile cu apiVersion 1 rulează neschimbat.

O extensie locală conține manifest.json și index.js. Exemplul instalabil se află în
examples/beat-clock. Pentru o extensie proprie, apasă Model de extensie în
Setări → Extensii: NOCTACT creează un director cu un exemplu care funcționează și cu tipurile pentru editor.
Pentru a o da altcuiva, arhivează directorul ca ZIP. Se instalează direct din arhivă.

## Contractul manifestului

| Câmp | Conținut |
| --- | --- |
| apiVersion | 2 pentru extensii noi, 1 pentru cele vechi |
| id | Două segmente separate prin punct, cu litere mici, cifre și cratime. Fiecare începe cu literă. |
| version | Trei numere separate prin punct |
| name, description | Maximum 80 și respectiv 250 de caractere |
| main | index.js |
| kind | Categoria: tool, adică instrument. Poate lipsi. source înseamnă conexiune și are propriul ghid, conexiuni.md. language înseamnă pachet de limbă, doar cu texte, descris în docs/limbi.md. theme înseamnă temă, doar cu culori, descrisă în docs/teme.md. |
| permissions | Lista permisiunilor. Poate fi goală. |
| commands | Cel mult opt comenzi cu id unic și title pentru interfață. Poate fi goală doar dacă există events. |
| events | Doar în versiunea 2. Evenimentele urmărite. Fiecare cere permisiunea lui. |
| background | Doar în versiunea 2. Cu true, extensia rămâne pornită și răspunde imediat, chiar fără events. Ocupă unul dintre cele trei locuri din fundal. |
| settings | Doar în versiunea 2. Cel mult opt setări, descrise mai jos. |
| translations | Opțional, în ambele versiuni. Traducerile textelor, descrise la Limbi. |

Manifestul poate avea cel mult 64 KiB și codul cel mult 64 KiB.
La instalare se salvează o copie a celor două fișiere. Pentru actualizare, dezinstalează
copia și instalează din nou directorul. Sursele rămân pe disc.

## SDK 2

```js
function activate(sdk) {
  sdk.on('deck.play',({deck,track},context)=>sdk.show(deck+' · '+track?.title))
  sdk.register('count',({tracks})=>tracks.length+' piese')
}
```

- `sdk.on(eveniment, handler)` primește datele evenimentului și starea curentă, `context`.
- `sdk.register(comandă, handler)` primește `context`, plus biblioteca, și întoarce un rezultat.
- `sdk.show(rezultat)` afișează un rezultat permanent în fila Extensii, inclusiv din evenimente. Textul gol îl ascunde.

| Permisiune | Ce apare în context | Evenimente |
| --- | --- | --- |
| decks:read | decks[0] și decks[1] cu bpm efectiv și rate | deck.tempo |
| decks:track | în decks: playing, position, duration și track (title, artist, album, key) | deck.load, deck.play, deck.pause |
| mixer:read | mixer cu crossfader (−1 … 1), volumes și master (0 … 100) | mixer.change |
| library:stats | library cu totaluri, doar în comenzi | |
| tracks:offer | nimic în plus. Permite câmpul track în rezultate. | |
| file:save | nimic în plus. Permite butoane save în rezultate. | |
| mixer:control | nimic în plus. Permite câmpul mixer în răspunsul unei comenzi. | |
| library:read | tracks cu id, title, artist, album, bpm, key și duration, doar în comenzi | |

Evenimentele deck.* au și câmpul deck, „A” sau „B”. Schimbările se adună timp de 250 ms, deci o pauză
scurtă din scratch nu produce evenimente. La înlocuirea unei piese în redare ordinea este deck.pause,
deck.load, deck.play.

O extensie cu events pornește odată cu aplicația și își păstrează starea până la dezactivare sau închidere.
Fără events și background, fiecare comandă pornește un proces nou. Nu există cronometre, disc sau rețea.
Un handler are o secundă. După trei erori la rând sau trei secunde fără răspuns, gazda oprește extensia,
iar panoul oferă Repornește. La încărcare mare, evenimentele în plus se pierd.
Exemple: extensions/set-log pentru evenimente și extensions/match pentru bibliotecă.

### Setări

```json
"settings": [
  {"id":"reach","type":"number","title":"Interval (±%)","min":1,"max":12,"step":1,"value":6},
  {"id":"mode","type":"choice","title":"Mod","options":[{"value":"a","title":"Scurt"},{"value":"b","title":"Lung"}],"value":"a"},
  {"id":"all","type":"toggle","title":"Arată tot","value":true},
  {"id":"label","type":"text","title":"Etichetă","value":""}
]
```

value este valoarea implicită. Textul are maximum 200 de caractere, iar o alegere are între 2 și 10 opțiuni.
Aplicația desenează formularul în Setări → Extensii, verifică valorile și le păstrează până la dezinstalare.
Handlerele le primesc în `context.settings`. O extensie cu events primește și evenimentul `settings.change`,
fără să îl declare. Contextul lui conține doar setările.

### Rezultate

O comandă și sdk.show acceptă un text de maximum 4096 de caractere sau un obiect:

```js
return {
  text:'Două propuneri',
  items:[{text:'Artist – Titlu',detail:'124.0 BPM',track:tracks[0].id}],
  actions:[{title:'Caută din nou',command:'find'},{title:'Salvează',save:{name:'Lista.txt',text:'…'}}]
}
```

- items are cel mult 50 de rânduri, cu text și detail de maximum 200 de caractere.
- track este un id din tracks. Aplicația arată lângă rând butoanele A, B și Sidelist. Un deck în redare rămâne protejat.
- actions are cel mult șase butoane. command rulează o comandă din manifest. save deschide dialogul de salvare.
- Fișierele au maximum 65536 de caractere și extensia txt, csv sau m3u8. Extensia nu află unde au fost salvate.
- mixer mută crossfaderul: `{crossfader:1,ms:8000}`, unde −1 este A, 1 este B, iar ms are maximum 120000.
  `{stop:true}` oprește mișcarea pe loc. Merge doar în răspunsul unei comenzi, nu în sdk.show, deci pornește mereu de la utilizator.
  Mișcarea o face aplicația, pe ceasul audio, din poziția curentă. Orice atingere a crossfaderului sau dezactivarea extensiei o oprește.
- Un rezultat gol nu afișează nimic și lasă la vedere conținutul din sdk.show.
- Un rezultat invalid oprește comanda, iar în sdk.show oprește extensia. Mesajul spune ce lipsește.

### Taste și MIDI

Comenzile extensiilor active apar în Setări → Controlere, în grupul Extensii, pentru tastatură și MIDI.
Legătura folosește id-ul extensiei și al comenzii, deci păstrează-le la actualizare.
Exemplu: extensions/auto-crossfader.

## Limbi

Extensia își scrie textele într-o limbă și le poate traduce în manifest. Cheia este textul original:

```json
"translations": {
  "en": {"Potriviri": "Matches", "Încarcă o piesă pe deck-ul {deck}.": "Load a track on deck {deck}."}
}
```

- Numele, descrierea, titlurile comenzilor și ale setărilor se traduc singure.
- În cod, `sdk.tr(text, valori)` întoarce traducerea și pune valorile între acolade: `sdk.tr('Încarcă o piesă pe deck-ul {deck}.',{deck:'A'})`.
- Un text fără traducere apare neschimbat.
- La schimbarea limbii, extensia pornită primește `language.change`. Folosește-l dacă ai o listă afișată cu `sdk.show`.
- Un pachet de limbă instalat poate traduce și extensiile incluse. Traducerea din manifest are prioritate.
- Limita este de 40 de limbi, 200 de texte pe limbă și 500 de caractere pe text.

`sdk.tr` există din 0.18.0, în ambele versiuni de SDK și în conexiuni.

## Comenzi în SDK 1

Definește funcția activate(sdk) în index.js. Apelează sdk.register pentru fiecare comandă.
Handlerul întoarce sincron un text de maximum 4096 de caractere.
Rezultatul apare ca text simplu în fila Extensii.
Tipurile pentru editor sunt în index.d.ts. Pentru TypeScript, compilează înainte de instalare
într-un singur script JavaScript, fără importuri la rulare.

| Permisiune | Date citite la apel |
| --- | --- |
| decks:read | sdk.decks conține A și B, fiecare cu bpm efectiv sau null și rate, multiplicatorul de viteză |
| library:stats | sdk.library conține tracks, playlists, cues, timed și seconds. Ultimele două reprezintă numărul de durate cunoscute și suma lor în secunde. |

Fără permisiune, proprietatea respectivă lipsește. SDK-ul nu furnizează audio, căi,
titluri, acces la SQLite, interfață de rețea sau comenzi de scriere.

## Execuție și limite

În SDK 1, fiecare comandă pornește un proces nou. Starea JavaScript nu persistă între comenzi.
Gazda limitează execuția scriptului la o secundă și timpul procesului la trei secunde.
Limita V8 de 64 MiB se aplică zonei old space, nu întregii memorii a procesului.
Sunt acceptate cel mult trei comenzi simultan, una per extensie, și cel mult trei extensii în fundal.

Activează exclusiv cod de încredere. Contextul JavaScript restricționat și permisiunile Node
reduc accesul accidental. Permisiunile Node blochează discul, dar nu și rețeaua procesului. Nu constituie o garanție de izolare pentru cod ostil.
