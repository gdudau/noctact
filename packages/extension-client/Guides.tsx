import { tr } from '../language/translate.mjs'

// Shown on the Extensions page, where the packages are installed, and among the tutorials.
export function InstallGuide() {
  return <details>
    <summary>{tr('Instalează o temă sau o extensie primită')}</summary>
    <ol>
      <li>{tr('În aplicația desktop, deschide Setări -> Extensii.')}</li>
      <li>{tr('Apasă Instalează din ZIP și alege arhiva primită sau trage arhiva peste pagina Extensii. Nu trebuie să o dezarhivezi.')}</li>
      <li>{tr('Dacă ai primit un director, apasă Instalează din director și alege directorul în care se află manifest.json. După instalare poți șterge fișierele.')}</li>
      <li>{tr('Pentru o temă, apasă Folosește tema. Mai târziu o schimbi din Setări -> Generale.')}</li>
      <li>{tr('Pentru o extensie, citește permisiunile și apasă Permite și activează doar dacă ai încredere în autor. Comenzile ei apar în dreapta bibliotecii, în fila Extensii.')}</li>
      <li>{tr('Pentru o limbă, apasă Folosește limba. Orice pachet se scoate cu Dezinstalează.')}</li>
    </ol>
  </details>
}
export function MakerGuides() {
  return <>
    <details>
      <summary>{tr('Fă o temă proprie')}</summary>
      <ol>
        <li>{tr('Deschide Setări -> Extensii și apasă Model de temă luminoasă sau Model de temă întunecată. Alege unde se salvează directorul noctact-tema.')}</li>
        <li>{tr('Schimbă id și name în manifest.json, apoi culorile din theme.json. Fișierul guide.json spune la ce folosește fiecare.')}</li>
        <li>{tr('Apasă Instalează din director, alege noctact-tema, apoi apasă Folosește tema. După fiecare modificare, instalează din nou același director.')}</li>
        <li>{tr('Ca să o dai altcuiva, arhivează directorul ca ZIP și trimite-l.')}</li>
      </ol>
    </details>
    <details>
      <summary>{tr('Încarcă o extensie făcută de tine')}</summary>
      <ol>
        <li>{tr('Deschide Setări -> Extensii și apasă Model de extensie. NOCTACT creează directorul noctact-extensie, cu un exemplu care funcționează.')}</li>
        <li>{tr('Schimbă id și name în manifest.json, apoi codul din index.js. Fișierul sdk.d.ts arată ce date și permisiuni există.')}</li>
        <li>{tr('Apasă Instalează din director și alege noctact-extensie.')}</li>
        <li>{tr('Verifică permisiunile și apasă Permite și activează. Comenzile apar în dreapta bibliotecii, în fila Extensii.')}</li>
        <li>{tr('NOCTACT păstrează o copie. După ce modifici codul, apasă Dezinstalează și instalează din nou directorul.')}</li>
        <li>{tr('Ca să o dai altcuiva, arhivează directorul ca ZIP și trimite-l.')}</li>
      </ol>
    </details>
  </>
}
