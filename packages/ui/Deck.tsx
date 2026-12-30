import { useKeys } from '../keyboard/useKeys'
import { shortcut } from '../keyboard/layout'
import { useEffect, useRef } from 'react'
import { useHeld } from '../keyboard/useHeld'
import { X } from 'lucide-react'
import type { Engine } from '../audio/engine'
import type { Track } from '../sources/local'
import { Overview } from './Waves'
import type { Wave } from './useWave'
import { FxStage } from './FxStage'
import { Platter } from './Platter'
import { Pads } from './Pads'
import { usePads } from './usePads'
import { useOffers } from './useOffers'
import { DeckTitle } from './DeckTitle'
import { Performance } from './Performance'
import { Return } from './Return'
import { ending } from './ending'
import { refusals } from './refusals'
import { useBack } from './useBack'
import type { Tuning } from './Tempo'
import { Transport } from './Transport'
import { useRoll } from './useRoll'
import { useSync } from './useSync'
import { createLanding, type Landing } from './landing'
import type { Desk } from '../automix/ports'
import { useJog } from './useJog'
import { useControl, useLights } from '../midi/useControl'
import { useDeckMedia } from './useDeckMedia'
import { useScratch } from './useScratch'
import { following, reach } from '../audio/range'
import { usualLimit } from '../audio/beat.mjs'
import { tr } from '../language/translate.mjs'

function clock(seconds: number) {
  return [Math.floor(seconds / 60), Math.floor(seconds % 60)]
    .map(n => String(n).padStart(2,'0')).join(':')
}

type Props = {quantize:boolean, coloured:boolean, reference:Wave, wave:Wave, tuning:Tuning, scale:(factor:number)=>void, listen:()=>void, unload:()=>string, desks:(Desk|undefined)[], engine: Engine, index: number, track?: Track, add: (files: FileList | DataTransfer) => void}

