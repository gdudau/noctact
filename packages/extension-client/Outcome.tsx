import { Check, Download, Play, Plus } from 'lucide-react'
import type { SavedFile, Shown } from '../extension-sdk'
import type { Track } from '../sources/local'
import { tr } from '../language/translate.mjs'

export type Offer = {tracks:Track[],queue:Track[],load:(side:number,track:Track)=>void,enqueue:(track:Track)=>void}

function Offered({track,queue,load,enqueue}:Omit<Offer,'tracks'>&{track?:Track}) {
  if (!track) return <small>{tr('Nu mai este în bibliotecă')}</small>
  const ready = queue.some(item=>item.id===track.id)
  return <>
    {['A','B'].map((side,i)=><button key={side} className={side.toLowerCase()} title={tr('Încarcă pe {side}',{side})}
      aria-label={tr('Încarcă „{name}” pe {side}',{name:track.name,side})} onClick={()=>load(i,track)}>{side}</button>)}
    <button disabled={ready} title={ready?tr('Este în Sidelist'):tr('Adaugă în Sidelist')}
      aria-label={ready?tr('Este în Sidelist'):tr('Adaugă „{name}” în Sidelist',{name:track.name})} onClick={()=>enqueue(track)}>
      {ready ? <Check size={13}/> : <Plus size={13}/>}</button>
  </>
}

// Draws the answer of an extension. The buttons belong to the application and act only when pressed.
export function Outcome({shown,offer,busy,run,save}:{
  shown:NonNullable<Shown>,offer:Offer,busy:boolean,run:(command:string)=>void,save:(file:SavedFile)=>void
}) {
  const {text,items,actions} = shown
  return <>
    {text && <p className="extText">{text}</p>}
    {items.map((item,i)=><div className="sideItem" key={i}>
      <span title={item.text}><strong>{item.text}</strong>{item.detail && <small>{item.detail}</small>}</span>
      {item.track!==undefined && <Offered {...offer} track={offer.tracks.find(track=>track.id===item.track)}/>}
    </div>)}
    {!!actions.length && <div className="extButtons">
      {actions.map((action,i)=><button key={i} disabled={busy}
        onClick={()=>action.save ? save(action.save) : run(action.command)}>
        {action.save ? <Download size={13}/> : <Play size={13}/>}{action.title}</button>)}
    </div>}
  </>
}
