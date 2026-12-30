import type { Track } from '../sources/local'
import { openFile } from './exact.mjs'

// A length of zero plays to the end of the track. Both values are seconds.
export type Take = {start:number,length:number}
const slope = .005
const tail = 30
const patience = 15000

// One pad. A local file waits already open at its start, so it answers at once. A remote one is opened
// when it is asked for, because eight idle pads would hold eight connections.
export function createSample(output:AudioNode,track:Track,first:Take,finish:(failed:boolean)=>void) {
  const ctx = output.context as AudioContext
  const gate = ctx.createGain(), volume = ctx.createGain()
  gate.gain.value = 0
  gate.connect(volume).connect(output)
  let take = first
  let media:HTMLAudioElement|undefined
  let source:AudioNode|undefined
  let url = ''
  let forget = ()=>{}
  let ready = false, sounding = false
  let limit:ReturnType<typeof setTimeout>|undefined
  let startup:ReturnType<typeof setTimeout>|undefined
  let rest:ReturnType<typeof setTimeout>|undefined

  function calm() {
    clearTimeout(limit)
    clearTimeout(startup)
    clearTimeout(rest)
    limit = undefined
  }
  function shut() {
    forget()
    if (!media) return
    media.onloadedmetadata = media.onended = media.onerror = media.onplaying = null
    media.pause()
    source?.disconnect()
    media.removeAttribute('src')
    media.load()
    if (url.startsWith('blob:')) URL.revokeObjectURL(url)
    url = ''
    media = undefined
    ready = false
  }
  function fail() {
    calm()
    shut()
    if (!sounding) return
    sounding = false
    finish(true)
  }
  function open() {
    const player = media = new Audio()
    source = ctx.createMediaElementSource(player)
    source.connect(gate)
    if (track.url) player.crossOrigin = 'anonymous'
    player.onerror = fail
    player.onended = stop
    player.onplaying = ()=>{
      clearTimeout(startup)
      if (sounding && take.length) limit ??= setTimeout(stop,take.length*1000)
    }
    player.onloadedmetadata = ()=>{
      ready = true
      if (sounding) go()
      else player.currentTime = take.start
    }
    player.preload = 'auto'
    const load = (address:string)=>{player.src = url = address}
    if (track.url && !track.url.startsWith('https:')) load(track.url)
    else forget = openFile(track.url ?? track.file as File,load)
  }
  function go() {
    if (take.start>=media!.duration) return fail()
    if (media!.currentTime!==take.start) media!.currentTime = take.start
    gate.gain.cancelScheduledValues(ctx.currentTime)
    gate.gain.setTargetAtTime(1,ctx.currentTime,slope)
    // A pad stopped before it was heard is not a failure.
    media!.play().catch(error=>{if (error?.name!=='AbortError') fail()})
  }
  function play() {
    if (sounding) return
    calm()
    sounding = true
    startup = setTimeout(fail,patience)
    ctx.resume().catch(fail)
    if (!media) open()
    else if (ready) go()
  }
  function stop() {
    if (!sounding) return
    sounding = false
    calm()
    gate.gain.cancelScheduledValues(ctx.currentTime)
    gate.gain.setTargetAtTime(0,ctx.currentTime,slope)
    rest = setTimeout(()=>{
      if (track.source) return shut()
      media?.pause()
      if (media && ready) media.currentTime = take.start
    },tail)
    finish(false)
  }
  return {
    play,stop,
    prepare() {if (!media && !track.source) open()},
    tune(next:Take) {
      take = next
      if (media && ready && !sounding) media.currentTime = take.start
    },
    level(value:number) {volume.gain.setTargetAtTime(value,ctx.currentTime,.01)},
    close() {
      stop()
      calm()
      shut()
      gate.disconnect()
      volume.disconnect()
    }
  }
}
export type Sample = ReturnType<typeof createSample>
