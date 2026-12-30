import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { Keymap, useProfiles } from '../keyboard/useKeys'
import { resolve } from '../keyboard/layout'
import { Settings } from '../keyboard/Settings'
import { createRoot } from 'react-dom/client'
import { LibraryBig, SlidersHorizontal } from 'lucide-react'
import { createEngine } from '../audio/engine'
import pitch from '../audio/pitch.worklet.js?url&no-inline'
import loop from '../audio/loop.worklet.js?url&no-inline'
import { bus } from '../midi/bus'
import { createMidi } from '../midi/service'
import { requestMidi, useScroll } from '../midi/useControl'
import { useLibrary } from './useLibrary'
import type { Track } from '../sources/local'
import { Deck } from './Deck'
import { Mixer } from './Mixer'
import { Library } from './Library'
import type { Desk } from '../automix/ports'
import { prepare, useLanguages } from '../language/useLanguages'
import { prepareThemes, useThemes } from '../theme/useThemes'
import { wear } from '../theme/current'
import { savedTheme, useOptions } from './options'
import { System } from './System'
import { Master } from './Master'
import { Record } from '../recording/Record'
import { Transition } from '../advisor/Transition'
import { Switch } from '../automix/Switch'
import { useAutoMix } from '../automix/useAutoMix'
import { Played, useHistory } from '../history/useHistory'
import { Tags } from '../library/useTags'
import { usePanel } from '../library/Panel'
import { connections, useConnections } from '../connections/connections'
import { usePointerFocus } from '../keyboard/usePointerFocus'
import { useAwake } from './useAwake'
import { useListening } from './useListening'
import { useSecondFinger } from './useSecondFinger'
import { useHeld } from './useHeld'
import { Held } from '../library/LoadButtons'
import { useUnloadGuard } from './useUnloadGuard'
import { assignSelection } from './useSelection'
import { useWave } from './useWave'
import { useTempo } from './useTempo'
import { useSounding } from './useSounding'
import { useFindings } from './useFindings'
import { useGain } from './useGain'
import { useOutputs } from './useOutputs'
import { useSmart } from './useSmart'
import { useStage } from '../extension-client/useStage'
import { dragged } from '../library/dragged'
import { keepSafe } from '../session/keepsake'
import { memory } from '../session/memory'
import { useDecks } from '../session/useDecks'
import { useFinder } from '../session/useFinder'
import { css } from './split'
import { coarse } from './coarse'
import { Splitter } from './Splitter'
import { Logo } from '../brand/Logo'
import { UndoCue } from './UndoCue'
import { Phones } from './Phones'
import { PhonePicker } from './PhonePicker'
import './audio.css'
import { Waves } from './Waves'
import { tr } from '../language/translate.mjs'
import './base.css'
import './deck.css'
import './platter.css'
import './mixer.css'
import './visual.css'
import './touch.css'
import './touchDeck.css'

const engine = createEngine(pitch,loop)
const midi = createMidi(bus,requestMidi(),localStorage)

