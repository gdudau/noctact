// The approvals given in 0.17.2, when they still followed the code of the included tools.
const before = {
  'dga.set-check':'3473ce7a3b09d3951d85a3a04a70d3531b533ab4229580f31eb1dd0418352649',
  'dga.set-log':'6c515f58ebfb334c5759f58ac037b91185156a5a11a002d4ed29cdbba73d0826',
  'dga.match':'e579799cd0410b97d295c5acee34e5a1617e36c74bea33e4f31c1adb58417835',
  'dga.auto-crossfader':'e7ffaf2ad1f804cd123c95f9c5b9cad707a39d8a1b951741af54be963b6060e3'
}
// What each of them could do at that time.
const then = {
  'dga.set-check':'decks:read library:stats||false',
  'dga.set-log':'decks:track file:save|deck.load deck.pause deck.play|false',
  'dga.match':'decks:read decks:track library:read tracks:offer||false',
  'dga.auto-crossfader':'decks:read mixer:control||true'
}
const reach = ({permissions,events,background})=>[[...permissions].sort().join(' '),[...events].sort().join(' '),background].join('|')

// The code of an included tool comes with the application, so only a change of its access asks again.
// An installed extension asks after any change.
const approval = ({info,digest},included)=>included ? reach(info) : digest
function approved(item,included,saved) {
  if (!saved) return false
  const {id} = item.info
  return saved===approval(item,included) || included && saved===before[id] && then[id]===reach(item.info)
}
module.exports = {approval,approved}
