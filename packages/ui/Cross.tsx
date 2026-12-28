import { useEffect, useState } from 'react'
import type { Engine } from '../audio/engine'
import { crossPosition, shortcut } from '../keyboard/layout'
import { useKeys } from '../keyboard/useKeys'
import { useControl } from '../midi/useControl'
import { useLevel } from '../session/useLevel'
import { Fader } from './Fader'
import { tr } from '../language/translate.mjs'

export function Cross({engine,step}:{engine:Engine,step:number}) {
  const {glide} = engine
  const [position,fade,follow] = useLevel('cross',engine.crossfade)
  const [target,aim] = useState<number>()
  // While the engine moves the crossfader, the thumb only reports where it is.
  useEffect(()=>{
    let timer:ReturnType<typeof setInterval>|undefined
    function report() {
      const now = glide.read()
      follow(+now.position.toFixed(3))
      aim(now.target)
      if (now.target===undefined) {
        clearInterval(timer)
        timer = undefined
      } else timer ??= setInterval(report,33)
    }
    const leave = glide.watch(report)
    return ()=>{
      leave()
      clearInterval(timer)
    }
  },[glide])
  useControl('Mcross',{value:position,min:-1,max:1,step:.01,change:fade,touch:glide.stop})
  const layout = useKeys('M',action=>{
    const value = crossPosition(position,action,step)
    if (value===undefined) return false
    fade(value)
    return true
  })
  const goal = target===undefined ? undefined : target<0 ? 'A' : target>0 ? 'B' : 'centru'
  const hint = goal ? tr('Tranziție automată spre {goal}. Atinge crossfaderul pentru a o opri.',{goal}) :
    ['Mleft','Mcenter','Mright'].map(a=>shortcut(layout,a)||'—').join('  ·  ')
  return <div className="cross" title={hint} data-auto={goal}>
    <b className="a">A</b>
    <Fader min={-1} max={1} step={.01} value={position} label="Crossfader" neutral={0} change={fade} grab={glide.stop}/>
    <b className="b">B</b>
  </div>
}
