# Cum creezi o temă pentru NOCTACT

O temă este o listă de culori. Ai nevoie de un editor de text și de aplicația desktop, nu de cunoștințe de programare. [Read in English](themes.md).

![Tema Luminoasă, inclusă în NOCTACT](images/mix-light.webp)

## Pași

1. În NOCTACT, deschide **Setări → Extensii → Teme** și apasă **Model de temă luminoasă** sau **Model de temă întunecată**. Alege un director. NOCTACT creează în el `noctact-tema`, cu trei fișiere:
   - `manifest.json`: numele temei;
   - `theme.json`: toate culorile, gata de modificat;
   - `guide.json`: la ce folosește fiecare culoare. NOCTACT nu citește acest fișier.
2. În `manifest.json`, schimbă `id`, `name` și `description`.
3. În `theme.json`, schimbă câteva culori. Începe cu `screen`, `panel` și `ink`.
4. Apasă **Instalează din director**, alege `noctact-tema`, apoi apasă **Folosește tema**.
5. Ca să vezi altă modificare, salvează fișierul și instalează din nou același director. Versiunea veche este înlocuită.

Ca să revii, alege Întunecată sau Luminoasă din **Setări → Generale → Aspect**.

## Exemplu: Dance Floor

Tema pornește de la Luminoasă și schimbă doar opt culori. Celelalte 36 vin din Luminoasă. Fișierele sunt în [examples/theme-dance-floor](../examples/theme-dance-floor), gata de instalat.

**1. Dă-i un nume.** Acesta este `manifest.json`:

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

- `id` are două părți separate prin punct, cu litere mici, cifre și cratime. Păstrează-l când actualizezi tema.
- `apiVersion` și `kind` rămân așa.

**2. Alege fundalul.** `screen` este cea mai mare suprafață, deci dă tonul. Aici este galben, `#ffd84d`.

**3. Alege textul.** `ink` este textul principal, iar `dim` cel secundar. Ambele sunt mov închis, ca să se citească ușor pe galben.

**4. Potrivește suprafețele.** `bar`, `side` și `well` sunt galbenuri mai deschise, ca panourile să pară din același loc.

**5. Potrivește liniile.** `line` și `seam` sunt galbenuri mai închise. Cele violete din Luminoasă nu s-ar potrivi aici.

Rezultatul este `theme.json`:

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

**6. Citește avertizările.** După instalare, cardul temei arată textele greu de citit, de exemplu „Greu de citit: dim pe screen, contrast 3.9”. Închide textul sau deschide fundalul până dispare avertizarea. Poți folosi și o temă care mai are avertizări.

**7. Încearc-o la lucru.** Pune câte o piesă pe fiecare deck, apoi uită-te la formele de undă, la un rând selectat, la Setări și la nivelurile de sunet.

## Regulile formatului

- `base` este `light` sau `dark`. Culorile pe care nu le scrii vin din tema respectivă. Tot ea decide logoul și umbrele.
- Culorile se scriu cu `#` și șase cifre, de exemplu `#1f1033`. Numele ca `red`, formele scurte ca `#fff` și transparența sunt refuzate, iar mesajul spune care culoare este greșită.
- Deck A și deck B trebuie să se deosebească ușor, inclusiv în formele de undă.
- Vinilul, capetele faderelor, fonturile, dimensiunile și așezarea nu se pot schimba.

## Cum o dai altora

Trimite directorul, de exemplu ca arhivă ZIP. Celălalt apasă **Instalează din ZIP** sau trage arhiva peste **Setări → Extensii**, fără să o dezarhiveze. La o actualizare, mărește `version`.

**Exportă tema**, de pe cardul ei, scrie din nou fișierele, cu toate culorile completate. Folosește-l dacă ai pierdut directorul sau ca să pornești o temă nouă de la una existentă. În acest caz, schimbă `id`.

O temă nu conține cod și nu cere permisiuni. Temele merg doar în aplicația desktop, nu și în demo-ul din browser.

## Toate culorile

