# Biblioteca

## Sortare

Apasă un antet de coloană pentru ordine crescătoare, încă o dată pentru descrescătoare și a treia oară pentru ordinea inițială. Butonul # restabilește direct ordinea inițială. Meniul Sortare permite alegerea coloanelor ascunse în ferestre înguste.

- În biblioteca locală, sortarea se aplică tuturor rezultatelor filtrate. Ordinea salvată a playlistului rămâne intactă. Valorile lipsă apar la sfârșit.
- Pentru Jellyfin, titlul, artistul, albumul și durata se sortează pe server. BPM, Key și mărimea se sortează în pagina curentă de maximum 100 de piese. BPM și Key apar după analiza opțională, făcută când piesa este încărcată pe un deck.

## Selecție multiplă

- Ctrl + clic adaugă sau scoate un rând. Shift + clic selectează un interval. În listă, Shift + săgeți extind selecția, iar Ctrl + A selectează toate rezultatele. Esc renunță.
- Cât timp sunt selectate mai multe piese, bara bibliotecii arată comenzile pentru toate: playlist, Sidelist, scoatere din playlist și eliminare din bibliotecă.
- Poți trage selecția peste un playlist din Explorer sau în panoul din dreapta. Un rând tras pe un deck se încarcă acolo.

## Playlisturi

- **Comenzi:** + creează un playlist. Meniul ⋯ de lângă listă și clicul dreapta pe un playlist din Explorer conțin redenumirea, ștergerea, importul și exportul M3U.
- **Ordine:** deschide playlistul și trage rândurile. Din tastatură, Alt + săgeți mută selecția. Reordonarea cere ordinea playlistului: fără căutare, fără filtru de tonalitate și fără sortare. Butonul # revine la ea.
- **Creare din selecție:** „Playlist și eliminare”, apoi „Playlist nou…”. Pentru o singură piesă, aceleași comenzi sunt în meniul ⋯.
- **Import M3U sau M3U8:** creează un playlist cu numele fișierului și adaugă în bibliotecă piesele găsite pe disc. Dacă o cale nu mai există, se caută o piesă cu același nume de fișier în bibliotecă. Dacă sunt mai multe, se alege cea cu directoarele cele mai asemănătoare, iar la egalitate niciuna. Adresele web sunt ignorate, iar cele de rețea sunt acceptate doar pentru piese aflate deja în bibliotecă.
- **Între calculator și Android:** copiază piesele, apoi importă playlistul. Căile nu trebuie să fie aceleași, dar numele fișierelor da.
- **Export M3U8:** piesele din directorul ales sau din subdirectoarele lui se scriu cu cale relativă, deci directorul se poate muta întreg. Celelalte primesc calea completă.
- Fiecare piesă apare o singură dată într-un playlist.
- **Adaugă în Sidelist**, din meniul playlistului, pune toate piesele la sfârșitul listei, în ordinea lor. Cele aflate deja acolo nu se repetă.
- **Redă cu AutoMix** pune piesele primele în Sidelist și pornește AutoMix. Restul listei rămâne după ele. O piesă pregătită de tine pe un deck are în continuare prioritate.
- Ambele comenzi merg și pentru un playlist care nu este deschis. Piesele lipsă sau de pe un server deconectat sunt omise, iar mesajul spune câte.
- **Piese de pe servere:** piesele Jellyfin, Plex sau din orice altă conexiune se adaugă la fel ca cele locale, prin ⋯, selecție sau tragere peste playlist. Ordinea este comună.
- **Piese inactive:** o piesă ștearsă de pe server rămâne în listă, estompată și tăiată. Dacă serverul nu este conectat, piesele lui sunt doar estompate și redevin active la reconectare. Cauza apare când ții cursorul pe titlu. Existența pieselor se verifică la fiecare deschidere a playlistului.
- BPM-ul și tonalitatea măsurate pe deck se păstrează în playlist și pentru piesele de pe servere. Fișierul M3U nu le poate cuprinde, iar exportul spune câte au rămas pe dinafară.

## Import din Rekordbox

1. În Rekordbox, alege **File -> Export Collection in xml format** și salvează fișierul.
2. În NOCTACT, deschide meniul **⋯** de lângă lista de playlisturi și alege **Importă din alt program… -> Rekordbox**.
3. Dacă fișierele nu sunt la locul știut de Rekordbox, alege directorul în care se află acum. Merge și pentru o colecție făcută pe Windows sau Mac.

- **Se preiau:** piesele, playlisturile, Hot Cue A–H, grila cu începutul măsurii, ratingul, tonalitatea și culoarea, ca etichetă.
- **Memory Cue** ajunge pe pad-uri doar la piesele fără Hot Cue. Dintr-o buclă se păstrează începutul.
- **Ce ai ales deja în NOCTACT rămâne.** Reperele se preiau doar la piesele fără niciun reper, iar grila, ratingul, tonalitatea și etichetele doar unde lipsesc.
- **Grila** se preia doar la piesele cu tempo constant. Pentru celelalte, NOCTACT o detectează singur.
- **Dosarele** apar în numele playlistului, de exemplu „Club / Vineri”. Un playlist importat a doua oară, neschimbat, nu se dublează.
- **Fișierele mutate** se recunosc după nume și mărime sau după nume și directorul în care stau. Dacă rămân mai multe variante la fel de bune, piesa este omisă.
- AIFF, ALAC în alte containere decât M4A și piesele din streaming nu se importă. Mesajul de la final spune câte au fost omise.
- Stickurile USB pregătite cu Rekordbox și baza lui internă nu se citesc direct, ci doar fișierul XML.

