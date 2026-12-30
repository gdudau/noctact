import { useEffect, useState, type ReactNode } from 'react'
import { ChevronRight } from 'lucide-react'

// One line for each package. The rest opens on demand, and by itself when the package is new or has a problem.
export function Row({id,name,version,lang,status,on,urgent=false,children}:{
  id:string,name:string,version:string,lang?:string,status:string,on:boolean,urgent?:boolean,children:ReactNode
}) {
  const [open,set] = useState(urgent)
  useEffect(()=>{if (urgent) set(true)},[urgent])
  return <details className="extRow" id={'ext-'+id} open={open} onToggle={e=>set(e.currentTarget.open)}>
    <summary><ChevronRight size={15}/><strong lang={lang}>{name}</strong><small>v{version}</small>
      <b className={on?'enabled':''}>{status}</b></summary>
    <div className="extMore">{children}</div>
  </details>
}

// The title of a category, with its templates on the same line.
export function Group({title,count,tools,children}:{title:string,count:number,tools?:ReactNode,children:ReactNode}) {
  return <div>
    <div className="extGroup"><h4>{title}{' '}<small>{count}</small></h4>{tools}</div>
    {children}
  </div>
}
