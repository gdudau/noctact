import type { MouseEvent } from 'react'
import { tr } from '../language/translate.mjs'
import type { Track } from '../sources/local'
import type { Upkeep } from '../ui/useUpkeep'
import './stars.css'

const steps = [1,2,3,4,5]
const said = (value:number)=>value ? tr('Rating: {value} din 5',{value}) : tr('Fără rating')

// Pressing the current rating again removes it.
export function Stars({tracks,rate,done}:{tracks:Track[],rate:Upkeep['rate'],done?:()=>void}) {
  const first = tracks[0].rating??0
  const value = tracks.every(track=>(track.rating??0)===first) ? first : 0
  return <div className="stars" role="group" aria-label={said(value)}>
    {steps.map(step=><button key={step} data-on={step<=value} aria-pressed={step===value}
      aria-label={tr('Rating {step}',{step})} title={step===value ? tr('Șterge ratingul') : tr('Rating {step}',{step})}
      onClick={()=>{
        done?.()
        void rate(tracks,step===value ? null : step)
      }}>★</button>)}
  </div>
}

// One element instead of five buttons in every row. The menu of the row does the same from the keyboard.
export function RateCell({track,rate}:{track:Track,rate:Upkeep['rate']}) {
  const value = track.rating??0
  function press(e:MouseEvent<HTMLElement>) {
    e.stopPropagation()
    const {left,width} = e.currentTarget.getBoundingClientRect()
    const step = Math.min(5,Math.max(1,Math.ceil((e.clientX-left)/width*5)))
    void rate([track],step===value ? null : step)
  }
  return <div role="gridcell" className="rateCell" title={said(value)}><span role="img" aria-label={said(value)} onClick={press}>
    {steps.map(step=><i key={step} data-on={step<=value}>★</i>)}</span></div>
}
