import { useContext, useEffect, useMemo, useRef, useState } from 'react'
import { Square, X } from 'lucide-react'
import { Keymap, useKeys } from '../keyboard/useKeys'
import { shortcut } from '../keyboard/layout'
import { dragged } from '../library/dragged'
import { useControl, useLights } from '../midi/useControl'
import type { Find } from '../session/useFinder'
import type { Track } from '../sources/local'
import { tr } from '../language/translate.mjs'
import { lengths, pads, type Clip } from './clips'
import { useClips, type Clips } from './useClips'
import { useSample } from './useSample'
import './samplers.css'

type Handle = Pick<ReturnType<typeof useSample>,'toggle'|'stop'>

function Pad({index,output,clips,chosen,choose,handles}:{
  index:number,output:AudioNode,clips:Clips,chosen:boolean,choose:()=>void,handles:(Handle|undefined)[]
}) {
  const clip = clips.clips[index], track = clips.tracks[index]
  const {playing,failed,toggle,stop} = useSample(output,track,clip)
  const key = shortcut(useContext(Keymap),'Ssample'+index)
  useEffect(()=>{handles[index] = {toggle,stop}})
  useControl('Slevel'+index,{value:clip?.volume??50,min:0,max:100,step:1,change:volume=>clips.change(index,{volume})})
  useLights('S',{['sample'+index]:playing})
  const state = !clip ? tr('Liber') : failed ? tr('Redare eșuată') : !track ? tr('Indisponibil acum') : ''
  return <button className="samplePad" aria-pressed={playing} data-chosen={chosen} data-empty={!clip} data-away={!!clip && !track} data-failed={failed}
    title={[clip?.track.name,state,tr('Shift + clic alege pad-ul fără sunet')].filter(Boolean).join('\n')}
    aria-label={tr('Sampler {n}',{n:index+1})+' · '+[clip?.track.name,state].filter(Boolean).join(' · ')}
    onClick={e=>{
      choose()
      if (!e.shiftKey) toggle()
    }}
    onDragOver={e=>{if (dragged.peek().length) e.preventDefault()}}
    onDrop={e=>{
      const [track] = dragged.take()
      if (!track) return
      e.preventDefault()
      e.stopPropagation()
      if (track.away || track.missing) return
      clips.assign(index,track)
      choose()
    }}><b>{index+1}<small>{key}</small></b><span>{clip?.track.name??tr('Liber')}</span></button>
}

function Editor({index,clip,found,clips,current}:{index:number,clip:Clip|null,found?:Track,clips:Clips,current?:Track}) {
  const usable = current && !current.missing && !current.away
  const top = found?.duration||undefined
  return <div className="sampleEditor">
    <h4>{index+1} · {clip?.track.name??tr('Liber')}</h4>
    {clip && <>
      <label>{tr('Start (s)')}<input type="number" min={0} max={top} step=".1" key={index+clip.track.id} defaultValue={clip.start} onChange={e=>{
        const start = e.target.valueAsNumber
        if (start>=0 && (!top || start<top)) clips.change(index,{start})
      }}/></label>
      <label>{tr('Lungime')}<select value={clip.length} onChange={e=>clips.change(index,{length:+e.target.value})}>
        {lengths.map(length=><option key={length} value={length}>{length ? length+' s' : tr('Până la capăt')}</option>)}</select></label>
      <label>{tr('Volum')}<input type="range" min={0} max={100} value={clip.volume} aria-label={tr('Volum sampler {n}',{n:index+1})}
        onChange={e=>clips.change(index,{volume:+e.target.value})}/><output>{clip.volume}%</output></label>
    </>}
    <div><button disabled={!usable} title={current?.name} onClick={()=>clips.assign(index,current!)}>
      {clip ? tr('Înlocuiește cu piesa selectată') : tr('Atribuie piesa selectată')}</button>
      {clip && <button title={tr('Eliberează pad-ul')} aria-label={tr('Eliberează pad-ul')} onClick={()=>clips.clear(index)}><X size={13}/></button>}</div>
    {!usable && <small>{tr('Selectează o piesă pentru atribuire sau trage una peste un pad.')}</small>}
  </div>
}

// It stays mounted while the panel is closed, so keys and controllers reach the pads from anywhere.
export function Samplers({track,master,online,find}:{track?:Track,master:GainNode,online:string[],find:Find}) {
  const clips = useClips(find,online)
  const {volume,setVolume} = clips
  const [chosen,choose] = useState(0)
  const handles = useRef<(Handle|undefined)[]>([]).current
  const output = useMemo(()=>master.context.createGain(),[master])
  useEffect(()=>{
    output.connect(master)
    return ()=>output.disconnect()
  },[output,master])
  useEffect(()=>{output.gain.setTargetAtTime(volume/100,output.context.currentTime,.01)},[output,volume])
  useControl('Svolume',{value:volume,min:0,max:100,step:1,change:setVolume})
  const hush = ()=>handles.forEach(handle=>handle?.stop())
  useKeys('S',action=>{
    if (action==='hush') hush()
    else if (action.startsWith('sample')) return !!handles[Number(action.at(-1))]?.toggle()
    else return false
    return true
  })
  return <div className="samplers">
    <div className="samplePads">{Array.from({length:pads},(_,index)=><Pad key={index}
      {...{index,output,clips,handles}} chosen={index===chosen} choose={()=>choose(index)}/>)}</div>
    <label>{tr('Volum samplere')}<input type="range" min={0} max={100} value={volume} aria-label={tr('Volum samplere')}
      onChange={e=>setVolume(+e.target.value)}/><output>{volume}%</output>
      <button title={tr('Oprește toate samplerele')} aria-label={tr('Oprește toate samplerele')} onClick={hush}><Square size={12}/></button></label>
    <Editor index={chosen} clip={clips.clips[chosen]} found={clips.tracks[chosen]} clips={clips} current={track}/>
  </div>
}
