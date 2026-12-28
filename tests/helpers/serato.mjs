// Builds small files in the formats of Serato, as its own library and tags are written.
const be = value=>{
  const data = Buffer.alloc(4)
  data.writeUInt32BE(value)
  return data
}
const float = value=>{
  const data = Buffer.alloc(4)
  data.writeFloatBE(value)
  return data
}
export const wide = text=>Buffer.from(text,'utf16le').swap16()
export const field = (name,data)=>Buffer.concat([Buffer.from(name),be(data.length),data])

const entry = (name,data)=>Buffer.concat([Buffer.from(name+'\0'),be(data.length),data])
export function markers(cues,colour=[255,255,255]) {
  const list = Buffer.concat([Buffer.from([1,1]),entry('COLOR',Buffer.from([0,...colour])),
    ...cues.map(([pad,ms])=>entry('CUE',Buffer.concat([Buffer.from([0,pad]),be(ms),Buffer.from([0,204,0,0,0,0,0])]))),Buffer.from([0])])
  const text = list.toString('base64').replace(/=+$/,'').replace(/.{72}/g,'$&\n')
  return Buffer.concat([Buffer.from([1,1]),Buffer.from(text),Buffer.alloc(40)])
}
export const beatgrid = (marks,bpm)=>Buffer.concat([Buffer.from([1,0]),be(marks.length),
  ...marks.map(([at,beats],i)=>Buffer.concat([float(at),i<marks.length-1 ? be(beats) : float(bpm)])),Buffer.from([0])])

const wrapped = (name,data)=>Buffer.concat([Buffer.from('application/octet-stream\0\0'+name+'\0'),data])
export function id3(items,version=3) {
  const safe = n=>Buffer.from([n>>21&127,n>>14&127,n>>7&127,n&127])
  const frames = Buffer.concat(Object.entries(items).map(([name,data])=>{
    const body = Buffer.concat([Buffer.from([0]),wrapped(name,data)])
    return Buffer.concat([Buffer.from('GEOB'),version===4 ? safe(body.length) : be(body.length),Buffer.alloc(2),body])
  }))
  return Buffer.concat([Buffer.from('ID3'),Buffer.from([version,0,0]),safe(frames.length+20),frames,Buffer.alloc(20)])
}
const little = n=>{
  const data = Buffer.alloc(4)
  data.writeUInt32LE(n)
  return data
}
const coded = (name,data)=>wrapped(name,data).toString('base64').replace(/=+$/,'')
export function flac(items) {
  const keys = {'Serato Markers2':'SERATO_MARKERS_V2','Serato BeatGrid':'SERATO_BEATGRID'}
  const lines = Object.entries(items).map(([name,data])=>Buffer.from(keys[name]+'='+coded(name,data)))
  const body = Buffer.concat([little(4),Buffer.from('test'),little(lines.length),...lines.flatMap(line=>[little(line.length),line])])
  const block = (kind,data)=>Buffer.concat([Buffer.from([kind,data.length>>16,data.length>>8&255,data.length&255]),data])
  return Buffer.concat([Buffer.from('fLaC'),block(0,Buffer.alloc(34)),block(128|4,body)])
}
export function mp4(items) {
  const atom = (name,...parts)=>{
    const data = Buffer.concat(parts)
    return Buffer.concat([be(data.length+8),Buffer.from(name),data])
  }
  const list = Object.entries(items).map(([name,data])=>atom('----',atom('mean',be(0),Buffer.from('com.serato.dj')),
    atom('name',be(0),Buffer.from(name)),atom('data',be(1),be(0),Buffer.from(coded(name,data)))))
  return Buffer.concat([atom('ftyp',Buffer.from('M4A \0\0\0\0')),atom('mdat',Buffer.alloc(500)),
    atom('moov',atom('mvhd',Buffer.alloc(20)),atom('udta',atom('meta',be(0),atom('hdlr',Buffer.alloc(25)),atom('ilst',...list))))])
}
export function wav(tag) {
  const chunk = (name,data)=>Buffer.concat([Buffer.from(name),little(data.length),data,Buffer.alloc(data.length%2)])
  return Buffer.concat([Buffer.from('RIFF'),little(0),Buffer.from('WAVE'),chunk('fmt ',Buffer.alloc(16)),chunk('data',Buffer.alloc(33)),chunk('id3 ',tag)])
}
