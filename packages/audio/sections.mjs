import { beats, wrap } from './bar.mjs'

// A shorter change is a fill, not a section. In bars.
const least = 4
// The bass of a full section reaches this share of the usual strong bass of the track.
const strong = .5

/** @typedef {{kind:'intro'|'full'|'pause'|'outro',start:number,end:number}} Section */
/** @typedef {{bpm:number,offset:number,bar?:number}|undefined} Beat */

const ordered = values=>[...values].sort((a,b)=>a-b)
const high = values=>ordered(values)[Math.floor(values.length*.8)]

// The bass and the whole level of each beat.
function levels(peaks,bands,hz,start,period,count) {
  const low = new Float64Array(count), all = new Float64Array(count)
  for (let n=0;n<count;n++) {
    const from = Math.round((start+n*period)*hz), to = Math.min(peaks.length,Math.round((start+(n+1)*period)*hz))
    let bass = 0, sum = 0
    for (let i=from;i<to;i++) {
      const total = bands[i*3]+bands[i*3+1]+bands[i*3+2]
      if (total) bass += (peaks[i]*bands[i*3]/total)**2
      sum += peaks[i]**2
    }
    low[n] = Math.sqrt(bass/Math.max(1,to-from))
    all[n] = Math.sqrt(sum/Math.max(1,to-from))
  }
  return {low,all}
}

// One value for each bar. The median hides a single missing kick.
const bars = (values,count)=>Array.from({length:count},(_,n)=>ordered(values.subarray(n*beats,(n+1)*beats))[beats/2])

// Joins the runs that are too short with what surrounds them, the shortest first.
function runs(full) {
  const list = /** @type {{on:boolean,from:number,to:number}[]} */([])
  full.forEach((on,i)=>{
    if (list.at(-1)?.on===on) list[list.length-1].to = i+1
    else list.push({on,from:i,to:i+1})
  })
  for (;;) {
    const short = list.filter(({from,to})=>to-from<least).sort((a,b)=>a.to-a.from-b.to+b.from)[0]
    if (!short || list.length<2) return list
    const at = list.indexOf(short), before = list[at-1], after = list[at+1]
    if (before) before.to = after ? after.to : short.to
    else after.from = short.from
    list.splice(at,before && after ? 2 : 1)
  }
}

// The beat around a limit where the bass changes most. With known bars it is the first beat of one.
function settle(low,near,rises,whole) {
  const mean = (from,to)=>low.subarray(Math.max(0,from),to).reduce((sum,value)=>sum+value,0)/(to-Math.max(0,from))
  let best = near, most = -Infinity
  for (let at=near-beats;at<=near+beats;at+=whole ? beats : 1) {
    if (at<beats || at>low.length-beats) continue
    const change = (mean(at,at+beats)-mean(at-beats,at))*(rises ? 1 : -1)
    // Of two equal places, the one found first by the bars stays.
    if (change>most+1e-9 || at===near && change>=most-1e-9) {
      most = change
      best = at
    }
  }
  return best
}

/** Where the track is full, where it rests and where it begins and ends. Only what the bass shows clearly: a verse and
 * a chorus often sound alike to a measurement, so they are not named.
 * @param {ArrayLike<number>} peaks @param {ArrayLike<number>} bands @param {number} seconds
 * @param {Beat} beat @returns {Section[]} */
export function sections(peaks,bands,seconds,beat) {
  if (!beat || !peaks.length) return []
  const period = 60/beat.bpm, start = wrap(beat.bar??beat.offset,beats*period)
  const count = Math.floor((seconds-start)/period/beats)
  if (count<4*least) return []
  const {low,all} = levels(peaks,bands,peaks.length/seconds,start,period,count*beats)
  const bass = bars(low,count), loud = bars(all,count)
  const bottom = strong*high(bass), floor = strong*high(loud)
  if (!(bottom>0)) return []
  const list = runs(bass.map((value,i)=>value>=bottom && loud[i]>=floor))
  const first = list.findIndex(({on})=>on), last = list.findLastIndex(({on})=>on)
  // Without a rest, a beginning or an end there is nothing to show.
  if (first<0 || list.length<2) return []
  const limits = list.map(({on,from},i)=>i ? start+settle(low,from*beats,on,beat.bar!==undefined)*period : 0)
  return list.map(({on},i)=>({
    kind:on ? 'full' : i<first ? 'intro' : i>last ? 'outro' : 'pause',
    start:limits[i],end:limits[i+1]??seconds
  }))
}

/** The places worth a Hot Cue, in the order of the track.
 * @param {Section[]} list @param {Beat} beat
 * @returns {{kind:'start'|'full'|'pause'|'return'|'outro',time:number}[]} */
export function proposals(list,beat) {
  if (!beat || !list.length) return []
  const length = beats*60/beat.bpm
  const full = list.find(({kind})=>kind==='full')
  // The longest rest is the break of the track.
  const rest = list.filter(({kind})=>kind==='pause').sort((a,b)=>b.end-b.start-a.end+a.start)[0]
  const outro = list.find(({kind})=>kind==='outro')
  const found = [{kind:'start',time:wrap(beat.bar??beat.offset,length)},full && {kind:'full',time:full.start},
    rest && {kind:'pause',time:rest.start},rest && {kind:'return',time:rest.end},outro && {kind:'outro',time:outro.start}]
  // A track that is full from its first bar needs one cue there, not two.
  return /** @type {any} */(found.filter((item,i)=>item && (!i || item.time>length/2+found[0].time)))
}
