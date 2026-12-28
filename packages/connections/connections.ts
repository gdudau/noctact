import { useMemo, useSyncExternalStore } from 'react'
import { createConnections } from './store'

// One per window.
export const connections = createConnections(globalThis.window?.deckforge?.connections)

export function useConnections() {
  const sessions = useSyncExternalStore(connections.subscribe,connections.snapshot,connections.snapshot)
  const key = sessions.filter(item=>item.connected).map(item=>item.id).join(' ')
  // Keeps the same list while nothing connects or leaves.
  const online = useMemo(()=>key ? key.split(' ') : [],[key])
  return {sessions,online}
}
