import { sampleTime } from '../audio/visual.mjs'
import { beatTimes, opensBar } from '../audio/gridEdit.mjs'
import type { Beat } from './useWave'
import type { Skin } from '../theme/current'

export function surface(canvas:HTMLCanvasElement) {
  const {clientWidth:w,clientHeight:h} = canvas
  const scale = Math.min(2,window.devicePixelRatio || 1)
  if (canvas.width !== Math.round(w*scale) || canvas.height !== Math.round(h*scale)) {
    canvas.width = Math.round(w*scale)
    canvas.height = Math.round(h*scale)
  }
  const ctx = canvas.getContext('2d')!
  ctx.setTransform(scale,0,0,scale,0,0)
  ctx.clearRect(0,0,w,h)
  return {ctx,w,h}
}

export function paint(ctx:CanvasRenderingContext2D, peaks:Uint8Array, width:number,
  center:number, height:number, start:number, end:number, color:string, tint?:Skin['tint'], bands?:Uint8Array) {
  ctx.fillStyle = color
  const step = (end-start)*peaks.length/width
  for (let x=0;x<width;x+=2) {
    const from = start*peaks.length + x*step
    const to = Math.min(peaks.length,Math.ceil(from+2*step))
    let max = 0, low = 0, mid = 0, high = 0
    for (let j=Math.max(0,Math.floor(from));j<to;j++) {
      max = Math.max(max,peaks[j])
      if (!bands) continue
      // Louder pieces weigh more in the colour of a bar.
      low += bands[j*3]*peaks[j]
      mid += bands[j*3+1]*peaks[j]
      high += bands[j*3+2]*peaks[j]
    }
    const amp = Math.sqrt(max/128)*height*.48
    if (!amp) continue
    if (bands && tint) {
      const scale = 255/Math.max(low,mid,high,1)
      ctx.fillStyle = tint(low*scale,mid*scale,high*scale)
    }
    ctx.fillRect(x,center-amp,1.6,2*amp)
  }
}

export function interval(media:HTMLAudioElement, span:number) {
  const at = (fraction:number) =>
    sampleTime(media.currentTime,fraction,span,media.playbackRate)/media.duration
  return [at(0),at(1)]
}

// Each deck keeps its half of the plot, so the two grids stay apart when waves overlap.
export function paintBeats(ctx:CanvasRenderingContext2D, beat:Beat, width:number,
  top:number, height:number, from:number, to:number, duration:number, ink:string) {
  for (const time of beatTimes(beat,from,Math.min(to,duration))) {
    // The first beat of a bar is wider. The others step back only when bars are known.
    const first = opensBar(beat,time)
    ctx.fillStyle = first ? ink : ink+(beat.bar===undefined ? 'b8' : '80')
    ctx.fillRect(Math.round((time-from)/(to-from)*width)-Number(first),top,first ? 3 : 1,height)
  }
}
