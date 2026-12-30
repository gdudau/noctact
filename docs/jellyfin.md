# Jellyfin în NOCTACT

## Conectare

1. Rulează `npm start` din DeckForge. Deschide **Setări → Jellyfin**.
2. Introdu adresa de bază, inclusiv subdirectorul dacă folosești unul. Exemplu pentru un server local pe același calculator, `http://localhost:8096`. Omiterea paginii web finale `/web/index.html` este importantă.
3. Folosește contul Jellyfin care are acces la muzica ta. Completează parola în aplicație.
4. Lasă bifat **Rămâi conectat pe acest dispozitiv** și apasă **Conectează-te**. La următoarele porniri, NOCTACT se reconectează singur.
5. Activează analiza doar dacă dorești forma de undă și estimarea BPM. Opțiunea se salvează.
6. Închide Setările și deschide catalogul din **Explorer → Jellyfin**.

### Mai multe servere

Apasă **Adaugă alt server** în **Setări → Jellyfin** și completează al doilea cont. Toate rămân conectate în același timp și fiecare apare separat în Explorer. Poți avea pe A o piesă de pe un server și pe B una de pe altul. Același server cu același utilizator nu se poate adăuga de două ori.

**Uită serverul** elimină un server din listă. Jellyfin este o extensie inclusă și activă, pe care o poți opri din **Setări → Extensii**. Conturile rămân salvate cât timp este oprită.

### Ce se salvează

- Adresa, utilizatorul și tokenul sesiunii se păstrează în `jellyfin.json`, iar pentru celelalte servere în `connection.jellyfin.n2.json` și următoarele, în directorul de date al aplicației. Parola nu se salvează.
- Tokenul este criptat cu o cheie din portofelul de parole al sistemului (KWallet, GNOME Keyring sau echivalentul din Windows și macOS). Sistemul îți poate cere să deblochezi portofelul.
- Pe Android tokenul este criptat cu o cheie din Android Keystore.
- Dacă sistemul nu oferă un portofel, conexiunea ține până la închiderea aplicației. Adresa și utilizatorul rămân completate.
- Dacă serverul este oprit, contul rămâne salvat și NOCTACT reîncearcă la 30 de secunde.
- Dacă sesiunea a expirat sau a fost revocată pe server, introdu doar parola.

Folosește HTTPS cu un certificat acceptat de sistem. Aplicația permite HTTP pentru localhost, adrese IPv4 private și loopback. HTTP transmite datele necriptat. Redirecționările sunt refuzate. Introdu direct adresa finală a serverului.

## Mixaj

Catalogul se încarcă singur pe măsură ce derulezi, iar în bară vezi câte piese sunt încărcate din total. Sortările pe care serverul nu le poate face lucrează doar cu piesele încărcate; **Încarcă mai multe piese** le aduce pe următoarele. Copertele vin de pe server. Caută pe server, așteaptă rezultatele și apasă Enter pentru a selecta prima piesă. Folosește [ pentru A și ] pentru B sau butoanele de pe rând. Mapările personalizate au prioritate.

## Filtrul de tonalitate în tot catalogul

Jellyfin nu spune tonalitatea pieselor, deci NOCTACT o află ascultându-le. Butoanele **A** și **B** din bara bibliotecii caută în toate piesele analizate de pe server, oricâte sunt încărcate în listă. Linia de jos arată câte sunt analizate din total.

Pentru tot catalogul, apasă **Analizează catalogul în fundal** în acea linie sau bifează opțiunea din **Setări → Jellyfin**. Este disponibilă pe calculator.

- Piesele sunt ascultate pe rând, iar în timp ce cântă un deck analiza lucrează cam un sfert din timp.
- Din fiecare fișier se citește prin rețea până la sfârșitul celor 90 de secunde ascultate, deci adesea cam 70%. Nimic nu se scrie pe disc.
- Se poate opri oricând și continuă de unde a rămas. Rezultatele rămân după repornire.
- BPM-ul, tonalitatea și energia apar și în lista obișnuită.

Poți schimba sursa în Explorer în timp ce asculți. „Toate piesele” afișează biblioteca locală. Pentru deconectare, pune pe pauză deck-urile Jellyfin, deschide **Setări → Jellyfin** și apasă **Deconectare**. Sesiunea se închide și pe server, iar adresa și utilizatorul rămân completate. **Uită serverul** le șterge și pe acestea.

## Limite

- Disponibil pe calculator și în aplicația Android. Versiunea HTML păstrează biblioteca locală temporară.
- Fișierul original este redat direct. Formatul trebuie să fie acceptat de Electron și serverul trebuie să permită redarea. Pentru salturi precise este necesar suportul pentru cereri HTTP Range.
- Analiza opțională deschide încă un flux prin FFmpeg pentru piesa încărcată. Nu analizează toată biblioteca. Dacă FFmpeg lipsește, redarea directă rămâne disponibilă pentru formatele acceptate.
- Piesele Jellyfin pot fi adăugate în playlisturile locale. BPM-ul, Key și energia aflate de NOCTACT se păstrează pentru orice piesă de pe server. Reperele Hot Cue ale acestor piese sunt temporare: se pierd la închidere. Varianta curentă nu modifică biblioteca de pe server.
