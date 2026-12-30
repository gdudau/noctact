import { word } from '../language/translate.mjs'

export type Output = {id:number,name:string,kind:string}
// Routed tells where the sound really went.
export type Place = Output&{playing:boolean,routed:Output|null}
export type Trial = {
  list():Place[]
  start(id:number,notes:number):boolean
  stop(id:number):void
  about():Record<string,string>
  copy(text:string):void
}
export const kinds:Record<string,string> = {
  speaker:word('Difuzorul dispozitivului'),wired:word('Mufă de căști'),usb:'USB',bluetooth:'Bluetooth',hdmi:'HDMI',other:word('Altă ieșire')
}
export const answers = [
  {id:'separate',name:word('Fiecare ieșire redă doar notele ei')},
  {id:'mixed',name:word('Toate notele se aud în același loc')},
  {id:'one',name:word('Se aude doar una dintre ieșiri')},
  {id:'none',name:word('Nu se aude nimic')}
]
export const moved = ({id,playing,routed}:Place)=>playing && !!routed && routed.id!==id

// The console plays one note, and the outputs two, three and so on, so each can be recognised by counting.
export const notes = (index:number)=>Math.min(index+2,6)

// Plain English, because it is read by the developer. The person sees it before sending it.
export function report(about:Record<string,string>,places:Place[],{page,split,heard}:{page:boolean,split:boolean,heard:string}) {
  return [
    'NOCTACT output test',
    `${about.model}, Android ${about.android}, ${about.rate} Hz, ${about.frames} frames`,
    ...places.map(place=>`- ${place.kind} "${place.name}": `+(!place.playing ? 'off' : !place.routed ? 'playing, route unknown' :
      moved(place) ? `playing, MOVED to ${place.routed.kind} "${place.routed.name}"` : 'playing, route correct')),
    `- console: ${page ? 'playing' : 'off'}`,`- left/right: ${split ? 'playing' : 'off'}`,`Heard: ${heard || 'no answer'}`
  ].join('\n')
}

// Two seconds with short notes, repeated until it is stopped. The left side can have another number of notes than the right one.
export function pulse(left:number,right=left) {
  const ctx = new AudioContext(), rate = ctx.sampleRate, buffer = ctx.createBuffer(2,rate*2,rate)
  const [length,fade] = [.15*rate,.01*rate]
  for (const [side,count] of [left,right].entries()) {
    const data = buffer.getChannelData(side)
    for (let note=0;note<count;note++) for (let i=0;i<length;i++)
      data[Math.floor(note*rate/4)+i] = .25*Math.min(1,i/fade,(length-i)/fade)*Math.sin(2*Math.PI*330*count*i/rate)
  }
  const source = new AudioBufferSourceNode(ctx,{buffer,loop:true})
  source.connect(ctx.destination)
  source.start()
  void ctx.resume()
  return ()=>void ctx.close()
}
