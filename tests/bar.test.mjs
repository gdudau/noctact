import {test} from 'node:test'
import assert from 'node:assert/strict'
import {detectBar,wrap} from '../packages/audio/bar.mjs'
import {createTones,wide} from '../packages/audio/tones.mjs'
import {alignment,detectBeat} from '../packages/audio/beat.mjs'
import {anchorGrid,opensBar,paceGrid,scaleGrid,shiftGrid,startBar} from '../packages/audio/gridEdit.mjs'
import {barline,entry} from '../packages/automix/plan.ts'
import {matchBeat} from '../packages/ui/matchBeat.ts'

const close = (a,b,limit=1e-6)=>assert.ok(Math.abs(a-b)<=limit,a+' ≠ '+b)
function random(seed) {
  return ()=>(seed = (seed*16807)%2147483647)/2147483647
}
// Sections are given in beats: how loud the kick is, the off-beat hat and the pad under them.
function song(bpm,first,sections,seed=7,noise=.12) {
  const next = random(seed), period = 60/bpm
  const total = sections.reduce((sum,part)=>sum+part.beats,0)
  const seconds = first+total*period+.5
  const peaks = new Uint8Array(Math.ceil(seconds*120)), bands = new Uint8Array(peaks.length*3)
  let time = first
  for (const {beats,kick=0,hat=0,pad=0,snare=0} of sections) for (let n=0;n<beats;n++,time+=period) {
    const hits = [[0,n%2 ? Math.max(kick,snare) : kick,0],[.5,hat,2]]
    for (let i=Math.round(time*120);i<Math.round((time+period)*120) && i<peaks.length;i++) {
      let level = pad, band = 1
      for (const [at,power,own] of hits) {
        const late = i-Math.round((time+at*period)*120)
        const heard = late>=0 ? power*Math.exp(-.12*late) : 0
        if (heard>level) [level,band] = [heard,own]
      }
      if (i>=0) bands[i*3+band] = 255
      peaks[i] = Math.min(128,level*(1-noise+2*noise*next()))
    }
  }
  return {peaks,bands,seconds}
}
const track = [{beats:32,kick:90},{beats:32,kick:90,hat:45},{beats:32,pad:35,hat:20},{beats:64,kick:110,hat:50,pad:30},{beats:32,kick:90},{beats:32,kick:110,hat:50,pad:30},{beats:32,kick:80}]

test('începutul măsurii se găsește din schimbările de structură',()=>{
  for (const bpm of [90,124,126.4,174]) for (const pickup of [0,1,2,3]) {
    // Beats before the first bar move the answer away from the start of the file.
    const {peaks,bands,seconds} = song(bpm,.2,[{beats:pickup,hat:30},...track],bpm+pickup)
    const beat = detectBeat(peaks,seconds)
    close(beat.bpm,bpm,.05)
    const period = 60/bpm
    const bar = detectBar({peaks,bands},seconds,beat)
    assert.notEqual(bar,undefined,bpm+' +'+pickup)
    const off = wrap(bar-.2-pickup*period+2*period,4*period)-2*period
    close(off,0,.03)
  }
})

test('fără indicii care se potrivesc, măsura rămâne necunoscută',()=>{
  const beat = {bpm:120,offset:.2}
  const flat = song(120,.2,[{beats:200,kick:90,hat:40}])
  assert.equal(detectBar(flat,flat.seconds,beat),undefined)
  // Changes that fall on a different beat every time, as in a song with another metre.
  const odd = song(120,.2,[{beats:33,kick:90},{beats:33,kick:90,hat:60},{beats:33,pad:35},{beats:33,kick:110,hat:60},{beats:33,pad:30}])
  assert.equal(detectBar(odd,odd.seconds,beat),undefined)
  assert.equal(detectBar({peaks:new Uint8Array(12000),bands:new Uint8Array(36000),tones:new Uint8Array(580*wide)},100,beat),undefined)
  assert.equal(detectBar({peaks:flat.peaks.subarray(0,1200),bands:flat.bands},10,beat),undefined)
})

// Chords with a bass note, each as long as the list says, in beats.
function harmonies(bpm,first,lengths,rate=12000) {
  const period = 60/bpm, roots = [57,53,60,55], next = random(11)
  const seconds = first+lengths.reduce((sum,value)=>sum+value,0)*period
  const sound = new Float32Array(Math.ceil(seconds*rate))
  let from = first
  lengths.forEach((length,i)=>{
    const root = roots[i%4], chord = [root-24,root,root+4,root+7].map(note=>2*Math.PI*440*2**((note-69)/12)/rate)
    const to = from+length*period
    for (let at=Math.round(from*rate);at<Math.min(sound.length,Math.round(to*rate));at++)
      sound[at] = chord.reduce((sum,step)=>sum+Math.sin(step*at),0)*.15+(next()-.5)*.05
    from = to
  })
  const tones = createTones(rate)
  for (let at=0;at<sound.length;at+=5000) tones.feed(sound.subarray(at,at+5000))
  return {tones:tones.result(),peaks:new Uint8Array(Math.ceil(seconds*120)).fill(60),seconds}
}

