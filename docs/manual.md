# Manual NOCTACT · 0.45.15

NOCTACT este noul nume al aplicației DeckForge, din versiunea 0.36. Biblioteca, setările și conturile rămân în directorul de date `dga-deckforge`,
deci se păstrează la actualizare. Înregistrările noi ajung în **Muzică/NOCTACT**. Cele vechi rămân în **Muzică/DeckForge**.
Fonturile Montserrat și Source Code Pro sunt incluse, sub licența OFL ([packages/brand/fonts](../packages/brand/fonts)).

Pentru biblioteca persistentă, pornește aplicația desktop cu **npm start** din DeckForge.
Fișierul **dist/NOCTACT.html** funcționează în Chrome sau Edge cu biblioteca temporară.
Trage câte o piesă pe fiecare platan sau adaugă mai multe în bibliotecă și alege A ori B.
Pornește ambele piese, apoi mișcă glisorul dintre A și B. Începe cu volumul redus.

- CUE pune un reper. În redare, CUE sare la reper. Pe pauză, CUE mută reperul în locul curent. La începutul piesei, după STOP, te duce tot la reper. Shift + clic îl șterge.
- După STOP, după un salt pe forma de undă a piesei în redare sau după mutarea ori ștergerea reperului CUE apare timp de 10 secunde butonul **Înapoi la 2:03**. Piesa continuă de acolo, iar dacă era în redare pornește singură.
- Butonul **⏏** de pe deck scoate piesa. Ea rămâne în bibliotecă și în playlisturi. Cât timp piesa se aude, iar deck-ul este protejat, butonul cere întâi pauză. Dacă AutoMix pregătise piesa din Sidelist, o încarcă din nou: scoate-o și din Sidelist.
- Cu 30 de secunde înainte de sfârșit, timpul rămas și litera deck-ului se marchează cu galben. La 10 secunde devin roșii și pulsează. Nu apar în buclă sau la repetare.
- Trage în sus sau în jos pe butoanele EQ și FILTER ori folosește rotița mouse-ului. O treaptă înseamnă 1 dB la EQ și 4 unități la FILTER.
  Ține Shift pentru reglaj de zece ori mai fin. Un simplu clic nu schimbă valoarea.
- Crossfaderul și volumele A și B se mută doar prin tragere, din orice punct al șinei. Un clic pe șină nu le mută.
- Dublu clic pe EQ, FILTER, tempo sau crossfader revine la neutru.
- **GAIN** se setează automat la încărcare, ca piesele să ajungă la aproximativ −12 LUFS, în limita a ±12 dB. Piesele tari coboară, iar cele încete urcă atât cât permit vârfurile.
  Îl poți corecta oricând, iar dublu clic revine la valoarea automată. Corecția ține până la următoarea încărcare.
  Intensitatea se măsoară la prima analiză pe deck și se salvează pentru piesele locale. Dacă piesa este deja în redare, valoarea se schimbă treptat.
  Pentru Jellyfin este necesară analiza. Egalizarea se poate opri din **Setări → Generale**.
- Butonul cu căști de lângă GAIN trimite canalul în căști, înainte de volumul canalului și de crossfader. La prima apăsare întreabă unde sunt căștile. Alegerea se schimbă și din **Setări → Audio**.
  În antet, CUE–MIX combină preascultarea cu mixul final, iar VOL reglează doar căștile.
- Indicatoarele afișează nivelul după volumul canalului, înainte de crossfader.
- Indicatorul de lângă MASTER arată nivelul final. LIMIT se aprinde când limitatorul reduce vârfurile. Coboară atunci volumul sau EQ-ul.
- După ce muți un glisor cu mouse-ul, săgețile revin la comenzile lor. Pentru reglaj din săgeți, ajunge la glisor cu Tab.
- Un buton apăsat cu mouse-ul nu mai este apăsat din nou de Space. Space este liber și se poate lega de orice comandă din **Setări → Controlere**.
- La închiderea ferestrei în timpul redării sau al înregistrării, aplicația cere confirmare.
- La pornire revin deck-urile (poziție, tempo, CUE, repetare), Sidelist, samplerele, volumele, crossfaderul și playlistul ales.
  Piesele rămân în pauză. EQ, FILTER și efectele pornesc din neutru. Restaurarea se oprește din **Setări → Generale**.
- Repetarea se aplică întregii piese. Rotește platanul pentru poziționare fină (1,8 s pe tură). Redarea se suspendă în timpul gestului și revine la eliberare.
- Formatul audio trebuie să fie acceptat de player.

## Biblioteca în 0.12.0

Apasă un antet sau folosește meniul Sortare. În dreapta, panoul pliabil conține Sidelist,
Remixuri, Samplere, Automatisme, Note, Metadate, Extensii și Istoric. Playlisturile se reordonează prin tragere
și se pot importa sau exporta ca M3U. Vezi [ghidul bibliotecii](biblioteca.md)
pentru comenzile panoului, notele de playlist și limitele sortării pe Jellyfin.

## Jellyfin și Plex

