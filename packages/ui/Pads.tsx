import { useKeys } from '../keyboard/useKeys'
import { useHeld } from '../keyboard/useHeld'
import { shortcut as keyLabel } from '../keyboard/layout'
import { Check, ListPlus, X } from 'lucide-react'
import { useState, type CSSProperties, type KeyboardEvent, type PointerEvent, type RefObject } from 'react'
import { colors, jumps, sizes, type usePads } from './usePads'
import type { Offer, useOffers } from './useOffers'
import type { Tuning } from './Tempo'
import { rollNames, type useRoll } from './useRoll'
import { useLights } from '../midi/useControl'
import { tr } from '../language/translate.mjs'
import './pads.css'

type Mode = 'pad'|'loop'|'roll'|'jump'
const modes:[Mode,string][] = [['pad','HOT CUE'],['loop','LOOP'],['roll','ROLL'],['jump','JUMP']]
const loops = [...sizes.map(String),'IN','OUT','EXIT']
const hops = jumps.map(beats=>beats<0 ? '◀ '+-beats : beats+' ▶')

function stamp(time:number) {
  return Math.floor(time/60)+':'+String(Math.floor(time%60)).padStart(2,'0')
}

// An empty pad shows its key as a key, so it cannot be read as a value.
function PadNote({time,label,offer}:{time?:number,label:string,offer?:Offer}) {
  if (offer) return <small>{tr(offer.brief)}</small>
  if (time!==undefined) return <small>{stamp(time)}</small>
  return label ? <kbd>{label}</kbd> : null
}