function App() {
  const {ready,say,warn,files,dismiss,upkeep,choices,ratings,tagging,tracks,add,status,busy,lists,change,remember,keepGrid,gather} = useLibrary((index,track)=>assignSelection(index,track,blocked,load))
  const keys = useProfiles()
  const preferences = useOptions()
  const {options} = preferences
  useLanguages(options.language,preferences.choose)
  useThemes(options.theme)
  const [active,select] = useState(memory.state.list)
  const [browse,setBrowse] = useState(false)
  const [section,open] = useState<string>()
  const {sessions,online} = useConnections()
  connections.guard(releaseRemote)
  useEffect(()=>{void connections.start()},[])
  usePointerFocus()
  useSecondFinger()
  useScroll()
  useEffect(()=>{
    midi.resume()
    window.addEventListener('pagehide',midi.dark)
    return ()=>window.removeEventListener('pagehide',midi.dark)
  },[])
  useUnloadGuard(engine)
  useAwake(engine)
  useListening(options.listen,options.survey,online)
  const [loaded, setLoaded] = useState<(Track | undefined)[]>([undefined, undefined])

  const desks = useRef<(Desk|undefined)[]>([]).current
  const {waves,scale,edit,edited} = useTempo([
    useWave(0,engine.channels[0].media,loaded[0]),
    useWave(1,engine.channels[1].media,loaded[1])
  ],loaded,keepGrid)
  const find = useFinder(tracks,ready,online,options.analyze)
  useDecks(find,loaded,load,warn)
  useEffect(()=>{
    if (ready && active>0 && !lists.some(list=>list.id===active)) select(0)
    memory.update({list:Math.max(0,active)})
  },[ready,active])
  const outputs = useOutputs(engine)
  const [picking,pick] = useState<number>()
  // Without headphones the button asks for them on the spot.
  const listen = (index:number)=>outputs.state==='on' || outputs.listening[index] ? outputs.listen(index) : pick(index)
  const gains = useGain(engine,loaded,waves,options.autoGain)
  const found = useFindings(loaded,waves,choices)
  useEffect(()=>loaded.forEach((track,i)=>remember(track,found[i])),[found,loaded[0]?.id,loaded[1]?.id])
  const sounding = useSounding(engine,found,options.keyLock)
  const snapshot = useStage(engine,loaded,found)
  function blocked(index:number) {
    return options.protect && !engine.channels[index].media.paused
  }
  const held = useHeld(engine,blocked,options.protect)
  function load(index: number, track: Track) {
    engine.release(index)
    const media = engine.channels[index].media
    if (track.url) media.crossOrigin = 'anonymous'
    else media.removeAttribute('crossorigin')
    engine.open(index, track.url ?? track.file as File)
    setLoaded(prev => prev.map((item, i) => i === index ? {...track} : item))
  }
  function unload(index:number) {
    if (blocked(index)) return tr('Pune pauză înainte să scoți piesa de pe deck {side}.',{side:'AB'[index]})
    engine.release(index)
    setLoaded(prev=>prev.map((item,i)=>i===index ? undefined : item))
    return ''
  }
  // A row dragged from the list goes to the deck. Anything else is an import.
  function drop(input:Parameters<typeof add>[0],index?:number) {
    const [track] = dragged.take()
    if (!track) return add(input,index)
    const refusal = index===undefined ? '' : assignSelection(index,track,blocked,load)
    if (refusal) say(refusal)
  }
  function releaseRemote(source:string) {
    const remote = loaded.map((t,i)=>t?.source===source?i:-1).filter(i=>i>=0)
    if (remote.some(i=>!engine.channels[i].media.paused)) return false
    for (const i of remote) engine.release(i)
    setLoaded(prev=>prev.map(t=>t?.source===source?undefined:t))
    return true
  }
  const history = useHistory(engine,loaded,warn)
  const smart = useSmart(lists,tracks,history.plays)
  const panel = usePanel(online,find)
  const automix = useAutoMix({engine,desks,loaded,waves,load,say,beats:options.mixBeats,resize:mixBeats=>preferences.change({mixBeats}),swap:options.swapBass,setSwap:swapBass=>preferences.change({swapBass}),picking:options.picking,setPicking:picking=>preferences.change({picking})},panel.queue,panel.set)
  const each = <T,>(list:T[],i:number,value:T)=>list.map((old,n)=>n===i ? value : old)
  const tuning = (i:number)=>({scratch:options.scratch[i],setScratch:(scratch:boolean)=>preferences.change({scratch:each(options.scratch,i,scratch)}),slip:options.slip[i],setSlip:(slip:boolean)=>preferences.change({slip:each(options.slip,i,slip)}),lock:options.keyLock[i],range:options.tempoRange[i],
    setLock:(lock:boolean)=>preferences.change({keyLock:each(options.keyLock,i,lock)}),
    setRange:(range:number)=>preferences.change({tempoRange:each(options.tempoRange,i,range)})})
  const deck = (i: number) => <Deck quantize={options.quantize} coloured={options.coloured} tuning={tuning(i)} reference={waves[1-i]} wave={waves[i]} scale={factor=>scale(i,factor)} listen={()=>listen(i)} unload={()=>unload(i)} desks={desks} index={i} engine={engine}
    track={loaded[i]} add={files => drop(files,i)} />
  const height = options.split===null ? undefined : {'--unit':css(options.split,coarse())} as CSSProperties
  return <Keymap.Provider value={resolve(keys.profiles,active)}><Played.Provider value={history}><Tags.Provider value={tagging}><main style={height} data-compact={options.compact} className={browse?"browse":"mix"} onDragOver={e => e.preventDefault()} onDrop={e => {
    e.preventDefault()
    drop(e.dataTransfer)
  }}>
    <header>
      <Logo/>
      <div className="viewSwitch" role="group" aria-label={tr('Vedere')}>
        <button aria-pressed={!browse} onClick={()=>setBrowse(false)}><SlidersHorizontal size={15}/>{tr('Mix')}</button>
        <button aria-pressed={browse} onClick={()=>setBrowse(true)}><LibraryBig size={15}/>{tr('Bibliotecă')}</button>
      </div>
      <System/>
      <Phones outputs={outputs} configure={()=>open('Audio')}/>
      <Switch {...automix}/>
      <Record {...{engine,say,warn}} taping={options.taping}/>
      <Master engine={engine}/>
      <Settings {...keys} playlist={lists.find(list=>list.id===active)} preferences={preferences}
        section={section} open={open} mix={engine.output.context.sampleRate} sessions={sessions} outputs={outputs} midi={midi}/>
    </header>
    <Waves {...{engine,waves,edit,edited,loaded}} coloured={options.coloured} quantize={options.quantize} setQuantize={quantize=>preferences.change({quantize})}/>
    <div className="console">
      {deck(0)}
      <Mixer engine={engine} {...{gains,outputs,listen}} step={options.step}/>
      {deck(1)}
    </div>
    <Splitter value={options.split} change={split=>preferences.change({split})}/>
    <Transition {...{engine,loaded,waves,automix}}/>
    <Held.Provider value={held}><Library {...{automix,panel,choices,ratings}} survey={options.survey ? undefined : ()=>preferences.change({survey:true})} pool={smart.source} say={say} files={files} dismiss={dismiss} upkeep={upkeep} master={engine.mix} configure={open} snapshot={snapshot} glide={engine.glide} analyze={options.analyze} covers={options.covers && !!window.deckforge} found={found} sounding={sounding}
      blocked={blocked}
      active={active} select={select} loaded={loaded} busy={busy} status={status} lists={smart.lists} change={change} tracks={tracks} load={load} add={add} gather={gather}/></Held.Provider>
    <UndoCue/>
    {picking!==undefined && <PhonePicker outputs={outputs} index={picking} configure={()=>open('Audio')} close={()=>pick(undefined)}/>}
  </main></Tags.Provider></Played.Provider></Keymap.Provider>
}

wear(savedTheme())
void keepSafe().then(()=>Promise.all([prepare(),prepareThemes()])).then(()=>createRoot(document.getElementById('root')!).render(<App/>))