## Import din Serato și Traktor

Din meniul **⋯** alege **Importă din alt program…**, apoi programul:

- **Traktor:** fișierul `collection.nml`, din `Documents/Native Instruments/Traktor`.
- **Serato:** directorul `_Serato_`, din directorul Music sau de pe discul cu piesele.

Dacă fișierele au fost mutate, alegi directorul lor, ca la Rekordbox. Se completează doar datele care lipsesc în NOCTACT.

| Date | Traktor | Serato |
|---|---|---|
| Playlisturi | da, cu dosarele lor | da, din crate-uri |
| Hot Cue, grilă, culoare | da | da, citite din fișierele audio |
| Tonalitate | da | da |
| Rating | da | nu |

- Serato păstrează reperele și grila în fișierele audio. Se citesc din MP3, WAV, FLAC și M4A, fără să fie modificate.
- Grilele cu tempo variabil nu se preiau. Pe acelea le detectează NOCTACT.
- Smart Crates, Smart Playlists, seturile Remix și piesele din streaming nu se importă.
- Din buclele salvate în Traktor se preia doar începutul. Cele din Serato nu se importă.

## Export către Rekordbox

1. Deschide meniul **⋯** și alege **Exportă pentru Rekordbox…**. Cu un playlist ales, se exportă doar el. Din „Toate piesele”, se exportă toată biblioteca și toate playlisturile.
2. Dacă Rekordbox este pe alt calculator, scrie directorul în care se află acolo aceeași muzică, de exemplu `D:\Music`. Fișierele audio le copiezi tu, cu aceleași subdirectoare.
3. În Rekordbox, deschide **Preferences -> Advanced -> Database** și alege fișierul la **rekordbox xml**. Colecția apare în arborele din stânga, la **rekordbox xml**. De acolo imporți playlisturile prin clic dreapta. Numele meniurilor pot diferi puțin între versiuni.

- **Se exportă:** titlul, artistul, albumul, BPM-ul, tonalitatea, ratingul, Hot Cue și playlisturile, inclusiv cele inteligente, cu piesele de acum.
- **Grila** se exportă doar dacă ai corectat-o sau ai importat-o. Altfel, Rekordbox o analizează singur. Fără început de măsură ales, prima bătaie este scrisă ca „unu”.
- **Eticheta** devine culoarea piesei. Rekordbox ține o singură culoare, deci se scrie prima etichetă.
- Un nume ca „Club / Vineri” devine playlistul „Vineri” din dosarul „Club”.
- OGG, Opus și WebM nu sunt redate de Rekordbox și rămân pe dinafară, la fel ca piesele de pe servere.

## Rating

- Un clic pe stelele din tabel dă de la 1 la 5 stele. Un clic pe ratingul curent îl șterge.
- Același lucru se poate face din meniul **⋯**, și pentru mai multe piese selectate, sau din fila **Metadate**.
- Coloana dispare când lista este îngustă. Sortarea după rating lasă la sfârșit piesele fără stele.
- La piesele de pe servere, ratingul se păstrează doar dacă piesa este într-un playlist local. Nu este trimis serverului.
- Ratingul se ține în biblioteca NOCTACT. Nu se scrie în etichetele fișierelor.

## Etichete colorate

- Sunt opt etichete. O piesă poate avea mai multe, iar punctele colorate apar lângă titlu.
- Se pun din ⋯ sau din fila Metadate. Pentru mai multe piese alese, o etichetă pe care o au doar unele se adaugă tuturor. Dacă o au toate, se scoate.
- **Nume:** în Metadate → „Numele etichetelor”. Fără nume propriu, eticheta poartă numele culorii.
- Căutarea găsește și numele etichetelor. Playlisturile inteligente au regula „Etichetă”, cu „are” sau „nu are”.
- Se țin în biblioteca NOCTACT, nu în fișiere. Pentru o piesă de pe server, se păstrează doar dacă piesa este într-un playlist local.

## Samplere

- Fila Samplere are opt pad-uri. Trage o piesă peste un pad sau alege pad-ul și apasă „Atribuie piesa selectată”.
- Clicul redă fragmentul, iar al doilea clic îl oprește. Shift + clic alege pad-ul fără sunet.
- Fiecare pad are start, lungime (1–30 s sau până la capăt) și volum. Volumul general se aplică tuturor.
- Semnalul merge prin Master, independent de crossfader, și intră în înregistrare.
- **Taste:** Numpad 1–8, inclusiv cu panoul închis. Se schimbă în Setări → Controlere, unde se pot lega și volumele la un controler MIDI. Un profil de taste personalizat nu primește automat tastele noi.
- Pad-urile revin la fiecare pornire. O piesă lipsă sau de pe un server deconectat rămâne în pad, estompată.
- Piesele de pe servere se deschid la apăsare, deci pornesc mai târziu decât cele locale.

