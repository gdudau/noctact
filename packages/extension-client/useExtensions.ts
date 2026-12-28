import { useEffect, useState } from 'react'
import type { Extension } from '../extension-sdk'
import { tr } from '../language/translate.mjs'

// The list of extensions, kept fresh while the page or the panel that shows it is visible.
export function useExtensions(visible:boolean) {
  const api = globalThis.window?.deckforge?.extensions
  const [items,set] = useState<Extension[]>([])
  const [busy,wait] = useState(false)
  const [error,warn] = useState('')
  useEffect(()=>{
    if (!visible || !api) return
    const refresh = ()=>void api.list().then(set).catch(e=>warn(message(e)))
    refresh()
    return api.onChange(refresh)
  },[visible,api])

  async function perform(task:()=>Promise<Extension[]|void>) {
    warn('')
    wait(true)
    try {
      const result = await task()
      if (result) set(result)
    } catch (e) {
      warn(message(e))
    } finally { wait(false) }
  }
  return {api,items,busy,error,perform}
}

export function message(e:unknown) {
  return (e instanceof Error ? e.message : '').split('Error: ').pop() || tr('Operația a eșuat.')
}
