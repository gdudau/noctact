# Cum traduci NOCTACT

Un pachet de limbă conține doar texte. Ai nevoie de un editor de text, nu de cunoștințe de programare.

## Pași

1. În aplicația desktop, deschide Setări → Extensii și apasă **Model pentru traducători**. Alege un director; NOCTACT creează în el `noctact-limba`.
2. Completează `manifest.json` și `texts.json`. Fișierul `english.json` conține aceleași texte în engleză, ca ghid.
3. Apasă **Instalează din director** și alege directorul completat.
4. Apasă **Folosește limba**.

Poți instala un pachet incomplet. Textele goale apar în română.

## manifest.json

```json
{
  "apiVersion": 2,
  "kind": "language",
  "id": "ana.franceza",
  "language": "fr",
  "name": "Français",
  "version": "1.0.0",
  "description": "NOCTACT en français"
}
```

- `id` are două părți separate prin punct, cu litere mici, cifre și cratime.
- `language` este codul limbii, de exemplu `fr` sau `pt-BR`.
- `name` apare în lista de limbi, deci scrie-l în limba ta.

## texts.json

În stânga este textul românesc și nu se schimbă. În dreapta scrii traducerea:

```json
"Încarcă pe deck {side}": "Charger sur le deck {side}"
```

- **Acoladele** țin locul unei valori. Păstrează-le exact, dar le poți muta în propoziție.
- **Pluralul** are mai multe forme. `other` este obligatorie. Poți adăuga formele `zero`, `one`, `two`, `few` și `many`, dacă limba ta le folosește:

```json
"{count} de piese": {"one": "{count} titre", "other": "{count} titres"}
```

- **Termenii scurți** de pe consolă, cum ar fi CUE sau SYNC, au puțin loc. Caută variante la fel de scurte.
- Un text poate avea cel mult 1000 de caractere, iar `texts.json` cel mult 384 KiB.

## După o versiune nouă de NOCTACT

Pachetul rămâne instalat, iar textele noi apar în română. Pentru a le adăuga:

1. Apasă **Exportă pentru completare**. Traducerile existente se păstrează, iar textele noi sunt goale.
2. Completează-le și mărește `version`.
3. Dezinstalează pachetul vechi și instalează-l pe cel nou, apoi alege din nou limba.

## Limite

- Limbile scrise de la dreapta la stânga nu sunt disponibile încă.
- Pachetele merg doar în aplicația desktop.
- Româna și engleza sunt incluse și nu pot fi înlocuite.
- Un pachet traduce și descrierile permisiunilor. Instalează doar pachete din surse de încredere.
