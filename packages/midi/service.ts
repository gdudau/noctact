import type { Bus } from './bus.ts'
import { createCapture } from './learn.ts'
import { createLights, parseLights, storage as lightStorage, usual, type Light, type Lights } from './lights.ts'
import { bind, parse, unbind, type Binding, type Maps } from './mapping.ts'
import { decode, type Message } from './message.ts'
import { createRouter, type Outcome } from './router.ts'
import { pressed, target } from './targets.ts'
import { tr } from '../language/translate.mjs'

export type Snapshot = {
  state:'idle'|'waiting'|'ready'|'denied'|'unsupported',
  devices:string[],maps:Maps,lights:Lights,learning?:string,heard:boolean,notice:string,unsaved:boolean
}
export type Signal = {device:string,message:Message,outcome:Outcome}

export const storage = 'deckforge.midi.v1'
// Time to gather enough messages. An endless wheel is turned both ways.
const windows = {trigger:120,hold:120,value:700,turn:1600}

export function createMidi(bus:Bus,
  request:(()=>Promise<MIDIAccess>)|undefined,store:Pick<Storage,'getItem'|'setItem'>) {
  const listeners = new Set<()=>void>()
  const watchers = new Set<(signal:Signal)=>void>()
  const routers = new Map<string,ReturnType<typeof createRouter>>()
  let maps:Maps = {}, lights:Lights = {}
  try {
    maps = parse(store.getItem(storage))
    lights = parseLights(store.getItem(lightStorage))
  }
  catch { /* Storage may be blocked. The mapping then lasts for this session. */ }
  let now:Snapshot = {state:'idle',devices:[],maps,lights,heard:false,notice:'',unsaved:false}
  let capture:{device:string,goal:string,run:ReturnType<typeof createCapture>,timer?:ReturnType<typeof setTimeout>}|undefined

  function update(patch:Partial<Snapshot>) {
    now = {...now,...patch}
    listeners.forEach(run=>run())
  }
  const lamps = createLights(bus.lit)
  const light = (device:string)=>now.lights[device]??usual
  const show = (device:string,only?:string)=>lamps.show(device,now.maps[device]??{},light(device),only)
  bus.onLight(id=>now.devices.forEach(device=>show(device,id)))
  function save(next:Maps,notice='') {
    let unsaved = false
    try {store.setItem(storage,JSON.stringify(next))}
    catch {unsaved = true}
    lamps.dark()
    update({maps:next,notice,unsaved})
    now.devices.forEach(device=>show(device))
  }
  function receive(device:string,data:ArrayLike<number>|null) {
    const message = data && decode(data)
    if (!message) return
    let outcome:Outcome
    if (capture) {
      if (capture.device===device) collect(message)
    } else outcome = routers.get(device)?.handle(now.maps[device]??{},message)
    if (!capture && !message.value) lamps.repeat(device,message.id,now.maps[device]??{},light(device))
    watchers.forEach(run=>run({device,message,outcome}))
  }
  function collect(message:Message) {
    const {goal,run,timer} = capture!
    const {kind} = target(goal)!
    if (!run.add(message)) {
      if (message.value && !timer) update({notice:kind==='turn' ? '' : pressed(kind) ?
        tr('Pentru această comandă apasă un buton sau un pad.') : tr('Acela este un buton. Mișcă un potențiometru, un fader sau o rotiță.')})
      return
    }
    if (timer) return
    update({heard:true,notice:''})
    capture!.timer = setTimeout(finish,windows[kind])
  }
  function finish() {
    const {device,goal,run} = capture!
    const found = run.finish()
    capture = undefined
    update({learning:undefined,heard:false})
    if (!found) return
    const mapping = now.maps[device]??{}
    const old = mapping[found.control]
    const lost = old && old.target!==goal ? target(old.target) : undefined
    routers.get(device)?.reset()
    save({...now.maps,[device]:bind(mapping,found.control,{target:goal,mode:found.mode})},
      lost ? tr('Comanda fizică era folosită pentru {section} · {name} și a fost mutată.',{section:tr(lost.section),name:tr(lost.name)}) : '')
  }
  function cancel() {
    clearTimeout(capture?.timer)
    capture = undefined
    if (now.learning) update({learning:undefined,heard:false,notice:''})
  }
  function connect(access:MIDIAccess) {
    // Linux always lists a loopback port, which is not a controller.
    const ports = [...access.inputs.values()].filter(({state,name})=>state!=='disconnected' && !name?.startsWith('Midi Through'))
    const names = [...new Set(ports.map(({name})=>name||tr('Controler MIDI')))]
    for (const port of ports) {
      const name = port.name||tr('Controler MIDI')
      if (!routers.has(name)) routers.set(name,createRouter(bus))
      port.onmidimessage = e=>receive(name,e.data)
    }
    for (const name of now.devices) if (!names.includes(name)) {
      routers.get(name)?.reset()
      lamps.detach(name)
    }
    const fresh = [...access.outputs.values()].filter(({state,name})=>state!=='disconnected' && names.includes(name??''))
      .filter(port=>lamps.attach(port.name!,port)).map(port=>port.name!)
    if (capture && !names.includes(capture.device)) cancel()
    if (names.join('\n')!==now.devices.join('\n')) update({devices:names})
    fresh.forEach(name=>show(name))
  }
  async function start() {
    if (!request) return update({state:'unsupported'})
    if (['waiting','ready'].includes(now.state)) return
    update({state:'waiting'})
    try {
      const access = await request()
      access.onstatechange = ()=>connect(access)
      connect(access)
      update({state:'ready'})
    } catch {update({state:'denied'})}
  }
  return {
    start,cancel,
    // Without a saved mapping the system is not asked for access until the settings page opens.
    resume() {if (Object.keys(now.maps).length) void start()},
    snapshot:()=>now,
    subscribe(run:()=>void) {
      listeners.add(run)
      return ()=>{listeners.delete(run)}
    },
    watch(run:(signal:Signal)=>void) {
      watchers.add(run)
      return ()=>{watchers.delete(run)}
    },
    learn(device:string,goal:string) {
      cancel()
      capture = {device,goal,run:createCapture(target(goal)!.kind)}
      update({learning:goal,heard:false,notice:''})
    },
    dark:()=>lamps.dark(),
    setLight(device:string,patch:Partial<Light>) {
      const next = {...now.lights,[device]:{...light(device),...patch}}
      try {store.setItem(lightStorage,JSON.stringify(next))}
      catch { /* The choice still applies in this session. */ }
      lamps.dark(device)
      update({lights:next})
      show(device)
    },
    change(device:string,control:string,patch:Partial<Omit<Binding,'target'>>) {
      const mapping = now.maps[device]
      if (!mapping?.[control]) return
      routers.get(device)?.reset()
      save({...now.maps,[device]:{...mapping,[control]:{...mapping[control],...patch}}})
    },
    remove(device:string,goal?:string) {
      const {[device]:mapping,...rest} = now.maps
      const left = goal ? unbind(mapping??{},goal) : {}
      save(Object.keys(left).length ? {...rest,[device]:left} : rest)
    }
  }
}
export type Midi = ReturnType<typeof createMidi>
