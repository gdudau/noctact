import { groups } from '../keyboard/layout.ts'
import { isCustom } from '../keyboard/custom.ts'
import { word } from '../language/translate.mjs'

// A trigger reacts to a press, a hold also to the release. A value follows a knob or fader,
// a turn counts steps of an endless wheel.
export type Kind = 'trigger'|'hold'|'value'|'turn'
export const pressed = (kind:Kind)=>kind==='trigger' || kind==='hold'
export type Target = {id:string,name:string,kind:Kind}

const deck:[string,string,Kind][] = [
  ['volume',word('Volum'),'value'],['gain','GAIN','value'],['high',word('EQ 10 kHz'),'value'],['upper',word('EQ 3,2 kHz'),'value'],
  ['mid',word('EQ 1 kHz'),'value'],['lower',word('EQ 320 Hz'),'value'],['low',word('EQ 100 Hz'),'value'],['filter','FILTER','value'],
  ['tempo','Tempo','value'],['fxMix',word('FX · Mix'),'value'],['jog',word('Jog · rotire'),'turn'],
  ['touch',word('Jog · atingere pentru scratch'),'hold']
]
const extra:Record<string,[string,string,Kind][]> = {
  M:[['cross','Crossfader','value'],['master',word('Volum master'),'value'],
    ['blend',word('Căști · CUE–MIX'),'value'],['phones',word('Căști · volum'),'value']],
  S:[['volume',word('Volum samplere'),'value'],...Array.from({length:8},(_,i)=>['level'+i,'Sampler '+(i+1)+' · VOL','value'] as [string,string,Kind])],
  L:[['scroll',word('Răsfoire cu rotiță'),'turn']],
  A:deck,B:deck
}

export const sections = groups.map(({id,name,items})=>({
  id,name,targets:[
    ...extra[id].map(([key,label,kind])=>({id:id+key,name:label,kind})),
    ...items.map(([key,label])=>({id:id+key,name:label,kind:(/^(roll|shift)\d$/.test(key) ? 'hold' : 'trigger') as Kind}))
  ] as Target[]
}))
const all = new Map(sections.flatMap(({name,targets})=>targets.map(item=>[item.id,{...item,section:name}] as const)))
export const target = (id:string)=>all.get(id) ??
  (isCustom(id) ? {id,name:word('Comandă de extensie'),kind:'trigger' as Kind,section:word('Extensii')} : undefined)
