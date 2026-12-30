export type Read = (at:number,length:number)=>Promise<Uint8Array>
export type Tags = Record<string,string>

export const letters = (data:Uint8Array,at:number,length:number)=>String.fromCharCode(...data.subarray(at,at+length))
export const big = (data:Uint8Array,at:number,length=4)=>{
  let value = 0
  for (let i=0;i<length;i++) value = value*256+(data[at+i]??0)
  return value
}
export const little = (data:Uint8Array,at:number)=>big(Uint8Array.of(data[at+3],data[at+2],data[at+1],data[at]),0)

// Neighbouring small questions share one trip to the disk.
export function buffered(read:Read,piece=32768):Read {
  let from = 0, kept = new Uint8Array(0)
  return async(at,length)=>{
    if (at<from || at+length>from+kept.length) {
      from = at
      kept = new Uint8Array(await read(at,Math.max(piece,length)))
    }
    return kept.subarray(at-from,at-from+length)
  }
}
// The first value of a name stays. Names differ only in case between programs.
export function put(tags:Tags,name:string,value:string) {
  const key = name.toLowerCase(), text = value.trim().slice(0,512)
  if (text && !Object.hasOwn(tags,key)) tags[key] = text
}