export function Pads({offers,erasing,tuning:{slip,setSlip},pads,roll,index,ready,beat}:{
  offers:ReturnType<typeof useOffers>,
  erasing:RefObject<boolean>,tuning:Pick<Tuning,'slip'|'setSlip'>,pads:ReturnType<typeof usePads>,roll:ReturnType<typeof useRoll>,index:number,ready:boolean,beat:boolean
}) {
  const [mode,choose] = useState<Mode>('pad')
  const {points,range,pending,notice} = pads
  // While Hot Cues are offered, a pad accepts its own instead of marking the present place.
  const strike = (i:number,erase:boolean)=>{if (!offers.answer(i,erase)) pads.cue(i,erase)}
  const side = index ? 'B' : 'A'
  const layout = useKeys(side,(action,shift)=>{
    if (action==='slip') {
      setSlip(!slip)
      return true
    }
    if (!ready) return false
    const i = Number(action.at(-1))
    if (action.startsWith('pad')) strike(i,shift || erasing.current)
    else if (action.startsWith('jump')) {
      if (!beat) return false
      pads.jump(i)
    } else if (action.startsWith('loop')) {
      if ((i<5 && !beat) || (i===6 && pending===undefined)) return false
      pads.loop(i)
    } else return false
    return true
  })
  useHeld(side,'roll',rollNames.length,(i,down)=>{if (ready || !down) roll.hold(i,down)})
  const lit = (kind:Mode,i:number)=>{
    if (kind==='pad') return points[i]!==undefined
    if (kind==='roll') return roll.rolling===i
    if (kind==='jump') return false
    return i<5 ? range?.beats===sizes[i] : i===5 ? pending!==undefined : i===6 && range?.beats===0
  }
  useLights(side,{slip})
  useLights(side,Object.fromEntries(colors.flatMap((_,i)=>
    (['pad','loop','roll'] as const).map(kind=>[kind+i,lit(kind,i)]))))
  function closed(i:number) {
    if (!ready) return true
    if (mode==='pad') return false
    if (mode!=='loop' || i<5) return !beat
    return i===6 ? pending===undefined : i===7 && !range && pending===undefined
  }
  function title(i:number) {
    const key = keyLabel(layout,side+mode+i)
    const offer = mode==='pad' && offers.slots[i]
    if (offer) return tr('Propunere pentru Hot Cue {slot}: {name}, la {time}. Apasă ca să o păstrezi, Shift ca să o respingi.',
      {slot:i+1,name:tr(offer.name),time:stamp(offer.time)})
    if (mode==='pad') return 'Hot Cue '+(i+1)+' · '+key+' · '+tr('Shift pentru ștergere')
    const name = mode==='roll' ? tr('Repetă {beats} bătăi cât ții apăsat',{beats:rollNames[i]}) :
      mode==='jump' ? (jumps[i]<0 ? tr('Înapoi {beats} bătăi',{beats:-jumps[i]}) : tr('Înainte {beats} bătăi',{beats:jumps[i]})) :
      i<5 ? tr('{beats} bătăi',{beats:loops[i]}) : loops[i]
    return key ? name+' · '+key : name
  }
  // A roll follows the finger, the mouse button or the key pressed on the pad.
  const holding = (i:number)=>({
    onPointerDown(e:PointerEvent<HTMLElement>) {
      if (e.button) return
      e.currentTarget.setPointerCapture(e.pointerId)
      roll.hold(i,true)
    },
    onLostPointerCapture:()=>roll.hold(i,false),
    onKeyDown(e:KeyboardEvent) {if (!e.repeat && (e.key===' ' || e.key==='Enter')) roll.hold(i,true)},
    onKeyUp:()=>roll.hold(i,false),
    onBlur:()=>roll.hold(i,false)
  })
  const press = (i:number,erase:boolean)=>mode==='pad' ? strike(i,erase) : mode==='loop' ? pads.loop(i) : pads.jump(i)
  // Four modes leave little room, so the button is short and its title says the rest.
  const brief = range ? (range.beats||'↻') : pending!==undefined ? 'IN' : ''
  const status = range ? (range.beats ? tr('{beats} bătăi',{beats:range.beats}) : 'IN – OUT') :
    pending !== undefined ? 'IN '+stamp(pending) : ''
  const hint = {pad:'',loop:tr('Bătăi sau selecție manuală IN / OUT'),
    roll:tr('Ține apăsat · piesa merge mai departe dedesubt'),jump:tr('Sare cu bătăi întregi · mută și bucla activă')}[mode]
  return <div className="bank">
    <div className="bankModes">
      {modes.map(([kind,name])=><button key={kind} aria-pressed={mode===kind} onClick={()=>{
        roll.stop()
        choose(kind)
      }}>{name}</button>)}
      {status && <button className="leave" onClick={pads.leave} title={status+' · '+tr('Ieși din buclă')}
        aria-label={status+' · '+tr('Ieși din buclă')}>{brief} ×</button>}
      {mode==='pad' && !status && (offers.waiting ? <span className="offers">
        <button onClick={offers.accept} title={tr('Păstrează toate propunerile')} aria-label={tr('Păstrează toate propunerile')}><Check size={14}/></button>
        <button onClick={offers.close} title={tr('Renunță la propuneri')} aria-label={tr('Renunță la propuneri')}><X size={14}/></button>
      </span> : <span className="offers"><button disabled={!offers.possible} onClick={offers.open} aria-label={tr('Propune Hot Cue pe {id}',{id:side})}
        title={offers.possible ? tr('Propune Hot Cue în pad-urile goale, după secțiunile piesei') : tr('Nicio propunere: piesa nu are secțiuni clare sau pad-uri goale')}><ListPlus size={14}/></button></span>)}
    </div>
    <div className="pads">
      {colors.map((color,i)=><button key={mode+i} style={{'--pad':color} as CSSProperties} data-offer={mode==='pad' && !!offers.slots[i] || undefined}
        aria-label={'Deck '+side+' · '+title(i)} title={title(i)} aria-pressed={mode==='jump' ? undefined : lit(mode,i)}
        disabled={closed(i)} {...(mode==='roll' ? holding(i) : {onClick:e=>press(i,e.shiftKey)})}>
        {mode==='loop' ? loops[i] : mode==='roll' ? rollNames[i] : mode==='jump' ? hops[i] :
          <>{i+1}<PadNote offer={offers.slots[i]} time={points[i]} label={keyLabel(layout,side+'pad'+i)}/></>}
      </button>)}
    </div>
    {mode!=='pad' && <div className="underPads"><small className="hint" role="status" data-urgent={!!notice || !beat}>{notice || (beat ? hint : mode==='loop' ?
      tr('BPM necunoscut · Folosește IN și OUT') : tr('BPM necunoscut'))}</small>
      {mode==='loop' && <button aria-pressed={slip} onClick={()=>setSlip(!slip)} aria-label={tr('Slip pe {id}',{id:side})}
        title={[slip ? tr('Slip pornit: la ieșirea din buclă, piesa continuă de unde ar fi ajuns.') :
          tr('Slip oprit: la ieșirea din buclă, piesa continuă din buclă.'),keyLabel(layout,side+'slip')].filter(Boolean).join(' · ')}>SLIP</button>}
    </div>}
  </div>
}