| Nume | Folosire | Luminoasă | Întunecată |
| --- | --- | --- | --- |
| `ink` | Textul principal | `#1f1033` | `#f2f5f8` |
| `soft` | Textul din rândurile listei | `#3d2c57` | `#c8d1dc` |
| `dim` | Textul secundar și etichetele | `#5f5078` | `#96a6b7` |
| `on-accent` | Textul de pe butoanele pline, colorate ca deck-ul | `#ffffff` | `#071617` |
| `focus` | Conturul elementului ales din tastatură | `#1f1033` | `#ffffff` |
| `deck-a` | Deck A și butoanele active | `#00746c` | `#4ce5cf` |
| `deck-b` | Deck B | `#b5400f` | `#ff9566` |
| `screen` | Fundalul ferestrei | `#efe8fa` | `#090d12` |
| `panel` | Deck-urile, mixerul și Setările | `#fcfaff` | `#191e25` |
| `panel-lift` | Marginea mai luminoasă a deck-urilor | `#ffffff` | `#242a32` |
| `list` | Lista de piese | `#ffffff` | `#13181e` |
| `side` | Explorerul și panoul din dreapta | `#f8f4fe` | `#10151b` |
| `bar` | Bara bibliotecii și antetul listei | `#f0e9fb` | `#1d242d` |
| `field` | Câmpurile și listele de alegere | `#ffffff` | `#232b35` |
| `well` | Zonele adâncite: efecte, taste, pad-uri goale | `#f0e9fb` | `#0e1217` |
| `popup` | Mesajele de peste interfață | `#ffffff` | `#2a333e` |
| `hover` | Rândul de sub cursor | `#f3ecff` | `#28303b` |
| `picked` | Rândul selectat | `#e3d6fb` | `#273443` |
| `chosen` | Fundalul filei sau al sursei alese | `#d8f3ee` | `#173031` |
| `chosen-line` | Conturul filei alese | `#6dbfb5` | `#386460` |
| `line` | Liniile dintre zone | `#dccff0` | `#363d47` |
| `edge` | Conturul butoanelor și al câmpurilor | `#b7a4d6` | `#4a535f` |
| `seam` | Șinele glisoarelor și marginea platanelor | `#cfc0e6` | `#090b0f` |
| `button-top` | Partea de sus a butoanelor | `#ffffff` | `#303640` |
| `button-bottom` | Partea de jos a butoanelor | `#f1ebfa` | `#252a32` |
| `knob-light` | Butoanele rotative, partea luminată | `#ffffff` | `#59626e` |
| `knob-dark` | Butoanele rotative, partea umbrită | `#c9b9e2` | `#171a1f` |
| `knob-edge` | Conturul butoanelor rotative | `#a48fc6` | `#757e88` |
| `meter` | Nivelul normal al sunetului | `#00a37f` | `#51f2b4` |
| `meter-off` | Segmentele stinse ale nivelului | `#dfd3f0` | `#39434e` |
| `wave-back` | Fundalul formelor de undă | `#ffffff` | `#0f1318` |
| `wave-low` | Basul în formele de undă | `#d3224a` | `#ff4848` |
| `wave-mid` | Mediile în formele de undă | `#0a9a4a` | `#46e878` |
| `wave-high` | Înaltele în formele de undă | `#2b5fe0` | `#4a9cff` |
| `beat` | Liniile bătăilor și poziția redării | `#1f1033` | `#ffffff` |
| `cue` | Reperul CUE și bucla | `#b37400` | `#ffd44c` |
| `note` | Atenționările și comenzile comune | `#8a5600` | `#ffda8c` |
| `fault` | Erorile și înregistrarea | `#b3202a` | `#ff8f83` |
| `star` | Stelele aprinse | `#c98200` | `#ffcf4a` |
| `star-off` | Stelele stinse | `#cdbfe2` | `#4a5663` |
| `alert` | Fundalul mesajelor de eroare | `#ffdfe2` | `#542632` |
| `on-alert` | Textul mesajelor de eroare | `#6b0f1f` | `#ffffff` |
| `danger` | Butoanele care șterg. Textul lor este alb | `#a81f38` | `#7a2c3a` |
| `shadow` | Umbrele | `#3b1f6b` | `#000000` |