Pe calculator, conexiunile sunt extensii. Pentru tablete, vezi [aplicația Android](#aplicația-pentru-tablete-android). Jellyfin este activ. Plex se activează din **Setări → Extensii**.
Fiecare serviciu are pagina lui în Setări, unde **Adaugă alt server** permite mai multe conturi conectate deodată.
Conturile rămân conectate și după repornire, iar fiecare server apare separat în **Explorer**.
Un MP3 de pe server se descarcă întreg înainte de redare, ca să rămână pe ritm în SYNC și AutoMix. Pe o conexiune lentă, așteaptă câteva secunde până apare durata.
Se păstrează temporar ultimele 12 piese ale fiecărui cont. Ele se șterg la deconectare și la închiderea aplicației. MP3-urile peste 64 MiB și celelalte formate vin direct de la server.
Ghiduri: [Jellyfin](jellyfin.md), [Plex](plex.md) și [cum scrii o conexiune](../packages/extension-sdk/conexiuni.md).

## Limbi

Interfața este în engleză sau în română. Limba se alege din Setări → Generale și se schimbă imediat, fără să oprească
redarea. Se aplică și meniului, ferestrelor de dialog și extensiilor incluse. La prima pornire este engleza. O limbă aleasă deja se păstrează.

Textul românesc este cheia din dicționar, iar un text fără traducere apare în română. Traducerile sunt în
packages/language/en. Alte limbi se instalează ca pachete, din Setări → Extensii. Ghidul pentru traducători este în docs/limbi.md.
Testele opresc build-ul dacă un text nou nu are traducere sau pierde o valoare dintre acolade.

## Instalarea unui pachet primit

O temă, o extensie sau o limbă primită de la altcineva se instalează la fel, pe Linux și pe Windows:

1. În Setări → Extensii, apasă **Instalează din ZIP** și alege arhiva sau trage arhiva peste pagină. Nu trebuie dezarhivată.
2. Dacă ai primit un director, apasă **Instalează din director** și alege directorul în care se află `manifest.json`.
3. Apasă **Folosește tema**, **Folosește limba** sau, pentru o extensie, **Permite și activează**, după ce citești permisiunile.

Arhiva poate avea cel mult 8 MiB și un singur pachet. Cele cu parolă se dezarhivează întâi.

Pentru o extensie proprie, **Model de extensie** creează un director cu un exemplu care funcționează. Descrierea completă este în [SDK](../packages/extension-sdk/README.md).

Pașii sunt și în aplicație, pe pagina Extensii și în Tutoriale, împreună cu ghidurile pentru o temă sau o extensie proprie.

## Teme

Tema se alege din Setări → Generale → Aspect și se schimbă imediat, fără să oprească redarea. Sunt incluse Întunecată, cea inițială, și Luminoasă.

O temă proprie este o listă de culori, fără cod. Se instalează din Setări → Extensii, unde se pot salva și modelele de pornire.
Dacă o temă este dezinstalată, interfața revine la cea întunecată. Pașii și lista culorilor sunt în [teme.md](teme.md).

## Setări

Versiunea aplicației este scrisă lângă titlul ferestrei.

- **Generale** salvează automat pasul crossfaderului, egalizarea volumului, protecția la încărcare din tastatură și densitatea listei.
- **Audio** alege ieșirile pentru boxe și căști, în Electron. Trebuie să fie dispozitive diferite. **Probă** redă două note pe ieșirea aleasă.
  Dacă o ieșire se deconectează, redarea continuă: mixul trece pe ieșirea implicită, iar preascultarea așteaptă reconectarea.
  Pe Linux, fluxurile NOCTACT refuză mutarea de către alte programe, ca JamesDSP sau EasyEffects. Mixul nu mai trece deci prin efectele lor.
  Dacă le vrei pe boxe, alege la **Boxe** ieșirea acelui program, de exemplu „JamesDSP Sink”.
  Ieșirile 3–4 ale unei singure plăci audio nu pot fi alese separat.
- **Extensii** grupează instrumentele și conexiunile, cu instalarea, permisiunile și setările lor, în Electron. Fiecare pachet ocupă un rând, cu numele, versiunea și starea. Apasă rândul pentru descriere, permisiuni, setări și butoane.
- **Tutoriale** arată cum încarci piese, faci o tranziție și atribui efecte folosind profilul activ.
- **Controlere** permite configurarea tastaturii și a profilurilor. Selectează o tastă, alege comanda și salvează.
  Fila **Controler MIDI** leagă butoanele unui controler fizic.

| Taste implicite | Funcție |
| --- | --- |
| ↑ și ↓ | Selectează piesa în lista filtrată. Poți și să faci clic pe rând. |
| Enter în căutare | Selectează primul rezultat și mută focusul în listă. |
| [ și ] | Încarcă selecția pe A, respectiv B. |
| ← și → | Mută crossfaderul spre A sau B. Ține apăsat pentru repetare. |
| Tasta backslash | Centrează crossfaderul. |
| A și J | Redare sau pauză pe A, respectiv B. |
| S și K | CUE pe A, respectiv B. |
| D și L | Pornește sau oprește SYNC pe A, respectiv B. |
| Z și M | Stop pe A, respectiv B. |
| X și N | Preascultare în căști pentru A, respectiv B. |

În Controlere → Mixer poți atribui și trecerea directă la fiecare capăt.
Protecția implicită blochează încărcarea din listă, din tastatură și prin glisare peste un deck în redare.
Cât timp deck-ul este blocat, butoanele lui de încărcare sunt estompate, cu chenar întrerupt. Dacă apeși unul, motivul apare pe deck.
Profilurile salvate anterior primesc noile taste de transport doar unde tasta și comanda sunt libere.
Tastele folosesc pozițiile fizice QWERTY. Tastele rezervate sunt gri.
Mapările existente au prioritate față de noile valori implicite.

## Controlere MIDI

1. Conectează controlerul prin USB și deschide **Setări → Controlere → Controler MIDI**.
2. Alege Mixer, Bibliotecă, Deck A sau Deck B și apasă **Învață** lângă o comandă.
3. Mișcă sau apasă comanda fizică. Legătura se salvează imediat, separat pentru fiecare controler, și se reia la reconectare.

- Faderele și potențiometrele preiau comanda abia când trec prin poziția din aplicație, ca sunetul să nu sară.
- **Invers** schimbă sensul. Tipul de semnal este detectat automat și se poate corecta din listă, de exemplu când o rotiță merge în sens greșit.
- Tempo folosește semnalul pe 14 biți, dacă faderul îl trimite.
- **Jog · rotire** apropie ritmul în redare și mută poziția în pauză.
- **Jog · atingere** oprește piesa cât ții mâna pe jog. Cu SCRATCH pornit pe deck se aude mișcarea. Fără senzor de atingere, jogul face scratch cât timp SCRATCH este pornit. Stinge SCRATCH ca să folosești un astfel de jog pentru mici corecții de viteză.
- **Pași pe tură** potrivește jogul cu platanul de pe ecran. Valoarea diferă mult între controlere.
- Butoanele legate își aprind LED-ul după starea din aplicație: redare, CUE, căști, repetare, efecte, Hot Cue și bucle. Numărul de lângă opțiune alege culoarea sau intensitatea.
  Controlerele care cer mesaje proprii producătorului nu își aprind LED-urile astfel.
- Comanda **Shift · ține apăsat ca să ștergi repere** se leagă de un buton al controlerului sau de o tastă. Cât o ții, pad-urile și CUE șterg. Tot de aici se leagă **Înapoi** și scoaterea piesei de pe deck.
- Maparea nu depinde de playlist. În Chrome și Edge, browserul cere permisiunea pentru MIDI.

## Bibliotecă și mixaj

- Meniul **⋯** al fiecărei piese adaugă în playlist și elimină din bibliotecă. Fișierul audio rămâne pe disc.
- Piesele cu fișier mutat sau șters sunt tăiate în listă și apar în **Explorer → Fișiere lipsă**. **Localizează fișierul** păstrează reperele, grila și playlisturile.
  Piesele mutate împreună cu ea se regăsesc automat, dacă mărimea fișierului este aceeași.
- Explorer se deschide în stânga listei. Selectează un director pentru a include și subdirectoarele.
  Butonul Explorer ascunde sau afișează panoul. Arborele cuprinde doar directoarele cu piese importate.
- Electron citește BPM și Key din etichete. Dacă lipsește unul dintre ele, FFmpeg analizează cel mult 90 s
  din prima jumătate a piesei, câte un fișier pe rând. La prima pornire biblioteca veche se reindexează
  automat, păstrând playlisturile și reperele. Semnul „—” indică date indisponibile.
  Key vine din etichetă. Fără ea, tonalitatea este estimată la import și refăcută din toată piesa pe deck.
  O corectezi din **⋯ → Corectează tonalitatea** sau din fila Metadate.
  Butoanele **A** și **B** din bara bibliotecii arată doar piesele compatibile cu deck-ul. Pe un server caută în toate piesele analizate din catalog, nu doar în cele încărcate. În HTML, BPM apare după analiza piesei pe deck.
- Mixerul are cinci benzi pe canal, la 100 Hz, 320 Hz, 1 kHz, 3,2 kHz și 10 kHz, plus FILTER.
- Cele patru efecte pot funcționa simultan, independent pe A și B.

## Tastatură și profiluri

1. Deschide Setări → Controlere. Alege profilul personal sau selectează mai întâi un playlist în bibliotecă
   pentru a-i crea un profil propriu. Un playlist fără profil folosește profilul personal.
2. Alege „Cu numpad” sau „Compact”. În modul compact, mapările numerice laterale sunt inactive.
3. Selectează o tastă pe schiță și alege o comandă. De exemplu, atribuie N1 pentru A · FX · Echo
   și N2 pentru A · FX · Reverb. Tastele 1 și 2 de sus rămân independente.
   Comanda mutată dispare de pe tasta anterioară. „Liberă” elimină atribuirea.
4. Salvează și încarcă o piesă pe A. Apasă N1 și N2 pe rând, apoi din nou N1 pentru a lăsa doar Reverb.
   Scurtăturile sunt suspendate în timpul căutării, în meniuri și în ferestrele de dialog.
5. Selecția din bibliotecă stabilește profilul activ pentru ambele deck-uri. Un punct lângă Setări
   indică un profil de playlist. „Revino la profilul personal” elimină configurația acelui playlist.

Profilurile păstrează local tipul tastaturii și mapările, în localStorage. Reglajele audio rămân
independente de profil. Copierea bazei SQLite nu include profilurile de tastatură.

## Consola

- **Mix** păstrează platanele compacte, pad-urile și mixerul complet la vedere.
- Trage bara dintre console și listă pentru a vedea mai multe piese sau platane mai mari. Dublu clic revine la automat.
  Din tastatură, ajungi la ea cu Tab și o muți cu săgețile. **Rânduri compacte** din Setări adaugă loc în listă.
- **Coperte:** în listă și, mai mari, în fila **Metadate**. Vin din fișier sau de pe serverul Jellyfin ori Plex.
  Pentru piesele rămase fără copertă, pornește **Setări → Generale → Caută pe internet copertele lipsă**. Este oprită implicit.
  NOCTACT trimite atunci către Deezer artistul, albumul și titlul pieselor fără copertă de pe ecran. Copertele găsite se păstrează pe calculator, iar o căutare fără rezultat se repetă după 30 de zile.
- **Se descarcă…** pe deck înseamnă că piesa vine de pe server și încă nu poate fi redată.
- Mesajele despre rezultate dispar singure după 8 secunde. Problemele rămân până le închizi cu ×.
- **Bibliotecă** extinde lista. Poți regla tempo, schimba piesele, controla redarea și folosi crossfaderul.
- A este turcoaz, iar B este coral. În listă, AB indică aceeași piesă încărcată pe ambele deck-uri.
- Inelul de pe platan arată progresul piesei. Formele de undă pornesc pe rânduri separate.

## Ce urmează

Fila **Ce urmează**, din dreapta bibliotecii, propune cel mult zece piese pentru după cea care se aude.

- Contează tempoul, la cel mult 8% distanță, inclusiv la jumătate sau dublu; apoi tonalitatea, ratingul și ce ai mai pus după aceeași piesă în seturile trecute.
- Fiecare rând arată de ce: BPM-ul piesei și cât se schimbă, tonalitatea (✓ potrivită, ✕ diferită, ? necunoscută), stelele și alegerile trecute.
- **Constant**, **Urcă** și **Coboară** aleg cum să se schimbe energia. Este un criteriu mai slab decât tempoul și tonalitatea.
- Lista urmează deck-ul auzit. La mijlocul unei tranziții rămâne la piesa dinainte.
- Nu apar piesele redate în setul curent, cele de pe deck-uri, cele din Sidelist, cele lipsă și alte versiuni ale aceleiași piese.
- **A** și **B** încarcă piesa, iar **+** o trimite în Sidelist.
- Cu un playlist deschis, **Doar din „…”** caută numai în el, inclusiv piesele de pe servere. Altfel se caută în piesele locale și în cele analizate de pe serverele conectate.
- Piesele de pe servere au numele serverului lângă artist. Apar doar cele cu BPM cunoscut: ascultate pe deck sau de analiza catalogului. Lista arată câte sunt și, pe calculator, oferă butonul **Analizează catalogul în fundal**.
- În timpul analizei, piesele noi intră în listă cel mult o dată la 15 secunde.
- Piesele fără BPM nu pot fi comparate. Dacă nu există o potrivire bună, lista spune asta.

## Sfatul de tranziție

Când o piesă cântă și alta așteaptă pe celălalt deck, sub deck-uri apare un rând: peste câte măsuri să pornești piesa nouă, cât să dureze tranziția și cât se schimbă tempoul ei.

- Tranziția începe odată cu ieșirea piesei care cântă. Dacă nu are o ieșire clară, se termină odată cu ea.
- Lungimea ține cont de introul piesei noi, ca ea să intre complet la sfârșitul tranziției. Dintr-un intro mai lung se sar cel mult 32 de bătăi. O piesă pusă de tine în alt loc pornește de acolo.
- **Fă-o** lasă AutoMix să facă doar această tranziție. Apoi deck-urile rămân ale tale, iar piesa nouă păstrează tempoul la care a intrat. Sidelist nu este folosit.
- **Renunță** oprește oricând. Crossfaderul atins în timpul tranziției îți redă controlul. Dacă schimbi o piesă sau sari peste locul ales, tranziția se anulează.
- Rândul apare doar când ambele piese au BPM și început de măsură, iar tempourile diferă cu cel mult 8%. Începutul de măsură se poate pune din **Grid**.
- Nu apare când AutoMix este pornit, când piesa se repetă sau când cealaltă a trecut de jumătate.

## Energia și analiza în fundal

- Coloana **En.** arată cât de energică este piesa, de la 1 la 10. Este o estimare: contează cât de repede se schimbă sunetul și cât este de luminos, nu volumul. La piesele lente sau acustice poate ieși prea mare.
- O corectezi din fila **Metadate**, la **Corectează energia**. Valoarea ta rămâne; **Automat** revine la estimare.
- Energia se poate folosi la sortare și în playlisturile inteligente.
- Pe calculator, bifează **Setări → Generale → Analizează muzica în fundal** ca să fie ascultată toată biblioteca. Se caută BPM-ul, tonalitatea și energia. Durează cam o oră și jumătate la 20.000 de piese când nu redai nimic și de câteva ori mai mult în timpul redării. Debifează ca să oprești; continuă de unde a rămas.
- Fără această opțiune, energia se află doar la piesele adăugate care nu au BPM sau tonalitate în etichete. Pe Android analiza merge mereu.
- Muzica fără ritm rămâne fără BPM. O valoare inventată de o versiune mai veche dispare la analiză sau la încărcarea pe deck. BPM-ul scris în etichetă rămâne.

## AutoMix

1. Adaugă piese în **Sidelist** și pune-le în ordine. Pentru un playlist întreg, alege **Redă cu AutoMix** din meniul lui.
2. Apasă **AutoMix**, în partea de sus a ferestrei. Lungimea tranziției (8–64 de bătăi) se alege în fila **Automatisme** din dreapta bibliotecii.
3. **Treci acum** începe imediat tranziția. Tastele și butoanele MIDI pentru AutoMix se aleg din Setări → Controlere, grupul Mixer.

- Piesa următoare se încarcă pe deck-ul liber. Tranziția se termină odată cu muzica, fără liniștea de la final.
- Dacă ambele piese au grilă de beat și tempo la cel mult ±16%, intră pe ritm, indiferent de intervalul ales pe deck. Altfel tranziția durează cel mult 6 secunde, fără SYNC.
- Dacă ambele piese au și începutul măsurii, tranziția pornește pe prima bătaie a unei măsuri, iar piesa nouă intră cu prima ei măsură.
  Panoul arată atunci „pe ritm și la început de măsură”. Altfel se potrivesc doar bătăile.
- La tranzițiile pe ritm, piesa nouă intră fără bas. La mijloc, la început de măsură, basul trece de la o piesă la alta.
  Butoanele EQ nu se mișcă, iar căștile aud piesa întreagă. Dacă preiei controlul, ambele piese își recapătă basul.
  Se oprește din **Schimbă basul între piese**, în același panou.
- După tranziție, piesa nouă revine în 16 secunde la tempoul ei.
- Atinge crossfaderul în timpul tranziției ca să preiei controlul. AutoMix se oprește, iar ambele piese continuă.
- O piesă pusă de tine pe deck-ul liber are prioritate și pornește din poziția aleasă.
- Piesele care nu pot fi redate sunt sărite. Când Sidelist se termină, AutoMix se oprește după ultima piesă, dacă nu îl lași să aleagă singur.
- AutoMix este oprit la fiecare pornire a aplicației.

### AutoMix alege singur piesele

Bifează **Alege singur piesele** în fila **Automatisme**. Când Sidelist se golește, AutoMix pune acolo piesa care se potrivește cel mai bine, după aceleași criterii ca „Ce urmează”.

- **Alege din**: toată muzica, inclusiv piesele cu BPM cunoscut de pe serverele conectate, sau un playlist.
- **Energia setului**: **Constant**, **Urcă** sau **Val** (urcă, apoi coboară, în grupuri de câteva piese).
- Piesele adăugate de tine în Sidelist au prioritate. Dacă scoți piesa aleasă, AutoMix alege alta, iar cea scoasă nu mai revine până nu îl oprești și îl pornești din nou.
- O piesă redată în setul curent nu se repetă, nici în altă versiune. Același artist nu vine de două ori la rând cât timp există altul potrivit.
- Dacă nicio piesă nu are tempoul apropiat, o ia pe cea mai apropiată, cu o tranziție scurtă.
- Motivul alegerii se vede sub piesă, în Sidelist și în **Istoric**, cu mențiunea „Aleasă de AutoMix”.
- Când nu mai sunt piese neredate, apare un mesaj, iar AutoMix se oprește după piesa curentă. **Începe un set nou**, din Istoric, le face din nou disponibile.

## Verificarea colecției

Fila **Verificare** din dreapta bibliotecii caută probleme în fișierele de pe calculator. Apasă **Verifică biblioteca**.

- Fiecare fișier este ascultat o dată, în întregime: câteva secunde pe piesă, deci ore întregi la mii de piese. Cât cântă muzica, lucrează mai rar.
- O poți opri oricând, iar rezultatele rămân. După o repornire a aplicației, apasă **Continuă verificarea**. Piesele noi sau schimbate așteaptă o verificare nouă.
- **Duplicate**: aceeași înregistrare, cu titlu asemănător, durată la cel mult 3 secunde și același sunet, inclusiv între MP3 și FLAC. Copiile cu titluri complet diferite nu sunt găsite.
- **Nu pot fi citite**: fișiere goale sau deteriorate.
- **Distorsionate**: vârfuri de sunet retezate des, de cel puțin 20 de ori pe minut.
- **Liniște lungă**: cel puțin 5 secunde, la început, la mijloc sau la sfârșit.
- **Posibil MP3 salvat ca FLAC sau WAV**: înaltele se opresc brusc. Este un indiciu, nu o dovadă, iar unele copii pot scăpa.
- **A** și **B** încarcă piesa, ca să o asculți. Din **⋯** o poți elimina din bibliotecă.

Este doar un raport: aplicația nu modifică și nu șterge fișiere. Piesele de pe servere nu sunt verificate, iar pe Android fila lipsește.

## Înregistrarea mixului

În Electron, **REC** din antet pornește și oprește înregistrarea. Fișierul ajunge în **Muzică/NOCTACT**, cu data și ora în nume.
Directorul se deschide din **Setări → Audio**.

- Se înregistrează ce primesc boxele, după MASTER și limitator. Preascultarea din căști nu intră în fișier, dar volumul MASTER contează.
- Din **Setări → Audio → Înregistrări** alegi tipul de fișier, WAV sau MP3. Fiecare își păstrează reglajele. Modificările se aplică de la următoarea înregistrare.
- **WAV**, fără pierderi:
  - **Codare (format tag):** PCM (0x0001), IEEE float (0x0003) sau Extensible PCM (0xFFFE).
  - **Adâncime de biți:** 16, 24 sau 32 la PCM, 32 la float.
  - **Frecvență de eșantionare:** ca mixul, 44100, 48000, 88200 sau 96000 Hz. O valoare diferită de cea a mixului se obține prin conversie.
- **MP3**, cu FFmpeg și libmp3lame în PATH:
  - **Mod de compresie:** constant (CBR), variabil (VBR) sau mediu (ABR).
  - **Rată de biți:** 128–320 kbps la CBR, 128–256 kbps la ABR. La VBR alegi calitatea: V0, V2 sau V4.
  - **Frecvență de eșantionare:** ca mixul, 32000, 44100 sau 48000 Hz.
  - **Joint stereo:** pornit sau oprit. La 320 kbps, o oră ocupă circa 144 MB, fără limită de durată.
- Valorile inițiale sunt WAV, PCM pe 16 biți, ca mixul, circa 690 MB pe oră la 48 kHz. La limita de 4 GB a formatului WAV,
  după circa 6 ore, înregistrarea se oprește singură. La 32 de biți și 96 kHz limita vine după circa 1,5 ore.
- Pauzele rămân în fișier ca liniște.
- La închiderea ferestrei, înregistrarea se încheie corect. După o închidere forțată, un fișier WAV se deschide, dar ultimele secunde se pot pierde.
  La MP3, FFmpeg încheie singur fișierul.
- Dacă discul se umple, înregistrarea se oprește cu un mesaj, iar partea scrisă se păstrează. Muzica nu se oprește.

## Extensii desktop

1. Deschide **Setări → Extensii**. Apasă rândul Set Check, verifică permisiunile,
   apoi apasă **Permite și activează**.
2. Deschide fila **Extensii** din panoul din dreapta bibliotecii. Rulează **Rezumat bibliotecă** sau **Compară tempo** după detectarea BPM pe ambele deck-uri.
   Comenzile folosesc datele din momentul apăsării și lasă redarea neschimbată.
3. Pentru a testa instalarea, alege **Instalează din director** și selectează examples/beat-clock.
   Activează Beat Clock și apasă **Calculează duratele** în fila Extensii.
4. **Jurnal de set** notează piesele redate cel puțin 30 de secunde și le salvează ca text sau CSV. Rulează în fundal cât este activată.
5. **Potriviri** caută, la cerere, piese locale în ±6% tempo și cu tonalitate compatibilă. Cele fără tonalitate apar la final. Pentru propuneri continue, cu motive, folosește fila **Ce urmează**.
   Butoanele A, B și + încarcă piesa sau o adaugă în Sidelist. Intervalul și pragul de timp se schimbă din Setări → Extensii.
6. **Auto-Crossfader** mută crossfaderul lin spre A sau B: rapid, lent sau într-un număr de bătăi. Duratele se schimbă din
   Setări → Extensii. Orice atingere a crossfaderului oprește mișcarea. Tasta fiecărei comenzi se alege în
   Setări → Controlere, la grupul Extensii, iar butonul MIDI în Controler MIDI.
7. Redeschide aplicația pentru a verifica păstrarea activării. Dezinstalarea elimină doar copia
   importată. Extensia inclusă poate fi dezactivată.

Extensiile sunt disponibile doar în Electron. Aplicația păstrează copiile instalate și aprobările în
extensions.sqlite în directorul userData. Activează doar cod de încredere. Fiecare extensie
rulează într-un proces separat, cu datele din permisiunile ei. Butoanele din rezultate aparțin aplicației și acționează doar când le apeși.
Mixerul se poate mișca doar ca răspuns la o comandă a ta. Cel mult trei extensii pot rula în fundal.
Dacă una se blochează, este oprită, iar panoul oferă **Repornește**. Documentația pentru dezvoltare
este în packages/extension-sdk/README.md.

## Biblioteca desktop

Ratingul, etichetele colorate, samplerele și playlisturile inteligente sunt descrise în [docs/biblioteca.md](biblioteca.md).

Electron salvează catalogul, playlisturile, miniaturile și cele opt repere Hot Cue în
**deckforge.sqlite** din directorul de date al aplicației (Electron userData).
Baza se creează automat la prima pornire. Importă din nou piesele folosite în 0.5.0,
deoarece versiunea respectivă nu scria biblioteca pe disc. Fișierele audio rămân la locația originală.
Dacă ai mutat un fișier, folosește „Localizează fișierul” pentru a păstra legăturile existente.
Pentru backup, închide aplicația înainte să copiezi baza și păstrează separat piesele.
La pornire, cel mult o dată pe zi, aplicația actualizează și copia **deckforge.backup.sqlite** din același director. Copia dinainte rămâne în **deckforge.backup-2.sqlite**.
Când o versiune nouă schimbă baza, o păstrează întâi pe cea veche în **deckforge.before-update.sqlite**.
Dacă baza este deteriorată, poți restaura copia sau începe o bibliotecă nouă. Fișierul deteriorat se păstrează.
Notele, profilurile de taste, legăturile MIDI, samplerele și opțiunile se copiază în aceeași bază, deci intră în copia de siguranță zilnică. Dacă lipsesc la pornire, revin de acolo.

1. Adaugă un director. Lista este disponibilă în timpul indexării.
2. Caută după titlu, fișier, artist sau album. FFprobe citește etichetele și durata, iar FFmpeg
   creează miniaturi JPEG din coperțile incluse. Ambele utilitare trebuie să fie în PATH pentru toate informațiile.
3. Creează un playlist cu butonul **+** de lângă lista de playlisturi. Din „Toate piesele”, alege playlistul în meniul
   „⋯” al fiecărei piese. Piesele apar în ordinea adăugării.
4. Importul din Rekordbox, Serato și Traktor, exportul către Rekordbox, redenumirea, ștergerea, importul și exportul M3U sunt în meniul **⋯** de lângă lista de playlisturi
   și la clic dreapta pe playlist, în Explorer. Într-un playlist, scoți piese folosind minus.
   Aceste operații nu modifică fișierele audio.
5. Încarcă o piesă, setează un Hot Cue și repornește aplicația. Reîncarcă piesa din listă
   pentru a folosi reperul. Poziția deck-urilor și butonul CUE simplu rămân temporare.

Versiunea HTML autonomă nu are acces la SQLite, playlisturi sau extragerea metadatelor.
Piesele și reperele ei rămân disponibile doar până la închiderea sau reîncărcarea paginii.

## Efecte audio

Fiecare deck are o bară FX lângă platan. Apasă numele efectului pentru a deschide panoul,
alege un efect și apasă butonul de alimentare de lângă nume. Apasă din nou numele
pentru a reveni la platan fără a opri efectul. Pentru al doilea efect, selectează-l și apasă
butonul de alimentare. Efectele pornite sunt subliniate. Numărul din bara FX arată câte sunt pornite.

| Efect | Reglaj |
| --- | --- |
| Echo | Repetări atenuate la ¼, ½, ¾, 1, 1½ sau 2 bătăi. Urmărește BPM-ul efectiv și folosește 120 BPM până la detectare. |
| Delay | O repetare la un interval fix de 40–1200 ms. |
| Reverb | Reverberație stereo cu durată de 2,2 secunde. Tonul reglează frecvențele înalte din reverberație. |
| Flanger | Întârziere foarte scurtă, modulată la 0,05–2 Hz. Încearcă MIX la 50%. |

- MIX reglează fiecare efect în paralel. Cu Echo la 30% și Reverb la 20%, rămâne 50% semnal direct.
  De la 100% cumulat, semnalul direct dispare, iar ponderile efectelor se normalizează proporțional.
- Dublu clic pe glisor restabilește valoarea implicită. Săgeata circulară resetează ambele reglaje ale efectului.
- Schimbarea piesei oprește efectul și golește memoria lui audio. Reglajele rămân pe deck în sesiunea curentă.
- Semnalul de scratch și piesa trec prin EQ, filtru și FX, apoi prin volumul canalului și crossfader.
  Pentru verificare pornește A și B, activează Echo pe A și mută crossfaderul pe B. Pe B nu trebuie să se audă ecoul de pe A.

## Pad-uri și filtre

- **Propune Hot Cue**, butonul din dreapta modurilor, pune propuneri pe pad-urile goale: prima bătaie, intrarea completă, începutul pauzei, revenirea și începutul ieșirii. Apasă un pad ca să păstrezi propunerea, Shift + clic ca să o respingi, ✓ ca să le păstrezi pe toate. Nimic nu se salvează înainte.
- Pe forma de undă a deck-ului, o linie arată secțiunile fără bas plin: intrarea și ieșirea în gri, pauzele în culoarea CUE. Se bazează pe bas, deci nu deosebesc strofa de refren.
- HOT CUE oferă opt repere per piesă, comune ambelor deck-uri în sesiunea curentă.
  Prima apăsare salvează poziția, următoarea pornește redarea de acolo. Shift + clic șterge.
  Scurtăturile implicite pentru A sunt 1–8 pe rândul de sus, iar pentru B sunt Q W E R T Y U I.
  Shift + tastă sau Shift + clic șterge. **Anulează ștergerea** sau Ctrl+Z aduce reperul înapoi, până la 20 de repere, cât aplicația este deschisă. Tastele comandă Hot Cue și când panoul arată LOOP, ROLL sau JUMP.
- LOOP oferă 1, 2, 4, 8 sau 16 bătăi pe baza tempoului estimat.
  Apasă din nou lungimea activă sau EXIT ca să continui redarea normală.
  IN marchează începutul și OUT închide o buclă de minimum 0,12 s, chiar fără BPM.
  O buclă dezactivează repetarea integrală. Stop, pornirea SYNC, saltul la un Hot Cue și
  navigarea în afara selecției închid bucla. Intervalul apare pe forma de undă a deck-ului.
- Bucla se repetă din memoria deck-ului, exact la eșantion, fără pauză la îmbinare. Memoria ține 20 de secunde de redare pe deck.
  Dacă bucla începe într-un loc care tocmai nu a fost redat, prima îmbinare se face printr-un salt, iar următoarele din memorie.
  La fel după o schimbare de tempo, după un salt în buclă și la buclele mai lungi de 20 de secunde. În **dist/NOCTACT.html** buclele folosesc doar salturi.
- **SLIP**, sub pad-urile LOOP, face ca piesa să continue de unde ar fi ajuns fără buclă, când ieși cu EXIT, cu lungimea activă sau cu ×.
  Se reține separat pentru fiecare deck și se poate lega de o tastă sau de un buton MIDI. Un Hot Cue, STOP sau o navigare duc direct la locul ales.
  Dacă piesa s-ar fi terminat între timp, redarea continuă din buclă.
- ROLL repetă un fragment de la 1/16 până la 4 bătăi cât ții pad-ul apăsat. Piesa merge mai departe dedesubt,
  iar la eliberare continuă de unde ar fi ajuns. Repetiția începe la următoarea diviziune a grilei, deci un pad lung poate intra cu întârziere.
  Merge și la piesele de pe servere și nu are nevoie de repoziționare în fișier.
- JUMP sare înapoi sau înainte cu 1, 4, 8 sau 16 bătăi. O buclă activă se mută odată cu piesa. Aproape de capete sare cât încape.
- ROLL și JUMP cer BPM cunoscut. Nu au taste implicite: le poți atribui în **Setări → Controlere**, pentru tastatură sau MIDI.
- FILTER pe fiecare canal reduce înaltele spre stânga și basul spre dreapta.
  Dublu clic îl readuce în poziția neutră. Se aplică și sunetului de scratch.

## Cuantizare

Butonul **Q**, de lângă **Grilă**, este pornit implicit și este valabil pentru ambele deck-uri. Are efect doar la piesele cu BPM cunoscut.

- Hot Cue, CUE, IN și OUT se așază pe cea mai apropiată bătaie. IN și OUT dau astfel o buclă de bătăi întregi.
- Un salt la Hot Cue sau CUE în timpul redării păstrează locul din bătaie, deci ajunge la cel mult o jumătate de bătaie de reper. Pe pauză, saltul este exact.
- Dacă SYNC leagă deck-urile, contează bătaia celuilalt deck.
- Reperele puse înainte nu se mută. Comanda se poate lega de o tastă sau de un buton MIDI, din **Setări → Controlere → Mixer**.

## Importul directoarelor

Trage un director sau mai multe pe bibliotecă ori folosește butonul „Director”.
Aplicația citește subdirectoarele în loturi și afișează progresul. La plasarea pe un deck
se încarcă și prima piesă găsită. Folosește zona bibliotecii pentru a păstra piesele în curs.
Lista se derulează continuu, oricât de multe piese are. Căutarea include toate rezultatele.
Filtrarea verifică extensiile MP3, WAV, FLAC, OGG, M4A, AAC, Opus, OGA și WebM.
Compatibilitatea codecului se confirmă la redare. În Electron, reimportul aceleiași căi actualizează intrarea existentă.
Versiunea HTML identifică duplicatele după nume, dimensiune și data modificării.

## BPM, SYNC și scratch

- Pentru piese cu puls regulat, tempoul se estimează din atacurile formei de undă, iar grila de beat se potrivește pe toată piesa.
  Intervalul urmărit este aproximativ 60–180 BPM. Piesele cu tempo variabil primesc o singură valoare medie.
- Grila se așază pe kick, chiar dacă între bătăi se aude un bas sau un clap mai puternic.
- Dacă BPM-ul apare la jumătate sau dublu, apasă ×2 sau ÷2 lângă SYNC. În Electron, alegerea se salvează cu piesa locală.
  Pentru Jellyfin și versiunea HTML rămâne valabilă până la închidere.
- Liniile albe de pe formele de undă arată grila de beat. Dacă nu cad pe bătăi, apasă **Grilă** și alege deck-ul:
  - **TAP:** bate ritmul de cel puțin 4 ori în timpul redării. Forma de undă ajută la găsirea valorii exacte.
  - **BPM:** scrie valoarea. Bătaia cea mai apropiată de poziția de redare rămâne pe loc.
  - **Bătaie aici** mută grila la poziția de redare. Trage forma de undă sau folosește săgețile pentru ajustări de 10 ms, respectiv 1 ms cu Shift.
  - **Măsură aici:** bătaia cea mai apropiată de poziția de redare devine prima din măsură.
  - **Automat** renunță la corecții, inclusiv la ÷2 și ×2. Cu SYNC pornit, piesele se realiniază singure după o corecție.
  Corecțiile se salvează pentru piesele locale în Electron. Grila are tempo constant și măsuri de patru bătăi.
- Linia mai lată arată prima bătaie a măsurii. Se deduce din locurile unde piesa își schimbă structura, de exemplu la break sau la drop, și din locurile unde se schimbă basul și acordurile.
  Dacă indiciile nu se potrivesc, măsura rămâne nemarcată și o poți alege cu **Măsură aici**. SYNC pornit manual potrivește doar bătăile.
- Lista afișează același BPM ca deck-ul. După analiza pe deck, valoarea măsurată o înlocuiește pe cea din etichetă.
  Dacă diferă, eticheta rămâne vizibilă în panoul Metadate. O piesă neîncărcată încă arată eticheta sau estimarea de la import.
- **SYNC continuu:** apasă SYNC pe deck-ul care trebuie să îl urmeze pe celălalt. Butonul rămâne aprins până îl apeși din nou.
  - Tempoul și bătăile se păstrează aliniate, în limita ±16%, inclusiv între 87 și 174 BPM. Cu un interval de tempo mai larg pe deck-ul care urmează, limita crește odată cu el. Dacă schimbi tempoul celuilalt deck, acesta îl urmează.
  - Un singur deck poate urma. SYNC pornit pe unul îl oprește pe celălalt.
  - Redarea, CUE și Hot Cue pornesc pe cea mai apropiată bătaie potrivită, deci pot intra cu cel mult o jumătate de bătaie mai devreme sau mai târziu.
  - Se oprește când miști tempoul de mână sau când încarci altă piesă pe celălalt deck în timpul redării. Tempoul auzit rămâne neschimbat.
  - Un decalaj făcut din jog se păstrează. Buclele manuale și cele sub o bătaie nu sunt corectate.
  - Cu tempo schimbat și **KEY** aprins, bătăile se pot muta cu cel mult circa 9 ms, pentru că tonalitatea se corectează prin mici suprapuneri de sunet. Cu KEY stins sau la tempo neschimbat, alinierea este de câteva milisecunde.
- **KEY (key lock)** păstrează tonalitatea la orice tempo și este aprins implicit. Stins, tonalitatea urcă și coboară odată cu tempoul, ca la vinil:
  cam un semiton la 6%. Titlul butonului arată diferența, iar filtrul de piese compatibile folosește tonalitatea auzită.
- **Intervalul de tempo** se schimbă din butonul de lângă glisor: ±6, ±10, ±16, ±25 sau ±50%. Un interval mic face glisorul mai fin.
  Schimbarea lui nu modifică tempoul curent, deci sunt oferite doar intervalele care îl cuprind. Dublu clic pe glisor revine la 0%.
- KEY și intervalul se rețin separat pentru fiecare deck. Se pot lega de o tastă sau de un buton MIDI din **Setări → Controlere**.
- **SCRATCH** este pornit implicit: rotește platanul cu mouse-ul, înainte sau înapoi, și auzi piesa. La eliberare revine redarea, dacă era activă.
  Stins, platanul mută piesa fără sunet. Alegerea se reține separat pentru fiecare deck.
- Merge cu piese locale și de pe servere, în primele 90 de minute ale piesei. La o piesă de pe server neanalizată, sunetul pornește după ce începe decodarea, la prima atingere.
- Sunetul este mono, la 24 kHz, și trece prin EQ, efecte și mixer. Piesa decodată stă într-un fișier temporar, circa 2,9 MB pe minut, șters la schimbarea piesei.
  În versiunea HTML limita este de 64 MiB și 10 minute.

## Forme de undă și resurse

Culorile arată frecvențele: roșu pentru bas, verde pentru medii, albastru pentru înalte, plus amestecurile dintre ele. Se opresc din **Setări → Generale**.
Formele suprapuse păstrează culoarea deck-ului, ca să se poată deosebi.

- Clic sau glisare pe miniatura dintre timpii fiecărei piese pentru navigare. Linia galbenă indică reperul CUE.
- Afișajul comun aliniază pozițiile curente la centru și ține cont de tempo. Butoanele din dreapta comută între suprapunere și două rânduri și între 4, 8 și 16 secunde. Fiecare diviziune reprezintă o secundă de redare. Alinierea vizuală nu sincronizează automat bătăile.
- În Electron, FFmpeg din PATH citește piesa locală în flux, cu maximum 256 KiB pentru anvelopa finală pe deck. Analiza se anulează la schimbarea piesei. Forma de undă se păstrează pentru ultimele 1000 de piese, deci apare imediat la următoarea încărcare. FFmpeg este opțional.
- În browser sau dacă analiza externă eșuează, Web Audio decodează temporar câte o piesă, până la 64 MiB și 10 minute. Memoria temporară poate depăși dimensiunea fișierului. Piesele peste prag rămân redabile fără grafic.
- CPU și RAM se actualizează la două secunde în Electron. Totalul memoriei rezidente include pagini partajate care pot fi numărate de mai multe ori. Procesul extern FFmpeg nu intră în total.
- Pentru verificare manuală, încarcă două FLAC, modifică tempo pe B, schimbă modul de afișare, rotește platanul A și schimbă piesa în cursul analizei. Verifică dacă B continuă să redea.

## Dezvoltare locală

Deschide directorul DeckForge în VS Code. Folosește Node 22.13+ și npm.
Dependențele web sunt instalate în workspace. Pentru o copie curată rulează npm ci.

| Comandă | Rezultat |
| --- | --- |
| npm run dev | Vite pe interfața locală |
| npm run audit:size | Audit independent de Git |
| npm test | Teste Node, inclusiv motor cu API audio simulat |
| npm run build | Audit, teste, TypeScript, bundle și HTML autonom |
| npm run desktop:setup | Actualizare opțională Electron cu acces la internet |
| npm run site | Reface consola de browser din pagina de prezentare |
| npm start | Compilează și deschide fereastra Electron. Testele rulează cu npm run build |

## Module

- apps/desktop conține procesul principal Electron pentru Windows și Linux.
- packages/audio gestionează două surse media, EQ, niveluri și crossfader cu putere constantă.
- packages/sources gestionează importul local. packages/ui conține consola React.
- tools conține auditul și generatorul HTML. dist este regenerat la fiecare build.
- packages/extension-host gestionează procesele, manifestele și permisiunile. packages/extension-client descrie starea deck-urilor, trimite evenimentele și afișează setările și rezultatele. packages/extension-sdk descrie API-ul.
- packages/recording preia mixul din motor și conține butonul REC. apps/desktop/tape.cjs creează fișierul, packages/recording/session.cjs conduce scrierea, iar wavFile.cjs și mp3File.cjs codează.
- apps/android conține partea Java a aplicației pentru tabletă, iar packages/android leagă interfața de ea. Biblioteca este cea din apps/desktop, rulată peste SQLite din Android.
- packages/session salvează și restaurează sesiunea. Reține doar referințe la piese, în localStorage.
- packages/connections rulează extensiile de tip conexiune: conturi, rețea, secrete, flux audio și interfață. extensions/jellyfin și extensions/plex descriu serviciile.
- apps/desktop/connections.cjs înregistrează sursele incluse și păstrează fiecare cont în fișierul lui.

## Audit de dimensiune a fișierelor — clichetul anti-monolit

Limita inițială este de 200 de linii fizice și 12 KiB per fișier de cod sau configurație verificat.
Auditul recursiv exclude dependențele, rezultatele generate, documentația și lockfile-urile.
La rădăcina proiectului, auditul ignoră și resursele de lucru din `.agents/`, `.claude/skills/`
și `skills-lock.json`. Fișierele temei din `packages/ui/` rămân verificate.
Lista exactă de extensii este în tools/audit.mjs. Orice depășire blochează build-ul.
tools/limits.json pornește gol. Pentru o excepție existentă de peste 200 de linii,
o verificare reușită memorează dimensiunea redusă. Sub prag excepția dispare.
Fără Git, acest fișier local este singura evidență a excepțiilor. Include-l în copiile de siguranță.

## Instalatoare

- `npm run pack:linux` face `.AppImage`, `.deb` și `.rpm`. `npm run pack:windows` face instalatorul `.exe`. Rezultatul ajunge în `release/`.
- Ambele comenzi rulează întâi toate verificările. Prima rulare descarcă Electron și uneltele de împachetare. Pe Linux, instalatorul Windows cere Wine.
- **Linux:** se folosește FFmpeg din sistem, recomandat de pachetele `.deb` și `.rpm`. Pentru AppImage îl instalezi separat.
- **Windows:** instalatorul conține FFmpeg 8.1 (BtbN, LGPL), cu licența în `resources/ffmpeg/LICENSE.txt`.
- **Wine:** instalatorul caută direct aplicația pornită, pentru că PowerShell din Wine răspunde mereu că rulează ([installer.nsh](../tools/package/installer.nsh)). Peste o versiune până la 0.34.0, pornește-l cu `WINEDLLOVERRIDES="powershell.exe=d"`. Pe Linux este preferabil pachetul nativ.
- Instalatoarele nu sunt semnate, deci Windows afișează un avertisment SmartScreen.
- Biblioteca și setările rămân în același director ca la pornirea din surse și nu se șterg la dezinstalare.

## Aplicația pentru tablete Android

- **Cerințe:** Android 11 sau mai nou, o tabletă de la circa 10 inch, ținută orizontal. Actualizează **Android System WebView** din magazin: înainte de versiunea 152, piesele MP3 se pot auzi cu până la 26 ms în afara ritmului.
- **Instalare:** copiază APK-ul pe tabletă, deschide-l și permite instalarea din surse necunoscute.
- **Muzica:** apasă **Adaugă muzica** și permite accesul. NOCTACT ia piesele pe care le cunoaște deja Android. Apasă din nou după ce copiezi piese noi.
- **BPM și tonalitate:** se caută în fundal, după ce adaugi muzica, din cel mult 90 s ale fiecărei piese. În listă vezi câte au rămas. Cât timp cântă un deck, analiza merge mai încet, ca să nu încurce sunetul. Dacă închizi aplicația, continuă la pornirea următoare.
- **Pe deck** piesa este ascultată întreagă, iar valoarea se corectează. Piesele peste 10 minute sau 64 MiB nu primesc această a doua analiză, deci nici formă de undă.
- **Etichetele** BPM și Key scrise în fișiere se citesc ca pe calculator, din MP3, WAV, FLAC, OGG, Opus și M4A. Au prioritate față de estimare.
  Piesele adăugate înainte de 0.45.3 le primesc singure, la prima pornire.
- **Selecția textului** este oprită, ca o apăsare lungă să nu deschidă meniul de copiere. În câmpurile de scris rămâne pornită.
- **Atingere:** pe ecrane tactile butoanele de pe deck-uri și din mixer sunt mai mari, iar consola este mai înaltă. Butoanele rotative răspund și în spațiul liber de lângă ele.
- **Mai multe degete:** poți mișca două fadere deodată sau apăsa un buton cât ții platanul ori crossfaderul.
- **Tempo** se mută doar prin tragere, ca o atingere din greșeală să nu îl schimbe. Dublu tap revine la 0%.
- **Jellyfin și Plex** sunt în **Setări**, fiecare cu pagina lui. Pentru Plex, autentificarea se deschide în browser; după ea, revino în NOCTACT.
- **Piesele de pe servere** se descarcă întregi, o singură dată, și sunt analizate mereu. Ultimele 12 se păstrează temporar și se șterg la deconectare. HTTP este permis doar pentru adrese din rețeaua de acasă.
- **Certificate proprii:** un server HTTPS trebuie să aibă un certificat recunoscut de Android. Certificatele instalate de utilizator nu sunt acceptate.
- **Controlere MIDI:** conectează-le prin USB, la nevoie cu un adaptor OTG, și leagă-le din **Setări → Controlere → Controler MIDI**, ca pe calculator. Un controler care consumă mult cere un hub cu alimentare proprie. Bluetooth MIDI nu este inclus.
- **Playlisturi M3U:** se importă și se exportă din meniul **⋯**, ca pe calculator. Android îți arată fereastra lui de fișiere. Salvează playlistul în directorul cu muzica, ca să îl poți muta împreună cu piesele.
- **REC** salvează în `Music/NOCTACT`, ca WAV sau MP3. Tipul se alege din **Setări → Audio**. MP3 are modurile constant și variabil, nu cere FFmpeg și folosește mereu Joint stereo. După o închidere forțată, fișierul se deschide, dar ultimele secunde se pot pierde.
- **Probă pentru căști:** din **Setări → Audio** afli dacă dispozitivul poate reda în două locuri deodată. Fiecare ieșire redă alt număr de note. Alege ce auzi și apasă **Copiază rezultatul**. Preascultarea separată nu există încă.
- **Lipsesc deocamdată:** ieșirea separată de căști, extensiile și schimbul cu Rekordbox, Traktor și Serato.

`npm run pack:android` face APK-ul, fără Gradle. Cere `ANDROID_HOME` și Java 17 sau mai nou. La prima rulare creează cheia de semnare `~/.config/noctact/android.p12` și fișierul ei `.password`. Păstrează o copie a amândurora: fără ele nu se mai pot face actualizări. Altă cheie se alege cu `NOCTACT_KEYSTORE`.

## Copia pentru GitHub

`npm run github` copiază în `../NOCTACT-github` doar codul, testele, documentația și fonturile. Nu folosește Git și nu publică nimic.

- Un alt loc: `npm run github -- /calea/aleasă`. Doar lista: `npm run github -- --lista`.
- Se oprește dacă găsește calea directorului personal, numele de utilizator, o adresă de e-mail sau o cheie de acces.
- La o nouă rulare actualizează copia. Păstrează fișierele modificate acolo mai recent și doar enumeră ce nu mai există în proiect.
  `--suprascrie` înlocuiește și fișierele modificate.
- Numele de utilizator este acceptat doar în adresa proiectului de pe GitHub.
- Notițele de lucru, NOCTACT-Notes, pachetele și `node_modules` rămân pe dinafară. Listele sunt la începutul fișierului tools/github.mjs.

## Pagina de prezentare

Pagina este în `docs/index.html`, cu stilul și codul în `docs/assets`. Pe GitHub se publică din **Settings -> Pages -> Deploy from a branch**, ramura `main`, directorul `/docs`.
`npm run site` reface `docs/demo`, consola care merge direct în browser. Rulează-l la fiecare versiune nouă, înainte de `npm run github`.
Piesele și capturile demonstrative sunt generate pentru proiect, deci nu folosesc muzica altcuiva.
