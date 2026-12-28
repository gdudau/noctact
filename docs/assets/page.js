// Both demo tracks are 16 bars long at 124 BPM, so they stay on the beat without any correction.
const beats = 64, length = beats*60/124
const names = ['glass-harbour','night-ferry']
const file = name=>new URL(name,import.meta.url)

// The same controls follow the visitor down the page while the music plays.
const dock = document.createElement('div')
dock.className = 'dock'
dock.setAttribute('role','group')
dock.setAttribute('aria-label','Demo mix controls')
dock.append(...['.play','.fader'].map(part=>document.querySelector(part).cloneNode(true)))
document.body.append(dock)

const page = document.documentElement, still = matchMedia('(prefers-reduced-motion:reduce)')
const faders = [...document.querySelectorAll('.fader input')]
const plays = [...document.querySelectorAll('.play')], say = document.querySelector('.say')
const mixer = document.querySelector('.mixer')

let audio, sources, gains, basses, startedAt = 0, at = 0, playing = false, busy = false, mix = 0, held = false

// Both decks walk the same numbered steps. Only the steps that fit in the window are walked.
const floor = document.querySelector('.hero .dance')
let prints = [], walked = []
async function unroll() {
  if (prints.length) return
  const reply = await fetch(new URL('art/trail.svg',import.meta.url))
  if (!reply.ok) return
  const drawing = new DOMParser().parseFromString(await reply.text(),'image/svg+xml').documentElement
  drawing.setAttribute('aria-hidden','true')
  floor.replaceChildren(document.adoptNode(drawing))
  prints = [...floor.querySelectorAll('g>use')].map(use=>({use,deck:use.classList.contains('b') ? 1 : 0,step:+use.style.getPropertyValue('--n')}))
  measure()
}
function measure() {
  const seen = prints.filter(({use})=>{ const box = use.getBoundingClientRect(); return box.right>8 && box.left<innerWidth-8 })
  walked = [...new Set(seen.map(({step})=>step))].sort((a,b)=>a-b)
  last = -1
}
addEventListener('resize',measure)
const steps = [...document.querySelectorAll('.steps li')]
let last = -1
function draw() {
  const now = playing ? (audio.currentTime-startedAt+length)%length : at
  const beat = Math.floor(now*124/60)
  if (beat===last) return
  last = beat
  const here = walked[beat%walked.length]
  for (const {use,step} of prints) {
    use.classList.toggle('down',step<=here)
    use.classList.toggle('now',step===here)
  }
  // The step on the floor moves on every beat and rests on the other ones.
  steps.forEach(step=>step.classList.toggle('beat',beat%2===0))
}
function loop() {
  if (!playing || still.matches) return
  draw()
  requestAnimationFrame(loop)
}

function blend(value) {
  mix = value
  for (const fader of faders) {
    fader.value = value
    fader.setAttribute('aria-valuetext',value<.02 ? 'A leads' : value>.98 ? 'B leads' : Math.round(value*100)+'% towards B')
  }
  if (gains) {
    const now = audio.currentTime
    gains.forEach((gain,deck)=>gain.gain.setTargetAtTime(Math.cos((deck ? 1-value : value)*Math.PI/2),now,.02))
    // Two basses at once sound muddy. Only one track has it, and it changes hands in the middle.
    basses.forEach((bass,deck)=>bass.gain.setTargetAtTime((value<.5)===(deck===0) ? 0 : -30,now,.03))
  }
  // Whoever leads leaves the darker prints.
  for (const {use,deck} of prints) use.style.setProperty('--weight',(.3+.7*Math.min(1,2*(deck ? value : 1-value))).toFixed(2))
  const here = value<.12 ? 0 : value<.42 ? 1 : value<=.62 ? 2 : 3
  steps.forEach((step,i)=>step.classList.toggle('here',i===here))
}

async function load() {
  audio = new AudioContext()
  const buffers = await Promise.all(names.map(async name=>{
    const reply = await fetch(file(name+'.mp3'))
    if (!reply.ok) throw new Error(reply.status)
    return audio.decodeAudioData(await reply.arrayBuffer())
  }))
  gains = buffers.map(()=>new GainNode(audio,{gain:0}))
  basses = buffers.map(()=>new BiquadFilterNode(audio,{type:'lowshelf',frequency:170}))
  const out = new DynamicsCompressorNode(audio,{threshold:-3,ratio:12,attack:.003,release:.15})
  out.connect(audio.destination)
  gains.forEach((gain,i)=>basses[i].connect(gain).connect(out))
  sources = buffers
}
let nodes = []
async function toggle() {
  if (busy) return
  if (playing) {
    at = (audio.currentTime-startedAt)%length
    playing = false
    nodes.forEach(node=>node.stop())
  } else {
    busy = true
    try {
      if (!sources) { say.textContent = 'Loading two short tracks, 1 MB in total…'; await load() }
      await unroll().catch(()=>{})
      await audio.resume()
      startedAt = audio.currentTime+.05-at
      nodes = sources.map((buffer,i)=>{
        const node = new AudioBufferSourceNode(audio,{buffer,loop:true,loopEnd:Math.min(length,buffer.duration)})
        node.connect(basses[i])
        node.start(startedAt+at,at)
        return node
      })
      playing = started = true
      say.textContent = 'Now slide or scroll towards B.'
    } catch {
      audio?.close()
      audio = sources = gains = basses = undefined
      say.textContent = 'The tracks could not be loaded. Check your connection and press play again.'
    }
    busy = false
    blend(mix)
  }
  for (const play of plays) play.setAttribute('aria-label',playing ? 'Pause the demo mix' : 'Play the demo mix')
  page.classList.toggle('on',playing && !still.matches)
  page.classList.toggle('sound',playing)
  dockUp()
  last = -1
  if (playing) loop()
}

// Once the visitor has pressed play, the controls stay at hand, paused or not.
let gone = false, started = false
const dockUp = ()=>dock.classList.toggle('up',started && gone)
// The margin makes a mixer that only touches the edge of the window count as gone.
new IntersectionObserver(([seen])=>{ gone = !seen.isIntersecting; dockUp() },{rootMargin:'-1px'}).observe(mixer)
plays.forEach(play=>play.addEventListener('click',toggle))
faders.forEach(fader=>fader.addEventListener('input',()=>{ held = true; blend(+fader.value) }))
addEventListener('scroll',()=>{
  // Whoever has touched the crossfader keeps it.
  if (!playing || held) return
  const end = document.querySelector('#get').offsetTop-innerHeight/2
  blend(Math.max(0,Math.min(1,scrollY/end)))
},{passive:true})
// Each step can be heard on its own.
document.querySelectorAll('.hear').forEach(button=>button.addEventListener('click',async()=>{
  held = true
  blend(+button.dataset.mix)
  if (!playing) await toggle()
}))
const compare = document.querySelector('.compare')
compare.querySelector('input').addEventListener('input',event=>compare.style.setProperty('--cut',event.target.value+'%'))
blend(0)
