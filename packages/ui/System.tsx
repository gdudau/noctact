import { useEffect, useState } from 'react'
import { tr } from '../language/translate.mjs'

type Stats = { cpu:number, ram:number }
export function System() {
  const [stats,set] = useState<Stats>()
  useEffect(() => {
    const desktop = window.deckforge
    if (!desktop) return
    const update = () => desktop.metrics().then(set).catch(() => set(undefined))
    update()
    const timer = setInterval(update,2000)
    return () => clearInterval(timer)
  },[])
  if (!stats) return null
  return <div className="stats" title={tr('Procese Electron • RAM rezidentă cumulată, inclusiv pagini partajate')}>
    CPU <b>{stats.cpu.toFixed(1)}%</b>{' '}RAM <b>{Math.round(stats.ram)+' MiB'}</b>
  </div>
}
