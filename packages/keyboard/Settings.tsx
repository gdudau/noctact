import { useEffect, useRef, useState } from 'react'
import { Settings2, BookOpen, Puzzle, Keyboard, Server, Headphones, X, Settings as Gear } from 'lucide-react'
import type { useOptions } from '../ui/options'
import { Extensions } from '../ui/Extensions'
import { Tutorials } from '../ui/Tutorials'
import { Preferences } from '../ui/Preferences'
import { AudioSettings } from '../ui/AudioSettings'
import { Recordings } from '../recording/Recordings'
import type { Outputs } from '../ui/useOutputs'
import { ConnectionSettings } from '../connections/Connection'
import type { Session } from '../connections/store'
import { Controllers, type Controls } from './Controllers'
import { MidiSettings } from '../midi/MidiSettings'
import type { Midi } from '../midi/service'
import { tr, word } from '../language/translate.mjs'
import { version } from '../../package.json'
import './settings.css'

type Props = Omit<Controls,'close'> & {preferences:ReturnType<typeof useOptions>,
  sessions:Session[],outputs:Outputs,midi:Midi,mix:number,section?:string,open:(name?:string)=>void}
const before = [
  {name:word('Generale'),icon:Settings2},
  {name:'Audio',icon:Headphones},
]
const after = [
  {name:word('Extensii'),icon:Puzzle},
  {name:word('Tutoriale'),icon:BookOpen},
  {name:word('Controlere'),icon:Keyboard}
]

export function Settings({profiles,save,playlist,preferences,sessions,outputs,midi,mix,section,open}:Props) {
  const dialog = useRef<HTMLDialogElement>(null)
  const [last,keep] = useState(before[0].name)
  // Every service has its own page, with all its servers.
  const services = [...new Set(sessions.map(({title})=>title))]
  const pages = [...before,...services.map(name=>({name,icon:Server})),...after]
  const wanted = section??last
  const page = pages.some(({name})=>name===wanted) ? wanted : before[0].name
  const accounts = sessions.filter(({title})=>title===page)
  const [hardware,setHardware] = useState(false)
  useEffect(()=>{
    if (section && !dialog.current?.open) dialog.current?.showModal()
  },[section])
  const custom = playlist && profiles[playlist.id]
  return <>
    <button className="gear" data-custom={custom?'':undefined} title={tr('Setări')+(custom?' · '+playlist.name:'')} aria-label={tr('Setări')} onClick={()=>open(last)}><Gear size={18}/></button>
    <dialog className="settings" ref={dialog} onClose={()=>{
      keep(page)
      open()
    }} aria-label={tr('Setări')}>
      <div className="settingsBar">
        <h2>{tr('Setări')}</h2><small>NOCTACT {version}</small>
        <button aria-label={tr('Închide setările')} onClick={()=>dialog.current?.close()}><X size={18}/></button>
      </div>
      <div className="settingsBody">
        <nav aria-label={tr('Categorii de setări')}>
          {pages.map(({name,icon:Icon})=><button key={name}
            aria-current={page===name?'page':undefined} onClick={()=>open(name)}>
            <Icon size={17}/>{tr(name)}
          </button>)}
        </nav>
        <div className="settingsPane" role="region" aria-label={tr(page)}>
          {page==='Generale' && <Preferences {...preferences}/>}
          {page==='Audio' && <><AudioSettings outputs={outputs} open={!!section}/><Recordings mix={mix} taping={preferences.options.taping} change={taping=>preferences.change({taping})}/></>}
          {!!accounts.length && <ConnectionSettings key={page} accounts={accounts} analyze={preferences.options.analyze}
            setAnalyze={analyze=>preferences.change({analyze})} survey={preferences.options.survey} setSurvey={survey=>preferences.change({survey})}/>}
          {section && <div hidden={page!=='Extensii'}><Extensions visible={page==='Extensii'} sessions={sessions} open={open}
            language={preferences.options.language} choose={preferences.choose}
            theme={preferences.options.theme} wear={theme=>preferences.change({theme})}/></div>}
          {page==='Tutoriale' && <Tutorials/>}
          {section && <div hidden={page!=='Controlere'}>
            <div className="midiTabs" role="group" aria-label={tr('Tip de controler')}>
              <button aria-pressed={!hardware} onClick={()=>setHardware(false)}>{tr('Tastatură')}</button>
              <button aria-pressed={hardware} onClick={()=>setHardware(true)}>{tr('Controler MIDI')}</button>
            </div>
            <div hidden={hardware}><Controllers {...{profiles,save,playlist}} close={()=>dialog.current?.close()}/></div>
            {hardware && page==='Controlere' && <MidiSettings midi={midi}/>}
          </div>}
        </div>
      </div>
    </dialog>
  </>
}
