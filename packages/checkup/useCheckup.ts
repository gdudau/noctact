import { useCallback, useEffect, useRef, useState } from 'react'
import type { Findings } from './report'

const pace = 10000

// Follows the check while its panel is open. The check itself goes on without it.
export function useCheckup(amount:number) {
  const [findings,set] = useState<Findings>()
  const [active,run] = useState(false)
  // Counted by the check itself, between two readings of the results.
  const [remaining,count] = useState<number>()
  const [failed,fail] = useState(false)
  const last = useRef(0)
  const read = useCallback(async()=>{
    last.current = Date.now()
    try {
      set(await window.deckforge?.findings?.())
      fail(false)
    } catch {fail(true)}
  },[])
  // Tracks added or removed change what is left.
  useEffect(()=>{void read()},[read,amount])
  useEffect(()=>{
    return window.deckforge?.onCheckup?.(news=>{
      run(news.active)
      count(news.active ? news.left : undefined)
      // Comparing the tracks takes a moment in a large library, so it is not done for each one.
      if (!news.active || Date.now()-last.current>pace) void read()
    })
  },[read])
  function toggle() {
    run(!active)
    count(undefined)
    void window.deckforge?.checkup?.(!active).catch(()=>{run(false);fail(true)})
  }
  return {findings,active,remaining,failed,toggle}
}