test('fără schimbări de volum, măsura se găsește din schimbarea acordurilor',()=>{
  for (const [bpm,rate] of [[90,12000],[128,12000],[174,44100]]) for (const pickup of [1,2,3]) {
    const wave = harmonies(bpm,.2,[pickup,...Array(24).fill(4)],rate), period = 60/bpm
    const bar = detectBar(wave,wave.seconds,{bpm,offset:.2})
    assert.notEqual(bar,undefined,bpm+' +'+pickup)
    close(wrap(bar-.2-pickup*period+.1,4*period),.1)
  }
})

test('acordurile în măsuri de trei bătăi nu dau o măsură de patru',()=>{
  const waltz = harmonies(120,.2,Array(48).fill(3))
  assert.equal(detectBar(waltz,waltz.seconds,{bpm:120,offset:.2}),undefined)
})

test('când structura și acordurile se contrazic, măsura rămâne necunoscută',()=>{
  const loud = song(120,.2,track), chords = harmonies(120,.2,[2,...Array(47).fill(4)])
  const beat = {bpm:120,offset:.2}
  assert.notEqual(detectBar(loud,loud.seconds,beat),undefined)
  assert.equal(detectBar({...loud,tones:chords.tones},loud.seconds,beat),undefined)
})

test('corecțiile grilei păstrează prima bătaie din măsură',()=>{
  const beat = {bpm:120,offset:.1,bar:1.1}
  const moved = shiftGrid(beat,-.2)
  close(moved.offset,.4)
  close(moved.bar,.9)
  close(anchorGrid(beat,61.13).bar,1.13)
  assert.ok(opensBar(beat,61.1) && !opensBar(beat,61.6))
  const chosen = startBar({bpm:120,offset:.1},60.2)
  close(chosen.bar,wrap(60.1,2))
  assert.equal(chosen.offset,.1)
  // At 61.6 the beat is the second of its bar, before and after the new tempo.
  const faster = paceGrid(beat,124,61.6)
  assert.ok(opensBar(faster,61.6-60/124) && !opensBar(faster,61.6))
  close(scaleGrid(beat,2).bar,1.1%1)
  close(scaleGrid(beat,.5).bar,1.1)
  assert.ok(!('bar' in shiftGrid({bpm:120,offset:.1},1)))
})

test('alinierea pe măsuri potrivește primele bătăi, inclusiv la 87 și 174 BPM',()=>{
  const plain = {bpm:120,offset:.1,bar:.6}, other = {bpm:126,offset:.2,bar:.2}
  const {time} = alignment(plain,other,30,61.3,1,true)
  const number = (beat,at)=>wrap((at-beat.bar)*beat.bpm/60,4)
  close(number(plain,time),number(other,61.3))
  const slow = {bpm:87,offset:.1,bar:.1}, fast = {bpm:174,offset:.25,bar:.25+60/174}
  for (const [target,source] of [[slow,fast],[fast,slow]]) {
    // At the beginning of a bar of the slower track, a bar of the faster one begins too.
    const at = slow.bar+20*4*60/87
    const reference = source===slow ? at : source.bar+41*4*60/174
    const result = alignment(target,source,40,reference,1,true)
    assert.ok(Math.min(number(target,result.time),4-number(target,result.time))<1e-6 || target===slow && Math.abs(number(target,result.time)-2)<1e-6)
  }
  assert.equal(alignment(plain,{bpm:126,offset:.2},30,61.3,1,true).time,alignment(plain,other,30,61.3,1).time)
})

test('intrarea și pornirea tranziției cad pe început de măsură',()=>{
  const beat = {bpm:120,offset:.1,bar:1.1}
  assert.equal(entry(0,beat),1.1)
  assert.equal(entry(1.15,beat),1.1)
  close(entry(1.4,beat),3.1)
  assert.equal(barline(beat,52),51.1)
  close(barline(beat,52.9),53.1)
  close(barline(beat,52.8),51.1)
})

test('SYNC înainte de începutul fișierului sare la următoarea poziție potrivită',()=>{
  const beat = {bpm:120,offset:0,bar:0}
  const media = {currentTime:0,paused:true}, other = {currentTime:7.5,paused:false,defaultPlaybackRate:1}
  matchBeat({media,other,beat,master:beat,duration:100,bars:true,bend() {},exit() {},settling:{}})
  assert.equal(media.currentTime,1.5)
})