## Playlisturi inteligente

Se creează din **+** sau din meniul **⋯** de lângă lista de playlisturi. Piesele sunt alese după reguli și lista se actualizează singură.

- Criterii: rating, BPM, tonalitate compatibilă, durată, număr de redări, ultima redare, titlu, artist, album și director.
- Se pot cere toate regulile sau cel puțin una, cu cel mult 20 de reguli.
- De pe servere intră doar piesele aflate deja într-un playlist local obișnuit.
- Redările se numără din istoric, care trimite interfeței ultimele 5000 de redări.
- Piesele nu se adaugă, nu se scot și nu se reordonează de mână. **Salvează ca playlist obișnuit** face o copie fixă, care se poate modifica și exporta ca M3U.
- **Redă cu AutoMix** și **Adaugă în Sidelist** merg ca la orice playlist.

## Tonalitate

- Eticheta fișierului are prioritate. Fără ea, la import se ascultă cel mult 90 de secunde, iar pe deck toată piesa. Rezultatul apare în notație Camelot și este marcat „estimată” în fila Metadate.
- **Corectare:** alege tonalitatea din ⋯ → „Corectează tonalitatea…” sau din fila Metadate. Alegerea are prioritate și rămâne după reindexare. „Automat” revine la etichetă sau la estimare. Pentru o piesă de pe server, se păstrează doar dacă piesa este într-un playlist local.
- Piesele fără note clare, de exemplu doar cu tobe, rămân cu „—”.
- **A** și **B** din bara bibliotecii păstrează doar piesele compatibile cu deck-ul ales: aceeași tonalitate, vecinele de pe cercul Camelot și relativa. Filtrul urmărește deck-ul când încarci altă piesă și, cu KEY stins, când schimbi tempoul. Piesele fără tonalitate sunt ascunse.
- Pe un server, filtrul vede doar piesele deja analizate din pagina curentă.

## Panoul din dreapta

Butonul de lângă Sortare afișează sau restrânge panoul. Selectează un rând pentru a lucra cu piesa. Când o filă are focus, săgețile stânga și dreapta schimbă fila.

- **Sidelist** păstrează o listă de pregătire care revine și la pornirea următoare. Folosește + pe un rând, apoi săgețile pentru reordonare și A sau B pentru încărcare. × elimină doar din Sidelist.
- **Remixuri** caută variante ale titlului selectat în aceeași sursă, pe baza titlului și a artistului disponibil. Recunoaște indicii precum „Club Mix” și „Radio Edit”. În Jellyfin verifică primele 100 de rezultate ale căutării. Pot apărea potriviri inexacte.
- **Samplere** oferă opt pad-uri, cu volum propriu și un volum general. Sunt descrise în [Samplere](#samplere).
- **Automatisme** conține AutoMix, care redă și mixează singur piesele din Sidelist. O piesă iese din Sidelist când începe să se audă. Tot de aici ajungi la Auto-Crossfader, în fila Extensii.
- **Note** oferă câmpuri separate pentru piesă și playlistul local selectat. Textul se salvează automat în localStorage. Șterge conținutul pentru a elimina nota. Backupul SQLite nu include notele.
- **Metadate** arată informațiile disponibile și playlisturile locale care conțin piesa. Apasă numele unui playlist local pentru a-l deschide. Pentru o piesă Jellyfin, apasă Verifică pe Jellyfin. Deschide unul dintre playlisturile găsite pentru a adăuga o notă locală.
- **Extensii** arată extensiile active, comenzile și rezultatele lor. Activarea și setările sunt în Setări → Extensii.

Verificarea pe Jellyfin citește playlisturile accesibile și paginile lor de piese la cerere. Pentru colecții mari poate dura. Schimbarea piesei sau închiderea filei întrerupe verificarea. Notele sunt asociate adresei serverului, contului și ID-ului piesei sau playlistului. Sunt disponibile după reconectarea la aceeași adresă, pe același dispozitiv și profil al aplicației. NOCTACT nu publică notele pe server.

## Istoric

- O piesă intră în istoric după 30 de secunde auzite în mix sau după jumătate din durata ei, dacă este mai scurtă de un minut. Nu contează ce asculți doar în căști, cu volumul canalului sau crossfaderul închis.
- Bifa de lângă titlu înseamnă „deja redată” în setul curent. Apare în bibliotecă, în playlisturi și în Sidelist, inclusiv la piesele de pe servere.
- Un set nou începe după o pauză de 4 ore sau cu **Începe un set nou**. Atunci bifele dispar, iar istoricul rămâne.
- Fila **Istoric** grupează piesele pe seturi. Un set se poate salva ca playlist sau șterge. Fila **Metadate** arată de câte ori a fost redată piesa și când ultima dată.
- Istoricul este în baza SQLite și intră în copia de siguranță. Se afișează ultimele 5000 de redări.
