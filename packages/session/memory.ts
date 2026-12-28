import { readOptions, storage } from '../ui/options'
import { createMemory } from './session'

function open() {
  try {
    if (typeof window==='undefined') return createMemory(undefined,false)
    return createMemory(localStorage,readOptions(localStorage.getItem(storage)).restore)
  } catch {return createMemory(undefined,false)}
}

// One per window. The saved state is read once, before the first render.
export const memory = open()
