import { useEffect, useRef, useState } from 'react'
import { ClipboardCopy, Volume2, VolumeX } from 'lucide-react'
import { plural, tr } from '../language/translate.mjs'
import { answers, kinds, moved, notes, pulse, report, type Place, type Trial } from './probe'
import './audio.css'

type Own = 'page'|'split'
const count = (n:number)=>plural(n,'o notă','{count} note','{count} de note')

function Row({title,hint,on,turn}:{title:string,hint:string,on:boolean,turn:()=>void}) {
  return <div className="output">
    <span><b>{title}</b><small>{hint}</small></span>
    <button aria-pressed={on} aria-label={(on ? tr('Oprește') : tr('Redă'))+' · '+title} onClick={turn}>
      {on ? <VolumeX size={15}/> : <Volume2 size={15}/>}{on ? tr('Oprește') : tr('Redă')}</button>
  </div>
}

// Tells whether this device can play the mix and the headphones on two outputs at the same time.
export function OutputProbe({trial}:{trial:Trial}) {
  const [places,show] = useState<Place[]>([])
  const [own,setOwn] = useState<Record<Own,boolean>>({page:false,split:false})
  const [heard,answer] = useState('')
  const [failed,warn] = useState<number>()
  const [copied,tell] = useState(false)
  const playing = useRef<Partial<Record<Own,()=>void>>>({})
  const refresh = ()=>show(trial.list())
  useEffect(()=>{
    refresh()
    // The route is known a moment after the start, and a device may be connected at any time.
    const timer = setInterval(refresh,700)
    return ()=>{
      clearInterval(timer)
      for (const {id,playing:on} of trial.list()) if (on) trial.stop(id)
      for (const stop of Object.values(playing.current)) stop()
      playing.current = {}
    }
  },[trial])
  function turn(place:Place,index:number) {
    warn(undefined)
    try {
      if (place.playing) trial.stop(place.id)
      else if (!trial.start(place.id,notes(index))) warn(place.id)
    } catch {warn(place.id)}
    refresh()
  }
  function turnOwn(name:Own) {
    const stop = playing.current[name]
    stop?.()
    if (stop) delete playing.current[name]
    else playing.current[name] = name==='page' ? pulse(1) : pulse(1,2)
    setOwn(old=>({...old,[name]:!stop}))
  }
  const text = ()=>report(trial.about(),places,{...own,heard})
  return <div className="preferences outputs">
    <h3>{tr('Probă pentru căști')}</h3>
    <p>{tr('Preascultarea separată nu există încă pe Android. Proba arată dacă dispozitivul tău poate reda în două locuri deodată. Conectează căștile sau boxa, dă volumul la jumătate și pornește două ieșiri împreună.')}</p>
    {places.map((place,i)=><div key={place.id}>
      <Row title={tr(kinds[place.kind]??kinds.other)+(place.kind==='speaker' ? '' : ' · '+place.name)} hint={count(notes(i))} on={place.playing} turn={()=>turn(place,i)}/>
      {failed===place.id && <p role="alert">{tr('Ieșirea nu a pornit. Verifică dispozitivul.')}</p>}
      {moved(place) && <p role="alert">{tr('Android a trimis sunetul în altă parte: {name}.',{name:tr(kinds[place.routed!.kind]??kinds.other)})}</p>}
    </div>)}
    <Row title={tr('Sunetul consolei')} hint={count(1)+' · '+tr('Merge unde alege Android')} on={own.page} turn={()=>turnOwn('page')}/>
    <Row title={tr('Stânga și dreapta')} hint={tr('O notă în stânga, două în dreapta. Pentru un cablu care desparte canalele.')} on={own.split} turn={()=>turnOwn('split')}/>
    <label><span>{tr('Ce auzi?')}<small>{tr('Răspunde cât timp redau două ieșiri.')}</small></span>
      <select value={heard} onChange={e=>answer(e.target.value)}>
        <option value="">{tr('Alege')}</option>
        {answers.map(({id,name})=><option key={id} value={id}>{tr(name)}</option>)}
      </select></label>
    <pre>{text()}</pre>
    <button onClick={()=>{
      trial.copy(text())
      tell(true)
      setTimeout(()=>tell(false),2000)
    }}><ClipboardCopy size={15}/>{copied ? tr('Copiat') : tr('Copiază rezultatul')}</button>
  </div>
}
