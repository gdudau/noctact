import { big, letters, put, type Read, type Tags } from './text.ts'

const text = new TextDecoder()
type Box = {name:string,from:number,to:number}

async function* boxes(read:Read,from:number,to:number):AsyncGenerator<Box> {
  for (let at=from;at+8<=to && Number.isFinite(at);) {
    const head = await read(at,16)
    if (head.length<8) return
    let size = big(head,0), top = 8
    if (size===1) {
      size = big(head,8,8)
      top = 16
    } else if (!size) size = to-at
    if (size<top) return
    yield {name:letters(head,4,4),from:at+top,to:Math.min(to,at+size)}
    at += size
  }
}
async function find(read:Read,{from,to}:Pick<Box,'from'|'to'>,name:string) {
  for await (const box of boxes(read,from,to)) if (box.name===name) return box
}
export async function mp4(read:Read,size:number,tags:Tags) {
  let box:Box|undefined = {name:'',from:0,to:size}
  for (const name of ['moov','udta','meta']) {
    box = await find(read,box,name)
    if (!box) return
  }
  // Four bytes with the version come before the content.
  box = await find(read,{...box,from:box.from+4},'ilst')
  if (!box) return
  for await (const item of boxes(read,box.from,box.to)) {
    if (item.name!=='tmpo' && item.name!=='----') continue
    const found:Record<string,Uint8Array> = {}
    for await (const part of boxes(read,item.from,item.to))
      if (part.to-part.from<65536) found[part.name] = Uint8Array.from(await read(part.from,part.to-part.from))
    // The kind of the value and its language come first.
    const value = found.data?.subarray(8)
    if (!value) continue
    if (item.name==='tmpo') put(tags,'tmpo',String(big(value,0,value.length) || ''))
    else if (found.name) put(tags,text.decode(found.name.subarray(4)),text.decode(value))
  }
}
