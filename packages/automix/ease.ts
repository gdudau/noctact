import type { Ports } from './ports'

const length = 16000

// After a transition the new track returns slowly to its own tempo.
export function createEase({side,desk,now}:Pick<Ports,'side'|'desk'|'now'>) {
  let trip:{index:number,from:number,start:number,last:number}|undefined
  function start(index:number) {
    const from = side(index).media.defaultPlaybackRate
    trip = Math.abs(from-1)<.0005 ? undefined : {index,from,start:now(),last:from}
  }
  function step() {
    if (!trip) return
    const {index,from,last} = trip
    // A tempo changed by hand stays.
    if (Math.abs(side(index).media.defaultPlaybackRate-last)>1e-6) return stop()
    const share = Math.min(1,(now()-trip.start)/length)
    trip.last = from+(1-from)*share
    desk(index)?.bend(trip.last)
    if (share===1) stop()
  }
  function stop() {trip = undefined}
  // On its way back, a track is already counted with its own tempo.
  const goal = (index:number)=>trip?.index===index ? 1 : side(index).media.defaultPlaybackRate
  return {start,step,stop,goal}
}
