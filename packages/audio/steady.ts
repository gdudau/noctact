// Chromium pauses every media element when an audio output disappears, even one that only fed the
// headphones. The set must go on, so such a pause is undone. A pause asked by the app, or by the
// media keys of the system without a device change, stays.
const near = 1500

type Devices = Pick<MediaDevices,'addEventListener'|'enumerateDevices'>

export function keepPlaying(medias:HTMLMediaElement[], devices:Devices|undefined, now=()=>performance.now()) {
  if (!devices) return
  let changed = -Infinity
  const stopped = medias.map(()=>-Infinity)
  function resume(index:number) {
    stopped[index] = -Infinity
    medias[index].play().catch(()=>{ /* The deck already shows the pause. */ })
  }
  medias.forEach((media,index)=>{
    let asked = false
    const pause = media.pause.bind(media)
    media.pause = ()=>{
      stopped[index] = -Infinity
      asked = !media.paused
      pause()
    }
    media.addEventListener('pause',()=>{
      const own = asked
      asked = false
      if (own || media.ended || !media.paused) return
      if (now()-changed<near) return resume(index)
      stopped[index] = now()
      // Asking for the list makes Chromium report the change sooner.
      devices.enumerateDevices().catch(()=>[])
    })
  })
  devices.addEventListener('devicechange',()=>{
    changed = now()
    stopped.forEach((time,index)=>{if (changed-time<near) resume(index)})
  })
}
