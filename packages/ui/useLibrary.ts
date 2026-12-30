import { useEffect, useRef, useState } from 'react'
import { capture, scan, type Intake } from '../sources/drop'
import { importTracks, supported, type Track } from '../sources/local'
import { restore } from '../sources/desktop'
import type { Grid } from './useTempo'
import type { Finding } from './useFindings'
import { usePlaylists } from './usePlaylists'
import { useNotice } from './useNotice'
import { useKeyChoice } from './useKeyChoice'
import { useTags } from '../library/useTags'
import { useRating } from './useRating'
import { useEnergy } from './useEnergy'
import { withKeys } from '../library/keys'
import { useUpkeep } from './useUpkeep'
import { markers } from '../sources/markers.mjs'
import { plural, tr } from '../language/translate.mjs'

export function useLibrary(load:(index:number,track:Track)=>string) {
  const [tracks,setTracks] = useState<Track[]>([])
  const {text,say,warn,clear} = useNotice()
  const [indexing,report] = useState('')
  // The result of the last pass can be dismissed, work in progress cannot.
  const [settled,settleNotice] = useState(false)
  const [busy,setBusy] = useState(false)
  const [ready,settle] = useState(!window.deckforge)
  const queue = useRef(Promise.resolve())
  const catalog = useRef(new Map<string,Track>())
  const desktop = window.deckforge
  const publish = ()=>setTracks([...catalog.current.values()])
  const {lists,setLists,change,files,learn} = usePlaylists(catalog,publish,{say,warn})
  const {check,...upkeep} = useUpkeep(catalog,publish,setLists,{say,warn})
  const {choices,chooseKey} = useKeyChoice(catalog,publish,{lists,setLists,warn})
  const {tagging,setNames} = useTags(catalog,publish,{lists,setLists,warn})
  const chooseEnergy = useEnergy(catalog,publish,warn)
  const {ratings,rate} = useRating(catalog,publish,{lists,setLists,warn})
  useEffect(()=>{
    if (!desktop) return
    const cueError = ()=>warn(tr('Nu am putut salva reperul în SQLite.'))
    window.addEventListener('cue-error',cueError)
    const remove = desktop.onUpdates(({rows,remaining,failures,listening})=>{
      for (const row of rows) catalog.current.set(row.id,{...restore(row),missing:catalog.current.get(row.id)?.missing})
      publish()
      settleNotice(!remaining)
      report(remaining ? listening ? tr('Analizez piesele · {count}',{count:remaining}) :
        tr('Metadate în așteptare · {count}',{count:remaining}) :
        failures ? plural(failures,'Metadate indisponibile pentru o piesă. Verifică FFprobe și fișierul.',
          'Metadate indisponibile pentru {count} piese. Verifică FFprobe și fișierele.',
          'Metadate indisponibile pentru {count} de piese. Verifică FFprobe și fișierele.') : '')
    })
    queue.current = desktop.snapshot().then(data=>{
      markers.restore(data.cues)
      for (const row of data.tracks) catalog.current.set(row.id,restore(row))
      if (data.tracks.some(t=>!t.indexed)) {
        settleNotice(false)
        report(tr('Citesc metadatele…'))
      }
      setLists(data.lists)
      setNames(data.tagNames)
      publish()
      // A sleeping disk must not hold back the session.
      void Promise.race([check(),new Promise(done=>setTimeout(done,2000))]).then(()=>settle(true))
    }).catch(()=>warn(tr('Nu am putut restaura biblioteca locală.')))
    return ()=>{
      remove()
      window.removeEventListener('cue-error',cueError)
    }
  },[desktop])

  function add(input:Intake,index?:number) {
    const roots = capture(input)
    queue.current = queue.current.then(async ()=>{
      setBusy(true)
      warn(tr('Scanez fișierele…'))
      const result = await scan(roots,n=>warn(tr('Scanare · {count} fișiere citite',{count:n})))
      const files = result.files.filter(supported)
      const before = catalog.current.size
      let first:Track|undefined
      for (let i=0;i<files.length;i+=100) {
        const batch = files.slice(i,i+100)
        const incoming = desktop ? (await desktop.importFiles(batch)).map(restore) : importTracks(batch,[])
        for (const track of incoming) catalog.current.set(track.id,track)
        first ??= incoming[0]
        if (files.length>100) warn(tr('Import · {done} / {total}',{done:Math.min(i+100,files.length),total:files.length}))
      }
      const count = catalog.current.size-before
      publish()
      const refusal = first && index!==undefined ? load(index,first) : ''
      const summary = result.files.length
        ? tr('Piese adăugate: {count} · Duplicate sau formate ignorate: {ignored}',{count,ignored:result.files.length-count})
        : tr('Nu am găsit fișiere în selecție.')
      const text = (refusal && refusal+' · ')+summary
      if (result.errors) warn(text+' · '+tr('Erori de acces: {count}',{count:result.errors}))
      else say(text)
    }).catch(()=>{
      publish()
      warn(tr('Import eșuat. Verifică accesul la director.'))
    }).finally(()=>setBusy(false))
  }
  // On a tablet Android already knows where the music is.
  const gather = desktop?.scan && (()=>{
    queue.current = queue.current.then(async()=>{
      setBusy(true)
      warn(tr('Caut muzica de pe dispozitiv…'))
      const rows = await desktop.scan!()
      if (!rows) return warn(tr('Permite accesul la muzică din setările Android, la Aplicații -> NOCTACT -> Permisiuni.'))
      const before = catalog.current.size
      for (const row of rows) catalog.current.set(row.id,restore(row))
      publish()
      say(rows.length ? tr('Piese noi: {count} · Găsite pe dispozitiv: {total}',{count:catalog.current.size-before,total:rows.length}) :
        tr('Android nu a găsit muzică pe acest dispozitiv.'))
    }).catch(()=>warn(tr('Import eșuat. Verifică accesul la director.'))).finally(()=>setBusy(false))
  })
  function remember(track:Track|undefined,{bpm,autoKey,beatless}:Finding) {
    if (!track) return
    if (track.source) return learn(track,{bpm,autoKey})
    keepKey(track,autoKey)
    const item = catalog.current.get(track.id)
    // An older estimate may have invented a tempo for music without a beat.
    if (beatless && item?.bpm && !item.userBpm && !item.tagBpm) return saveTempo(item,null)
    if (!bpm) return
    if (!item || Math.abs((item.bpm??0)-bpm)<.005) return
    if (item.userBpm) return keepGrid(track,{bpm,offset:item.userOffset??undefined,bar:item.userBar??undefined})
    saveTempo(item,bpm)
  }
  function saveTempo(item:Track,bpm:number|null) {
    catalog.current.set(item.id,{...item,bpm})
    publish()
    desktop?.tempo(item.id,bpm).catch(()=>warn(tr('Nu am putut salva BPM-ul în SQLite.')))
  }
  // The desktop saves it together with the analysis.
  function keepKey({id}:Track,autoKey?:string|null) {
    const item = catalog.current.get(id)
    if (!item || !autoKey || item.autoKey===autoKey || item.autoKey && !item.heard) return
    catalog.current.set(id,withKeys(item,{autoKey,heard:true}))
    publish()
  }
  function keepGrid(track:Track,grid:Grid|null) {
    const item = catalog.current.get(track.id)
    if (!item) return
    const {bpm=null,offset=null,bar=null} = grid??{}
    catalog.current.set(track.id,{...item,bpm:bpm??item.bpm,userBpm:bpm,userOffset:offset,userBar:bar})
    publish()
    desktop?.grid(track.id,bpm,offset,bar).then(row=>{
      // After a reset without a detected rhythm, the list returns to the tag or the first estimate.
      const now = catalog.current.get(track.id)
      if (bpm || !now || now.bpm!==item.bpm) return
      catalog.current.set(track.id,{...now,bpm:row.bpm})
      publish()
    }).catch(()=>warn(tr('Nu am putut salva grila în SQLite.')))
  }
  const dismiss = busy || !text && !(indexing && settled) ? undefined : ()=>{
    clear()
    if (settled) report('')
  }
  return {gather,ready,say,warn,files,dismiss,choices,ratings,tagging,upkeep:{...upkeep,chooseKey,rate,chooseEnergy},tracks,add,remember,keepGrid,status:[text,indexing].filter(Boolean).join(' · '),busy,lists,change}
}
