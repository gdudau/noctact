import { useEffect, useRef, useState } from 'react'
import { Layers, Rows2 } from 'lucide-react'
import type { Engine } from '../audio/engine'
import type { Beat, Wave } from './useWave'
import type { Track } from '../sources/local'
import type { Section } from '../audio/sections.mjs'
import { shiftGrid } from '../audio/gridEdit.mjs'
import { GridEditor } from './GridEditor'
import { colors, type Range } from './usePads'
import { interval, paint, paintBeats, surface } from './draw'
import { useKeys } from '../keyboard/useKeys'
import { shortcut } from '../keyboard/layout'
import { useLights } from '../midi/useControl'
import { useSkin } from '../theme/current'
import { onDevice } from '../sources/device'
import { tr } from '../language/translate.mjs'

export function Overview({parts,wave,media,id,time,duration,cue,points,range,coloured,leave}:{
  parts:Section[],
  leave?:(time:number)=>void,
  coloured:boolean,
  points:(number|undefined)[],range?:Range,
  wave:Wave,media:HTMLAudioElement,id:string,time:number,duration:number,cue?:number
}) {
  const ref = useRef<HTMLCanvasElement>(null)
  const skin = useSkin()
  useEffect(() => {
    const canvas = ref.current!
    const draw = () => {
      const {ctx,w,h} = surface(canvas)
      if (wave.peaks) paint(ctx,wave.peaks,w,h/2,h,0,1,skin.colors[id==='A' ? 'deck-a' : 'deck-b'],skin.tint,coloured ? wave.bands : undefined)
    }
    const observer = new ResizeObserver(draw)
    observer.observe(canvas)
    draw()
    return () => observer.disconnect()
  },[wave,coloured,skin,id])
  return <div className="overview">
    <canvas ref={ref}/>
    {wave.message && <small>{wave.message}</small>}
    {duration>0 && parts.map(({kind,start,end})=><span className="part" key={start} data-kind={kind}
      style={{left:100*start/duration+'%',width:100*(end-start)/duration+'%'}}/>)}
    {duration > 0 && <i style={{width:100*time/duration+'%'}}/>}
    {duration > 0 && cue !== undefined && <b style={{left:100*cue/duration+'%'}}/>}
    {duration>0 && range && <span className="selection" style={{
      left:100*range.start/duration+'%',width:100*(range.end-range.start)/duration+'%'
    }}/>}
    {duration>0 && points.map((point,i)=>point!==undefined &&
      <span className="pin" key={i} style={{left:100*point/duration+'%',background:colors[i]}}/>)}
    <input type="range" aria-label={tr('Poziție {id}',{id})} disabled={!duration}
      max={duration || 1} step=".01" value={time}
      onChange={e => {
        leave?.(media.currentTime)
        media.currentTime = +e.target.value
      }}/>
  </div>
}

