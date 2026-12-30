# Plex în NOCTACT

## Conectare

1. Pe Android, deschide direct **Setări → Plex**. Pe calculator, deschide **Setări → Extensii**. La Conexiuni, lângă Plex, apasă **Permite și activează**, apoi **Conectează un server**.
2. Lasă adresa goală și apasă **Conectează-te**. Se deschide pagina Plex în browser.
3. Autentifică-te acolo și revino în NOCTACT. Aplicația nu primește parola.
4. Dacă ai mai multe servere, alege unul. Pentru celelalte, apasă **Adaugă alt server** și repetă.
5. Deschide catalogul din **Explorer → Plex**.

NOCTACT încearcă întâi adresa din rețeaua locală, apoi pe cea din internet și la final releul Plex. Dacă adresa se schimbă, o caută din nou la pornire.

**Serverul nu este găsit?** Unele routere blochează adresele plex.direct. Scrie adresa serverului, de exemplu `http://192.168.1.10:32400`. Tot este nevoie de autentificarea în browser. HTTP transmite necriptat, deci folosește-l doar în rețeaua ta.

## Ce se salvează

- Adresa, numele serverului și utilizatorul, plus tokenurile Plex, criptate cu portofelul de parole al sistemului, iar pe Android cu o cheie din Android Keystore.
- **Deconectare** închide sesiunea și la Plex. **Uită serverul** șterge și datele salvate.

## Limite

- Dacă serverul are mai multe biblioteci de muzică, ele apar una după alta, fiecare sortată separat.
- Căutarea verifică titlul, artistul și albumul. Un server vechi poate căuta doar în titlu.
- Fișierul original este redat direct, fără conversie, deci formatul trebuie să fie acceptat de Electron.
- BPM și reperele sunt temporare, iar analiza funcționează ca la [Jellyfin](jellyfin.md).
- Verificat cu servicii simulate, nu cu un cont Plex real.
