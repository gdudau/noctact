const { extname } = require('node:path')
const { colours } = require('./rekordbox.cjs')
const { moved } = require('../../packages/library/moved.mjs')

// Rekordbox plays only these.
const kinds = {mp3:'MP3 File',wav:'WAV File',flac:'FLAC File',m4a:'M4A File',aac:'AAC File'}
const kind = path=>kinds[extname(path).slice(1).toLowerCase()]
const signs = {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'}
// Control characters are not allowed in XML, not even escaped.
const safe = text=>String(text).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff]/g,'')
  .replace(/[&<>"']/g,sign=>signs[sign]).replace(/[\t\r\n]/g,' ')
const tag = (name,data)=>'<'+name+Object.entries(data).filter(([,value])=>value!==null && value!==undefined)
  .map(([key,value])=>` ${key}="${safe(value)}"`).join('')
const place = path=>'file://localhost/'+path.replace(/^\//,'').split('/')
  .map((part,i)=>i===0 && /^[a-z]:$/i.test(part) ? part : encodeURIComponent(part)).join('/')

function beat({userBpm:bpm,userOffset:offset,userBar:bar}) {
  if (!bpm || offset===null) return
  const number = bar===null ? 0 : Math.round((offset-bar)*bpm/60)
  return tag('TEMPO',{Inizio:offset.toFixed(3),Bpm:bpm.toFixed(4),Metro:'4/4',Battito:(number%4+4)%4+1})+'/>'
}
function song(track,cues,{from,to}) {
  const {id,path,title,artist,album,duration,size,bpm,key,rating,tags} = track
  // Rekordbox keeps one colour, so the first label is written.
  const slot = colours.findIndex((_,i)=>tags>>i&1)
  const open = tag('TRACK',{TrackID:id,Name:title,Artist:artist??'',Album:album??'',Kind:kind(path),Size:size,
    TotalTime:duration ? Math.round(duration) : undefined,AverageBpm:bpm?.toFixed(2),Rating:(rating??0)*51,
    Location:place(moved(path,from,to)),Tonality:key??'',
    Colour:slot<0 ? undefined : '0x'+colours[slot].toString(16).toUpperCase().padStart(6,'0')})
  const inside = [beat(track),...cues.map(({slot,position})=>
    tag('POSITION_MARK',{Name:'',Type:0,Start:position.toFixed(3),Num:slot})+'/>')].filter(Boolean)
  return inside.length ? [open+'>',...inside.map(line=>'  '+line),'</TRACK>'] : [open+'/>']
}
// "Club / Friday" is written as the playlist Friday in the folder Club, as it was before an import.
function shelve(lists) {
  const top = {folders:new Map(),lists:[]}
  for (const list of lists) {
    const parts = list.name.split(' / ').map(part=>part.trim()).filter(Boolean)
    let node = top
    for (const part of parts.slice(0,-1)) {
      if (!node.folders.has(part)) node.folders.set(part,{folders:new Map(),lists:[]})
      node = node.folders.get(part)
    }
    node.lists.push({...list,name:parts.at(-1)??list.name})
  }
  return top
}
function shelf(name,{folders,lists}) {
  return [tag('NODE',{Type:0,Name:name,Count:folders.size+lists.length})+'>',
    ...[...folders].flatMap(([name,node])=>shelf(name,node)),
    ...lists.flatMap(({name,tracks})=>[tag('NODE',{Name:name,Type:1,KeyType:0,Entries:tracks.length})+'>',
      ...tracks.map(id=>tag('TRACK',{Key:id})+'/>'),'</NODE>']),
    '</NODE>']
}

// The tracks that Rekordbox cannot play are left out, also from the playlists.
function compose({tracks,cues,lists},base={from:'',to:''}) {
  const known = tracks.filter(({path})=>kind(path))
  const ids = new Set(known.map(({id})=>id)), marks = new Map()
  for (const cue of cues) marks.set(cue.id,[...marks.get(cue.id)??[],cue])
  const kept = lists.map(({name,tracks})=>({name,tracks:tracks.filter(id=>ids.has(id))})).filter(({tracks})=>tracks.length)
  const text = ['<?xml version="1.0" encoding="UTF-8"?>','<DJ_PLAYLISTS Version="1.0.0">',
    tag('PRODUCT',{Name:'NOCTACT',Version:'1.0.0',Company:'dGa'})+'/>',
    tag('COLLECTION',{Entries:known.length})+'>',...known.flatMap(track=>song(track,marks.get(track.id)??[],base)),'</COLLECTION>',
    '<PLAYLISTS>',...shelf('ROOT',shelve(kept)),'</PLAYLISTS>','</DJ_PLAYLISTS>',''].join('\n')
  return {text,count:known.length,made:kept.length,refused:tracks.length-known.length}
}
module.exports = {compose}
