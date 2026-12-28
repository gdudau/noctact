// Runs on the audio thread. It only packs samples, so nothing here waits for the disk or the page.
const frames = 12288

class Tape extends AudioWorkletProcessor {
  constructor() {
    super()
    this.clear()
    this.port.onmessage = ()=>{
      this.flush()
      this.port.postMessage(null)
      this.done = true
    }
  }
  clear() {
    this.block = new Float32Array(frames*2)
    this.used = 0
  }
  flush() {
    if (!this.used) return
    const {buffer} = this.used===this.block.length ? this.block : this.block.slice(0,this.used)
    this.port.postMessage(buffer,[buffer])
    this.clear()
  }
  process([input],[output]) {
    if (this.done) return false
    // An idle input has no channels. Silence is still written, so the recording keeps its timing.
    const [left,right=left] = input
    const count = output[0].length
    for (let i=0;i<count;i++) {
      for (const side of [left,right]) {
        this.block[this.used++] = side ? side[i] : 0
      }
      if (this.used===this.block.length) this.flush()
    }
    return true
  }
}
registerProcessor('deckforge-tape',Tape)