export function Deck({quantize, coloured, reference, wave, tuning, scale, listen, unload, desks, engine, index, track, add}: Props) {
  const {media} = engine.channels[index]
  const settling = useRef<(()=>void)|undefined>(undefined)
  const {playing,duration,time,rate,bend,repeat,setRepeat,error,setError,cue,setCue,mark} =
    useDeckMedia(index,media,track,settling)
  const scratch = useScratch(index,track,duration,engine.channels[index].trim,tuning.scratch)
  const landing = useRef<Landing>(undefined)
  const {back,keep,leave,drop} = useBack(track)
  const pads = usePads(media,engine.channels[index].seam,track,wave.beat,toggle,landing,tuning.slip)
  const offers = useOffers(track,wave,pads)
  const roll = useRoll(media,engine.channels[index].roll,wave.beat)
  useEffect(()=>{
    if (pads.range) setRepeat(false)
  },[pads.range])
  const other = engine.channels[1-index].media
  const {lock} = tuning
  useEffect(()=>engine.channels[index].key.set(lock),[engine,index,lock])
  const shown = reach(tuning.range,rate)/100
  const sync = useSync({index,media,other,heard:engine.channels.map(({seam})=>seam.heard),desks,beat:wave.beat,master:reference.beat,leader:reference.id,duration,
    range:pads.range,limit:Math.max(usualLimit,shown),exit:pads.exit,bend,setError,settling})
  const jumps = landing.current = createLanding(media,sync,wave.beat,quantize)
  // A tempo chosen by hand ends SYNC.
  function pace(rate:number) {
    sync.free()
    bend(rate)
  }
  // AutoMix works through the deck, so the screen always shows what it does.
  useEffect(()=>{
    const {start,free,whole,following,shift} = sync
    desks[index] = {sync:start,free,whole,following,shift,bend:pace,reset() {
      roll.stop()
      pads.exit()
      settling.current?.()
      setError('')
      setRepeat(media.loop = false)
      pace(1)
    }}
  })
  const id = index ? 'B' : 'A'
  const near = playing && !repeat && !pads.range ? ending(time,duration,rate) : undefined
  // Held like the Shift of a controller, so its pads can also erase.
  const erasing = useRef(false)
  useHeld(id,'shift',1,(_,down)=>{erasing.current = down})
  useEffect(()=>refusals.listen(index,setError),[index])
  useControl(id+'tempo',{value:rate,min:1-shown,max:1+shown,step:.0001,change:pace})
  const hand = useJog(id,media,track,duration,scratch,nudged=>{
    settling.current?.()
    // A track moved by hand against the other keeps its new place.
    if (!nudged) return
    sync.shift()
    desks[1-index]?.shift()
  })
  useLights(id,{play:playing,cue:cue!==undefined,repeat,sync:sync.on,lock})
  function octave(factor:number) {
    if (pads.range?.beats) pads.exit()
    setError('')
    scale(factor)
  }
  function toggle() {
    if (!media.paused) return media.pause()
    setError('')
    const time = sync.fit(media.currentTime)
    if (time!==media.currentTime) media.currentTime = time
    engine.play(index).catch(reason => {
      if (reason.name !== 'AbortError') setError(tr('Redarea a eșuat. Verifică fișierul.'))
    })
  }
  function stop() {
    const place = engine.channels[index].seam.heard.currentTime, resume = !media.paused
    pads.exit()
    media.pause()
    media.currentTime = 0
    if (place>1) keep({kind:'place',time:place,resume})
  }
  function setPoint(erase:boolean) {
    const old = mark(erase,jumps)
    if (old!==undefined) keep({kind:'cue',time:old,resume:false})
  }
  function goBack() {
    if (!back) return
    drop()
    if (back.kind==='cue') return setCue(back.time)
    pads.exit()
    if (!media.paused) return jumps.land(back.time)
    media.currentTime = back.time
    if (back.resume) toggle()
  }
  // A deck that is protected while it plays answers with the reason.
  function eject() {
    const refusal = unload()
    if (refusal) return setError(refusal)
    roll.stop()
    pads.exit()
    sync.free()
    setRepeat(media.loop = false)
  }
  function repeatTrack() {
    pads.exit()
    setRepeat(media.loop = !repeat)
  }
  const layout = useKeys(id,action=>{
    if (action==='unload' && track) {
      eject()
      return true
    }
    if (!duration) return false
    switch (action) {
      case 'play': toggle(); break
      case 'stop': stop(); break
      case 'cue': setPoint(erasing.current); break
      case 'back': goBack(); break
      case 'repeat': repeatTrack(); break
      case 'sync':
        if (!sync.on && (!wave.beat || !reference.beat)) return false
        sync.toggle()
        break
      case 'pfl': listen(); break
      case 'lock': tuning.setLock(!lock); break
      case 'range': tuning.setRange(following(shown*100,rate)); break
      default: return false
    }
    return true
  })
  const hint = (text:string,action:string)=>[text,shortcut(layout,id+action)].filter(Boolean).join(' · ')
  const bpm = wave.beat?.bpm ?? track?.bpm
  return <section className={'deck ' + id.toLowerCase()} onDrop={e => {
    e.stopPropagation()
    e.preventDefault()
    add(e.dataTransfer)
  }}>
    <DeckTitle {...{id,track,playing,add,eject,hint}} ready={duration>0 || !!error} bpm={bpm ? bpm*rate : undefined} ending={near}/>
    <div className="readout">
      <time>{clock(time)}</time>
      <Overview parts={offers.parts} coloured={coloured} points={pads.points} range={pads.range} {...{wave, media, id, duration, time, cue}} leave={playing ? leave : undefined}/>
      <time data-ending={near}>−{clock(Math.max(0,duration-time))}</time>
    </div>
    <div className="work">
      <Performance {...{id,sync,rate,tuning,octave,hint}} beat={wave.beat} other={reference.beat} scratching={scratch.on}/>
      <FxStage fx={engine.channels[index].fx} id={id} track={track}
        bpm={bpm ? bpm*rate : undefined}>
        <Platter key={track?.id} {...{media,id,duration,hand,time,playing}}/>
      </FxStage>
      <Pads offers={offers} erasing={erasing} tuning={tuning} pads={pads} roll={roll} index={index} ready={duration>0} beat={!!wave.beat}/>
    </div>
    {error && <div role="alert"><span>{error}</span>
      <button aria-label={tr('Închide mesajul')} onClick={()=>setError('')}><X size={13}/></button></div>}
    <Return {...{back,drop,hint}} go={goBack}/>
    <Transport {...{id,playing,repeat,rate,pace,tuning,toggle,stop,repeatTrack,hint}} ready={duration>0} marked={cue!==undefined} cue={setPoint}/>
  </section>
}
