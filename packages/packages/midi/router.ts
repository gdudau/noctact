import type { Bus } from './bus.ts'
import { position, type Message } from './message.ts'
import { isJog, isRelative, usualTicks, type Mapping, type Mode } from './mapping.ts'
import { target } from './targets.ts'

export function steps(value:number,mode:Mode) {
  if (mode==='offset') return value-64
  if (mode==='signed') return value<64 ? value : 64-value
  return value<64 ? value : value-128
}

// Share of the range within which a knob takes over at once.
const near = .025
// A resting fader may tremble by one step. More than this is a hand.
const tremble = .02

export type Outcome = 'done'|'waiting'|undefined

// Turns the messages of one device into commands. An absolute control takes over only after
// it meets the value in the app, so a fader left elsewhere never makes the sound jump.
export function createRouter(bus:Bus) {
  const last = new Map<string,number>()
  const held = new Map<string,number>()
  const rest = new Map<string,number>()
  const coarse = new Map<string,number>()
  const down = new Map<string,string>()

  function follow(id:string,goal:string,share:number):Outcome {
    const control = bus.control(goal)
    if (!control) return
    const {min,max} = control
    const now = (control.read()-min)/(max-min)
    const before = last.get(id)
    last.set(id,share)
    const still = rest.get(id)??before
    if (still===undefined) rest.set(id,share)
    else if (Math.abs(share-still)>tremble) {
      rest.set(id,share)
      control.touch?.()
    }
    const wrote = held.get(id)
    const mine = wrote!==undefined && Math.abs(wrote-now)<=near
    const met = Math.abs(share-now)<=near || (before!==undefined && (before-now)*(share-now)<=0)
    if (!mine && !met) {
      held.delete(id)
      return 'waiting'
    }
    held.set(id,share)
    control.write(min+share*(max-min))
    return 'done'
  }
  function press(id:string,goal:string,message:Message):Outcome {
    const {type,value} = message
    if (target(goal)?.kind==='hold') {
      const on = type==='note' ? value>0 : value>=64
      if (on===down.has(id)) return
      if (on) down.set(id,goal)
      else down.delete(id)
      bus.hold(goal,on)
      return 'done'
    }
    const before = last.get(id)??0
    last.set(id,value)
    // Some buttons send 127 on every press and nothing on release.
    const hit = type==='note' ? value>0 : value>=64 && (before<64 || value===127)
    if (!hit) return
    bus.trigger(goal)
    return 'done'
  }
  function handle(mapping:Mapping,message:Message):Outcome {
    let {id,value} = message
    const pair = message.type==='cc' && message.number>=32 && message.number<64
      ? `cc:${message.channel}:${message.number-32}` : ''
    if (pair && mapping[pair]?.mode==='fine') {
      const high = coarse.get(pair)
      if (high===undefined) return
      id = pair
      value += high*128
    } else if (message.type==='cc' && mapping[id]?.mode==='fine') {
      coarse.set(id,value)
      return
    }
    const item = mapping[id]
    if (!item) return
    if (item.mode==='button') return press(id,item.target,message)
    const sign = item.invert ? -1 : 1
    if (!isRelative(item.mode)) {
      const share = position(value,item.mode==='fine')
      return follow(id,item.target,item.invert ? 1-share : share)
    }
    const moved = steps(value,item.mode)*sign
    if (!moved) return
    if (target(item.target)?.kind==='turn') {
      bus.turn(item.target,isJog(item.target) ? moved/(item.ticks??usualTicks) : moved)
      return 'done'
    }
    const control = bus.control(item.target)
    if (!control) return
    const {min,max} = control
    control.write(Math.max(min,Math.min(max,control.read()+moved*(max-min)/128)))
    return 'done'
  }
  // After a reconnection the physical positions are unknown.
  function reset() {
    last.clear()
    held.clear()
    rest.clear()
    coarse.clear()
    // A wheel unplugged while it is touched must not keep the track stopped.
    for (const goal of down.values()) bus.hold(goal,false)
    down.clear()
  }
  return {handle,reset}
}
