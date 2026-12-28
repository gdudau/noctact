import { useSyncExternalStore } from 'react'
import { WandSparkles } from 'lucide-react'
import { useKeys } from '../keyboard/useKeys'
import { tr } from '../language/translate.mjs'
import { clock, line } from './AutoMix'
import type { AutoMix } from './useAutoMix'

// Always on screen, so the keys of AutoMix work from here too.
export function Switch({on,toggle,skip,driver}:AutoMix) {
  const status = useSyncExternalStore(driver.watch,driver.read)
  useKeys('M',action=>{
    if (action==='auto') toggle()
    else if (action==='skip') skip()
    else return false
    return true
  })
  return <button className="autoSwitch" aria-pressed={on} onClick={toggle}
    aria-label={on ? tr('Oprește AutoMix') : tr('Pornește AutoMix')}
    title={(on ? tr('Oprește AutoMix') : tr('Pornește AutoMix'))+'\n'+line(status)}>
    <WandSparkles size={14}/><span>AutoMix</span>
    {status.phase==='ready' && <small>{clock(Math.max(0,status.left??0))}</small>}
  </button>
}