export function Waves({engine,waves,edit,edited,loaded,coloured,quantize,setQuantize}:{
  coloured:boolean,quantize:boolean,setQuantize:(on:boolean)=>void,
  engine:Engine,waves:Wave[],loaded:(Track|undefined)[],
  edit:(index:number,beat:Beat|null)=>void,edited:boolean[]
}) {
  const [target,choose] = useState<number>()
  // A drag stays local until release, so the application does not render on every move.
  const drag = useRef({x:0,shift:0,active:false})
  const [span,setSpan] = useState(8)
  const [split,setSplit] = useState(true)
  const ref = useRef<HTMLCanvasElement>(null)
  const skin = useSkin()
  const [a,b] = waves
  const layout = useKeys('M',action=>{
    if (action!=='quantize') return false
    setQuantize(!quantize)
    return true
  })
  useLights('',{Mquantize:quantize})
  useEffect(() => {
    const canvas = ref.current!
    const {colors:shades,tint,light} = skin
    const inks = [shades['deck-a'],shades['deck-b']]
    let previous = ''
    const draw = () => {
      const key = engine.channels.map(({media}) =>
        [media.currentTime,media.duration,media.playbackRate]).join() + ':' + drag.current.shift + ':' + canvas.clientWidth + ":" + canvas.clientHeight
      if (key === previous) return
      previous = key
      const {ctx,w,h} = surface(canvas)
      // On top of each other the decks are told apart by their own colours.
      ctx.globalCompositeOperation = light ? 'multiply' : 'lighter'
      engine.channels.forEach(({media},i) => {
        const {peaks,bands,beat} = i ? b : a
        if (!Number.isFinite(media.duration) || !media.duration) return
        const [start,end] = interval(media,span)
        const center = split ? h*(i ? .75 : .25) : h/2
        if (peaks) paint(ctx,peaks,w,center,split ? h/2 : h,start,end,inks[i],tint,coloured && split ? bands : undefined)
        if (!beat) return
        const shown = i===target ? shiftGrid(beat,drag.current.shift) : beat
        paintBeats(ctx,shown,w,i*h/2,h/2,start*media.duration,end*media.duration,media.duration,shades.beat)
      })
    }
    draw()
    const timer = setInterval(draw, 1000/40)
    return () => clearInterval(timer)
  },[engine,a,b,span,split,target,coloured,skin])
  const beat = target===undefined ? undefined : waves[target].beat
  function release(keep:boolean) {
    const {shift,active} = drag.current
    drag.current = {x:0,shift:0,active:false}
    if (keep && active && shift && beat && target!==undefined) edit(target,shiftGrid(beat,shift))
  }
  return <section className="scope">
    <div className="scopeLabels"><b className="a">A</b><b className="b">B</b></div>
    <div className="plot" data-split={split} data-beats={!!(a.beat||b.beat)} data-editing={beat?'':undefined}
      onPointerDown={e=>{
        if (!beat || e.button) return
        e.currentTarget.setPointerCapture(e.pointerId)
        drag.current = {x:e.clientX,shift:0,active:true}
      }}
      onPointerMove={e=>{
        if (!drag.current.active || target===undefined) return
        const rate = engine.channels[target].media.playbackRate
        drag.current.shift = (e.clientX-drag.current.x)/e.currentTarget.clientWidth*span*rate
      }}
      onPointerUp={()=>release(true)} onPointerCancel={()=>release(false)}
      style={{backgroundSize:100/span+'% 100%'}}>
      <canvas ref={ref} aria-label={tr('Forme de undă aliniate la poziția curentă')}/>
      {!a.peaks && !b.peaks && <small>{a.message || b.message || (onDevice() ? tr('Apasă A sau B lângă o piesă') : tr('Trage fișiere sau un director în bibliotecă'))}</small>}
    </div>
    <div className="scopeControls">
      <button title={split?tr('Suprapune formele de undă'):tr('Separă formele de undă')}
        onClick={() => setSplit(!split)}>{split?<Layers size={16}/>:<Rows2 size={16}/>}</button>
      <button title={tr('Schimbă intervalul afișat')} onClick={()=>setSpan(span===16?4:span*2)}>{span} s</button>
      <button aria-pressed={quantize} aria-label={tr('Cuantizare')} onClick={()=>setQuantize(!quantize)}
        title={[quantize ? tr('Cuantizare pornită: reperele și buclele se așază pe cea mai apropiată bătaie, iar salturile păstrează ritmul.') :
          tr('Cuantizare oprită: reperele și buclele rămân exact unde apeși.'),shortcut(layout,'Mquantize')].filter(Boolean).join(' · ')}>Q</button>
      <button className="gridToggle" title={tr('Corectează grila de beat')} aria-label={tr('Corectează grila de beat')}
        aria-pressed={target!==undefined}
        onClick={()=>choose(target===undefined ? (loaded[0]||!loaded[1]?0:1) : undefined)}>{tr('Grilă')}</button>
    </div>
    {target!==undefined && <GridEditor id={target?'B':'A'} media={engine.channels[target].media} wave={waves[target]}
      name={loaded[target]?.name} edited={edited[target]} change={beat=>edit(target,beat)}
      choose={()=>choose(1-target)} close={()=>choose(undefined)}/>}
  </section>
}
