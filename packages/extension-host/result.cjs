const { tr } = require('../language/translate.mjs')
const limits = {text:4096,items:50,line:200,actions:6,file:65536,ms:120000}
const kinds = ['txt','csv','m3u8']

const short = (value,max)=>typeof value==='string' && value.length<=max
function refuse(message) {
  throw Error(tr('Rezultat invalid: {message}',{message}))
}
function need(info,permission) {
  if (!info.permissions.includes(permission)) refuse(tr('lipsește permisiunea {permission}.',{permission}))
}

function fileName(value) {
  const clean = value.replace(/[<>:"/\\|?*\u0000-\u001f]/g,'-').replace(/^\.+/,'').slice(0,100)||'extensie'
  return kinds.includes(clean.split('.').pop().toLowerCase()) && clean.includes('.') ? clean : clean+'.txt'
}
function file(info,save) {
  need(info,'file:save')
  if (!short(save?.name,200) || !short(save.text,limits.file)) refuse(tr('fișier greșit sau prea mare.'))
  return {name:fileName(save.name),text:save.text}
}

function line(info,item) {
  const {text,detail='',track} = item??{}
  if (!short(text,limits.line) || !text || !short(detail,limits.line)) refuse(tr('rând greșit sau prea lung.'))
  if (track===undefined) return {text,detail}
  need(info,'tracks:offer')
  if (!short(track,100)) refuse(tr('piesă necunoscută.'))
  return {text,detail,track}
}
function action(info,item) {
  const {title,command,save} = item??{}
  if (!short(title,80) || !title || (command===undefined)===(save===undefined)) refuse(tr('buton greșit.'))
  if (save!==undefined) return {title,save:file(info,save)}
  if (!info.commands.some(known=>known.id===command)) refuse(tr('buton pentru o comandă nedeclarată.'))
  return {title,command}
}

// Only an answer to a command may move the mixer, because a command always starts with the user.
function mixer(info,wish,asked) {
  need(info,'mixer:control')
  if (!asked) refuse(tr('mixerul se poate mișca doar la o comandă.'))
  if (wish?.stop===true) return {stop:true}
  const {crossfader,ms} = wish??{}
  if (!Number.isFinite(crossfader) || Math.abs(crossfader)>1 || !Number.isFinite(ms) || ms<0 || ms>limits.ms)
    refuse(tr('mișcare greșită a mixerului.'))
  return {crossfader,ms}
}

// Turns the answer of an extension into plain data that the interface can draw. Nothing in it is ever run.
function result(value,info,asked=false) {
  if (typeof value==='string') value = {text:value}
  if (!value || typeof value!=='object') refuse(tr('text sau obiect așteptat.'))
  const {text='',items=[],actions=[]} = value
  if (!short(text,limits.text)) refuse(tr('text prea lung.'))
  if (!Array.isArray(items) || items.length>limits.items) refuse(tr('prea multe rânduri.'))
  if (!Array.isArray(actions) || actions.length>limits.actions) refuse(tr('prea multe butoane.'))
  const move = value.mixer===undefined ? undefined : mixer(info,value.mixer,asked)
  if (!text && !items.length && !actions.length && !move) return null
  return {...(move && {mixer:move}),text,items:items.map(item=>line(info,item)),actions:actions.map(item=>action(info,item))}
}
module.exports = {result,file}
