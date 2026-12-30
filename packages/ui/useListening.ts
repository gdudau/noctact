import { useEffect } from 'react'

// Lets the desktop listen to the whole library in the background. A tablet always does it by itself.
export function useListening(on:boolean,survey:boolean,online:string[]) {
  useEffect(()=>{void window.deckforge?.listen?.(on).catch(()=>{})},[on])
  // A server that connects later joins the work.
  useEffect(()=>{void window.deckforge?.survey?.(survey).catch(()=>{})},[survey,online])
}
