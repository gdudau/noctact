import { useCallback, useEffect, useState } from 'react'

const shown = 8000

// A result leaves by itself. Progress and problems stay until they are replaced or closed.
export function useNotice() {
  const [notice,set] = useState({text:'',brief:false})
  useEffect(()=>{
    if (!notice.text || !notice.brief) return
    const timer = setTimeout(()=>set({text:'',brief:false}),shown)
    return ()=>clearTimeout(timer)
  },[notice])
  const say = useCallback((text:string)=>set({text,brief:true}),[])
  const warn = useCallback((text:string)=>set({text,brief:false}),[])
  const clear = useCallback(()=>set({text:'',brief:false}),[])
  return {text:notice.text,say,warn,clear}
}
