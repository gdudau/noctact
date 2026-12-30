import { header } from '../../audio/mp3Frames.mjs'
import { fault } from '../../recording/fault.cjs'

const rates = [44100,48000,32000]
const samples = 1152
const step = 4
const latin = (text:string)=>Uint8Array.from(text,c=>c.charCodeAt(0))

// The name of the recording, as an ID3 tag. It is short and has only simple letters.
export function titled(name:string) {
  const text = latin(name), tag = new Uint8Array(21+text.length)
  tag.set(latin('ID3\x03'))
  tag[9] = tag.length-10
  tag.set(latin('TIT2'),10)
  tag[17] = text.length+1
  tag.set(text,21)
  return tag
}

// A silent first frame that tells the players how long the file is and where each hundredth of it begins.
// Without it, the length of a file with variable bitrate is only guessed.
export function createTable(rate:number,variable:boolean) {
  const frame = new Uint8Array(1024)
  // 128 kbps leaves enough room at every rate.
  frame.set([255,251,0x90|rates.indexOf(rate)<<2,0x40])
  const {size} = header(frame,0)!
  const marks:number[] = []
  let count = 0, bytes = 0, next = 0, tail = new Uint8Array(0)
  return {
    size,
    // The sound that follows the table. A piece may end anywhere inside a frame.
    add(data:Uint8Array) {
      const from = bytes-tail.length, joined = new Uint8Array(tail.length+data.length)
      joined.set(tail)
      joined.set(data,tail.length)
      bytes += data.length
      while (next+4<=bytes) {
        const found = header(joined,next-from)
        if (!found) throw fault('MP3')
        if (count%step===0) marks.push(next)
        count++
        next += found.size
      }
      tail = joined.slice(-3)
    },
    write() {
      const data = frame.slice(0,size), view = new DataView(data.buffer), total = size+bytes
      data.set(latin(variable ? 'Xing' : 'Info'),36)
      view.setUint32(40,7)
      view.setUint32(44,count)
      view.setUint32(48,total)
      for (let i=0;i<100;i++) {
        const place = size+(marks[Math.floor(i*count/100/step)]??0)
        data[52+i] = Math.min(255,Math.floor(256*place/total))
      }
      return data
    },
    seconds:()=>count*samples/rate
  }
}
