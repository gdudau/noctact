import { useEffect, useRef, useState } from 'react'
import { ChevronLeft, ChevronRight, Crosshair, Flag, X } from 'lucide-react'
import { fitNear } from '../audio/beat.mjs'
import { anchorGrid, fastest, paceGrid, shiftGrid, slowest, startBar } from '../audio/gridEdit.mjs'
import { needed, tapGrid } from '../audio/tap.mjs'
import type { Beat, Wave } from './useWave'
import { tr } from '../language/translate.mjs'
import './grid.css'

const pause = 2500

function Tap({media,wave,apply}:{media:HTMLAudioElement,wave:Wave,apply:(beat:Beat)=>void}) {
  const taps = useRef<number[]>([])
  const [count,show] = useState(0)
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined)
  useEffect(()=>()=>clearTimeout(timer.current),[])
  function tap() {
    // Track time stays correct when the tempo slider is moved.
    const now = media.currentTime
    const last = taps.current.at(-1)
    if (last!==undefined && now<=last) taps.current = []
    taps.current.push(now)
    show(taps.current.length)
    clearTimeout(timer.current)
    timer.current = setTimeout(()=>{
      taps.current = []
      show(0)
    },pause)
    const beat = tapGrid(taps.current,bpm=>wave.peaks && fitNear(wave.peaks,media.duration,bpm))
    if (beat) apply(beat)
  }
  return <button className="tap" title={tr('Bate ritmul piesei în redare. Sunt necesare cel puțin 4 bătăi.')}
    onPointerDown={e=>{if (e.button===0) tap()}}
    onKeyDown={e=>{
      if (e.repeat || !['Enter','Space'].includes(e.code)) return
      e.preventDefault()
      tap()
    }}>{tr('TAP')}{count>0 && <small>{count<needed?count+'/'+needed:count}</small>}</button>
}

export function GridEditor({id,media,wave,name,edited,change,choose,close}:{
  id:string,media:HTMLAudioElement,wave:Wave,name?:string,edited:boolean,
  change:(beat:Beat|null)=>void,choose:()=>void,close:()=>void
}) {
  const {beat} = wave
  const [hint,tell] = useState('')
  useEffect(()=>tell(''),[id,name])
  function apply(next?:Beat|null) {
    if (next===undefined) return tell(tr('Introdu un BPM între {slowest} și {fastest}.',{slowest,fastest}))
    tell('')
    change(next)
  }
  const nudge = (side:number,fine:boolean)=>beat && apply(shiftGrid(beat,side*(fine?.001:.01)))
  return <div className={'gridEditor '+id.toLowerCase()} role="group" aria-label={tr('Grila de beat pe {id}',{id})}>
    <span className="gridDeck">{['A','B'].map(side=><button key={side} aria-pressed={side===id}
      aria-label={tr('Editează grila pe {side}',{side})} onClick={()=>side!==id && choose()}>{side}</button>)}</span>
    {!name ? <p>{tr('Încarcă o piesă pe {id} pentru a-i corecta grila.',{id})}</p> : <>
      <label>{tr('BPM')}<input key={beat?.bpm} type="number" step=".01" min={slowest} max={fastest}
        defaultValue={beat?.bpm.toFixed(2)} aria-label={tr('BPM-ul grilei pe {id}',{id})}
        onKeyDown={e=>{if (e.key==='Enter') e.currentTarget.blur()}}
        onBlur={e=>{
          const {value,defaultValue} = e.currentTarget
          if (value!==defaultValue) apply(paceGrid(beat,+value,media.currentTime))
        }}/></label>
      <Tap key={name+id} media={media} wave={wave} apply={apply}/>
      <button disabled={!beat} title={tr('Mută cea mai apropiată bătaie la poziția de redare')}
        onClick={()=>beat && apply(anchorGrid(beat,media.currentTime))}><Crosshair size={15}/>{tr('Bătaie aici')}</button>
      <button disabled={!beat} title={tr('Bătaia cea mai apropiată devine prima din măsură. AutoMix pornește tranzițiile pe ea.')}
        onClick={()=>beat && apply(startBar(beat,media.currentTime))}><Flag size={15}/>{tr('Măsură aici')}</button>
      <span className="nudge">
        <button disabled={!beat} aria-label={tr('Mută grila mai devreme')} title={tr('Mai devreme cu 10 ms. Cu Shift, 1 ms.')}
          onClick={e=>nudge(-1,e.shiftKey)}><ChevronLeft size={16}/></button>
        <button disabled={!beat} aria-label={tr('Mută grila mai târziu')} title={tr('Mai târziu cu 10 ms. Cu Shift, 1 ms.')}
          onClick={e=>nudge(1,e.shiftKey)}><ChevronRight size={16}/></button>
      </span>
      <button disabled={!edited} title={tr('Renunță la corecții și revino la grila detectată')}
        onClick={()=>apply(null)}>{tr('Automat')}</button>
      <p role="status">{hint || (beat && beat.bar===undefined ? tr('Începutul măsurii nu este clar. Oprește pe prima bătaie și apasă „Măsură aici”.') :
        beat ? tr('Trage forma de undă {id} pentru a muta grila.',{id}) :
        wave.message || tr('Ritm nedetectat. Pornește piesa și folosește TAP.'))}</p>
    </>}
    <button className="gridClose" aria-label={tr('Închide editarea grilei')} onClick={close}><X size={16}/></button>
  </div>
}
