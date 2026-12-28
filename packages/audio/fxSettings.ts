export const names = ['Echo','Reverb','Flanger','Delay'] as const
export type Effect = typeof names[number]
export const beats = [.25,.5,.75,1,1.5,2]
export const defaults = {
  Echo: {mix:30, control:3},
  Reverb: {mix:24, control:55},
  Flanger: {mix:40, control:25},
  Delay: {mix:30, control:320}
}
export type Settings = {mix:number,control:number}

export function parameter(effect:Effect,value:number,bpm?:number) {
  switch (effect) {
    case 'Echo': {
      const tempo = bpm && bpm>0 ? bpm : 120
      const seconds = Math.min(2,beats[value]*60/tempo)
      return {value:seconds, text:Math.round(seconds*1000)+' ms', min:0,max:5,step:1}
    }
    case 'Delay':
      return {value:value/1000,text:value+' ms',min:40,max:1200,step:5}
    case 'Flanger':
      return {value:value/100,text:(value/100).toFixed(2)+' Hz',min:5,max:200,step:1}
    case 'Reverb': {
      const hz = Math.round(600*24**(value/100))
      return {value:hz,text:(hz/1000).toFixed(1)+' kHz',min:0,max:100,step:1}
    }
  }
}
