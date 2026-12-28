const { shiftGrid } = require('../../packages/audio/gridEdit.mjs')

// What the collections of other programs have in common.
const longest = 72

// NOCTACT keeps one tempo for a track, so a grid that follows a live drummer is left to the detection.
// The start is a beat, in seconds, and its number in the bar goes from one to four, when it is known.
function grid(tempos,start,beat) {
  const [bpm] = tempos
  if (!(bpm>=20 && bpm<=400) || !Number.isFinite(start)) return
  if (tempos.some(other=>!(Math.abs(other-bpm)<=.02))) return
  return shiftGrid({bpm,offset:0,...(beat>=1 && beat<=4 && {bar:-(beat-1)*60/bpm})},start)
}
// Hot cues keep their pads. Memory cues, marked with -1, are used only by a track without hot cues.
function cues(marks) {
  const placed = marks.filter(({at})=>at>=0)
  const hot = placed.filter(({pad})=>pad>=0 && pad<8)
  return hot.length ? hot.map(({pad,at})=>[pad,at]) :
    placed.filter(({pad})=>pad===-1).sort((a,b)=>a.at-b.at).slice(0,8).map(({at},i)=>[i,at])
}
function stars(value) {
  const count = Math.round(value/51)
  return count>=1 && count<=5 ? count : null
}
// Folders become part of the name. When the whole does not fit, the outer folders are left out.
function title(folders,name) {
  const parts = [...folders,name].map(text=>text.trim()).filter(Boolean)
  while (parts.length>1 && parts.join(' / ').length>longest) parts.shift()
  return parts.join(' / ').slice(0,longest)
}
module.exports = {grid,cues,stars,title}
