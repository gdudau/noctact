import { useEffect, useRef, useState } from 'react'
import { Play, X } from 'lucide-react'
import type { Glide } from '../audio/glide'
import { customId, customParts } from '../keyboard/custom'
import { shortcut } from '../keyboard/layout'
import { useKeys } from '../keyboard/useKeys'
import type { SavedFile, Shown, State } from '../extension-sdk'
import { Outcome, type Offer } from './Outcome'
import { message, useExtensions } from './useExtensions'
import { tr } from '../language/translate.mjs'
import './shelf.css'

type Answer = {title:string,shown:NonNullable<Shown>}

// The enabled extensions, next to the library, with their commands and results.
export function Shelf({visible,snapshot,configure,glide,say,...offer}:Offer&{visible:boolean,glide:Glide,say:(text:string)=>void,snapshot:()=>State,configure:()=>void}) {
  const {api,items,busy,error,perform} = useExtensions(true)
  const [answers,answer] = useState<Record<string,Answer|undefined>>({})
  const [saved,note] = useState('')
  const mover = useRef('')
  const enabled = items.filter(item=>item.enabled && item.kind==='tool')
  // A move ends together with the extension that asked for it.
  useEffect(()=>{
    if (!mover.current || enabled.some(item=>item.id===mover.current && !item.problem)) return
    mover.current = ''
    glide.stop()
  },[items])
  async function ask(id:string,command:string) {
    const shown = await api!.run(id,command,snapshot())
    const move = shown?.mixer
    if (move) mover.current = id
    if (move?.stop) glide.stop()
    else if (move) glide.start(move.crossfader,move.ms/1000)
    return shown?.text || shown?.items.length || shown?.actions.length ? shown : null
  }
  function run(id:string,command:string,quiet=false) {
    const {name,commands} = enabled.find(item=>item.id===id)!
    const {title} = commands.find(entry=>entry.id===command)!
    return perform(async()=>{
      note('')
      try {
        const shown = await ask(id,command)
        answer(old=>({...old,[id]:shown ? {title,shown} : undefined}))
        if (quiet && shown) say(name+' · '+(shown.text.split('\n')[0] || title))
      } catch (e) {
        if (quiet) say(name+' · '+message(e))
        throw e
      }
    })
  }
  // Keys and controllers work with the panel closed, so their answers also reach the status line.
  const layout = useKeys('E',action=>{
    const {extension='',command} = customParts('E'+action)??{}
    if (!enabled.find(item=>item.id===extension)?.commands.some(item=>item.id===command)) return false
    void run(extension,command!,!visible)
    return true
  })
  if (!api) return <p>{tr('Extensiile sunt disponibile în aplicația desktop.')}</p>
  const save = (id:string,file:SavedFile)=>perform(async()=>{
    note('')
    const name = await api.save(id,file)
    if (name) note(tr('Salvat: {name}',{name}))
  })
  return <div className="shelf">
    {error && <div role="alert">{error}</div>}
    <div role="status">{saved}</div>
    {!enabled.length && <p>{tr('Nicio extensie activă. Auto-Crossfader, Potriviri și Jurnal de set sunt incluse și se activează din Setări.')}</p>}
    {enabled.map(item=>{
      const {id,commands,shown,problem} = item
      const shared = {offer,busy,run:(command:string)=>void run(id,command),save:(file:SavedFile)=>void save(id,file)}
      const reply = answers[id]
      const key = (command:string)=>{
        const text = shortcut(layout,customId(id,command))
        return text && <kbd>{text}</kbd>
      }
      return <section key={id} aria-label={item.name}>
        <h4>{item.name}</h4>
        {problem && <div role="alert">{problem}
          <button disabled={busy} onClick={()=>perform(()=>api.change(id,'restart'))}>{tr('Repornește')}</button></div>}
        {!!commands.length && <div className="extButtons">
          {commands.map(command=><button key={command.id} disabled={busy}
            onClick={()=>shared.run(command.id)}><Play size={13}/>{command.title}{key(command.id)}</button>)}
        </div>}
        {reply && <div className="extAnswer">
          <div><strong>{reply.title}</strong><button title={tr('Închide rezultatul')} aria-label={tr('Închide rezultatul')}
            onClick={()=>answer(old=>({...old,[id]:undefined}))}><X size={13}/></button></div>
          <Outcome {...shared} shown={reply.shown}/>
        </div>}
        {shown && <Outcome {...shared} shown={shown}/>}
      </section>
    })}
    <button onClick={configure}>{tr('Setările extensiilor')}</button>
  </div>
}
