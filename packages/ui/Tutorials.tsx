import { useContext } from 'react'
import { Keymap } from '../keyboard/useKeys'
import { shortcut } from '../keyboard/layout'
import { onDevice } from '../sources/device'
import { pieces, tr } from '../language/translate.mjs'
import { InstallGuide, MakerGuides } from '../extension-client/Guides'

export function Tutorials() {
  const layout = useContext(Keymap)
  const key = (action:string)=><kbd key={action}>{shortcut(layout,action)||tr('Neatribuită')}</kbd>
  return <div className="tutorials">
    <p>{tr('Aceste ghiduri folosesc tastele profilului activ. Închide Setările ca să le încerci.')}</p>
    <details open>
      <summary>{tr('Încarcă o piesă din bibliotecă')}</summary>
      <ol>
        <li>{tr('Apasă Director și alege folderul cu muzică.')}</li>
        <li>{pieces('Selectează un rând cu mouse-ul sau cu {a} și {b}. După o căutare, Enter selectează primul rezultat.',{a:key('Lprev'),b:key('Lnext')})}</li>
        <li>{pieces('Încarcă piesa pe A cu {a} sau pe B cu {b}.',{a:key('Aload'),b:key('Bload')})}</li>
      </ol>
    </details>
    <details>
      <summary>{tr('Combină o piesă locală cu una din Jellyfin')}</summary>
      <ol>
        <li>{tr('În NOCTACT, încarcă o piesă locală pe A. Deschide Setări -> Jellyfin.')}</li>
        <li>{tr('Introdu adresa serverului și datele contului. Bifează analiza dacă vrei forma de undă și BPM. Contul rămâne conectat la următoarea pornire.')}</li>
        <li>{tr('Închide Setările și alege Explorer -> Jellyfin.')}</li>
        <li>{pieces('Caută piesa, așteaptă rezultatele și apasă Enter, apoi {a} pentru B.',{a:key('Bload')})}</li>
        <li>{tr('Revino la Toate piesele pentru fișierele locale. Conexiunea rămâne activă.')}</li>
      </ol>
    </details>
    <details>
      <summary>{tr('Adaugă Plex sau mai multe servere')}</summary>
      <ol>
        <li>{onDevice() ? tr('Pentru Plex, deschide Setări -> Plex.') : tr('Pentru Plex, deschide Setări -> Extensii și apasă „Permite și activează”, apoi „Conectează un server”.')}</li>
        <li>{tr('Lasă adresa goală, apasă „Conectează-te” și autentifică-te în pagina deschisă în browser.')}</li>
        <li>{tr('Pentru încă un server, Jellyfin sau Plex, deschide pagina serviciului din Setări și apasă „Adaugă alt server”.')}</li>
        <li>{tr('Alege serverul din Explorer. Poți avea pe A și pe B piese de pe servere diferite.')}</li>
      </ol>
    </details>
    <details>
      <summary>{tr('Fă o tranziție între două piese')}</summary>
      <ol>
        <li>{pieces('Redu volumul master, încarcă două piese și mută crossfaderul spre A cu {a}.',{a:key('Mleft')})}</li>
        <li>{pieces('Pornește A cu {a} și B cu {b}. Potrivește B cu {c}. Ține {d} pentru a trece treptat spre B.',{a:key('Aplay'),b:key('Bplay'),c:key('Bsync'),d:key('Mright')})}</li>
        <li>{pieces('Revino în centru cu {a}. Reglează pasul în Generale.',{a:key('Mcenter')})}</li>
      </ol>
    </details>
    <details>
      <summary>{tr('Ascultă următoarea piesă în căști')}</summary>
      <ol>
        <li>{tr('În aplicația desktop, deschide Setări -> Audio. Alege ieșiri diferite pentru Boxe și Căști, apoi verifică-le cu Probă.')}</li>
        <li>{pieces('Închide crossfaderul sau volumul pentru B, pornește piesa și apasă {a}. Pentru A folosește {b}.',{a:key('Bpfl'),b:key('Apfl')})}</li>
        <li>{tr('Mută CUE-MIX spre mijloc ca să auzi în căști și mixul. Potrivește ritmul după el, pentru că boxele pot avea altă întârziere.')}</li>
      </ol>
    </details>
    <details>
      <summary>{tr('Leagă un controler MIDI')}</summary>
      <ol>
        <li>{tr('Conectează controlerul prin USB și deschide Setări -> Controlere -> Controler MIDI.')}</li>
        <li>{tr('Alege grupul, de exemplu Deck A, și apasă Învață lângă o comandă. Apoi mișcă sau apasă comanda fizică.')}</li>
        <li>{tr('Dacă un fader pare că nu răspunde, plimbă-l pe toată cursa. Preia comanda când trece prin poziția din aplicație.')}</li>
        <li>{tr('Dacă sensul este greșit, bifează Invers.')}</li>
        <li>{tr('Pentru scratch, leagă Jog · rotire și Jog · atingere, apoi pornește SCRATCH pe deck. Schimbă Pași pe tură până când platanul de pe ecran se rotește cât jogul.')}</li>
      </ol>
    </details>
    <details>
      <summary>{tr('Corectează grila de beat')}</summary>
      <ol>
        <li>{tr('Pornește piesa și apasă Grilă, în dreapta formelor de undă. Liniile albe trebuie să cadă pe bătăi.')}</li>
        <li>{tr('Dacă BPM-ul este greșit, bate ritmul pe TAP de cel puțin 4 ori sau scrie valoarea.')}</li>
        <li>{tr('Dacă liniile sunt decalate, trage forma de undă sau folosește săgețile. Cu Shift, pasul este de 1 ms.')}</li>
        <li>{tr('Cu SYNC pornit, piesele se realiniază singure după corecție. Automat revine la grila detectată.')}</li>
      </ol>
    </details>
    <details>
      <summary>{tr('Pregătește un playlist')}</summary>
      <ol>
        <li>{tr('În Toate piesele, selectează mai multe rânduri cu Ctrl + clic sau Shift + clic.')}</li>
        <li>{tr('Apasă Playlist și eliminare, apoi Playlist nou… Dacă playlistul există, trage selecția peste el, în Explorer.')}</li>
        <li>{tr('Deschide playlistul și trage rândurile în ordinea dorită. Din tastatură, folosește Alt + săgeți.')}</li>
        <li>{tr('Meniul ⋯ de lângă lista de playlisturi sau clic dreapta pe un playlist, în Explorer, redenumește, șterge, importă și exportă M3U.')}</li>
      </ol>
    </details>
    <details>
      <summary>{tr('Fă tranziții automate')}</summary>
      <ol>
        <li>{tr('Deschide Setări -> Extensii și activează Auto-Crossfader. Alege durata pentru Rapid, Lent și Pe ritm.')}</li>
        <li>{tr('În Setări -> Controlere, alege o tastă liberă și o comandă din grupul Extensii. Salvează profilul.')}</li>
        <li>{tr('Cu ambele piese pornite, apasă tasta. Crossfaderul pleacă din poziția lui de acum.')}</li>
        <li>{tr('Pentru a prelua controlul, atinge crossfaderul sau folosește tastele lui.')}</li>
      </ol>
    </details>
    <details>
      <summary>{tr('Lasă AutoMix să ducă setul')}</summary>
      <ol>
        <li>{tr('Adaugă piese în Sidelist cu + din tabel și pune-le în ordine.')}</li>
        <li>{tr('Pornește o piesă și apasă AutoMix, în partea de sus. Lungimea tranziției se alege în fila Automatisme din dreapta bibliotecii.')}</li>
        <li>{tr('Apasă Treci acum când vrei piesa următoare mai devreme. Pentru o tastă sau un buton MIDI, caută AutoMix în Setări → Controlere.')}</li>
        <li>{tr('Atinge crossfaderul în timpul unei tranziții ca să mixezi din nou singur.')}</li>
      </ol>
    </details>
    <details>
      <summary>{tr('Ține un jurnal al setului')}</summary>
      <ol>
        <li>{tr('În aplicația desktop, deschide Setări -> Extensii. Verifică permisiunile pentru Jurnal de set și apasă Permite și activează.')}</li>
        <li>{tr('Mixează normal. Piesele redate cel puțin 30 de secunde apar cu ora de pornire în panoul din dreapta bibliotecii, fila Extensii.')}</li>
        <li>{tr('Apasă Salvează ca text sau Salvează CSV înainte de a închide aplicația, pentru că lista se golește.')}</li>
        <li>{tr('Pentru idei de piesă următoare, deschide fila „Ce urmează”. Încarci o propunere cu A sau B ori o pui în Sidelist cu +.')}</li>
      </ol>
    </details>
    <details>
      <summary>{tr('Continuă de unde ai rămas')}</summary>
      <ol>
        <li>{tr('Închide aplicația când vrei. Deck-urile, Sidelist, samplerele și volumele se salvează singure.')}</li>
        <li>{tr('La pornire, piesele revin în pauză la poziția lor. Cele din Jellyfin apar după conectare.')}</li>
        <li>{tr('Pentru mai multe piese vizibile, trage în sus bara dintre console și listă. Dublu clic revine la automat.')}</li>
        <li>{tr('Ca să începi mereu cu deck-urile goale, oprește Restaurează sesiunea la pornire din Generale.')}</li>
      </ol>
    </details>
    <details>
      <summary>{tr('Configurează efectele pentru un playlist')}</summary>
      <ol>
        <li>{tr('În aplicația desktop, selectează playlistul, apoi deschide Setări -> Controlere.')}</li>
        <li>{tr('Alege profilul playlistului. Apasă o tastă pe schiță și alege A · FX · Echo. Repetă cu altă tastă pentru Reverb și salvează profilul.')}</li>
        <li>{tr('Cu o piesă încărcată pe A, apasă ambele taste pe rând. Apasă din nou pentru dezactivare.')}</li>
      </ol>
    </details>
    <InstallGuide/>
    <MakerGuides/>
    <details>
      <summary>{tr('Adaugă o limbă nouă')}</summary>
      <ol>
        <li>{tr('Deschide Setări -> Extensii și apasă Model pentru traducători. Alege unde se salvează fișierele.')}</li>
        <li>{tr('Completează texts.json, cu english.json alături ca ghid. În manifest.json schimbă limba, numele și identificatorul.')}</li>
        <li>{tr('Apasă Instalează din director și alege directorul cu fișierele completate.')}</li>
        <li>{tr('Apasă Folosește limba. Textele necompletate apar în română.')}</li>
      </ol>
    </details>
  </div>
}
