// The Camelot wheel: neighbours on it share almost all their notes, so they mix without clashing.
const wheel = ['B','F#','C#','G#','D#','A#','F','C','G','D','A','E']
const flats = {DB:'C#',EB:'D#',GB:'F#',AB:'G#',BB:'A#',CB:'B',FB:'E','E#':'F','B#':'C'}
const notes = ['C','C#','D','D#','E','F','F#','G','G#','A','A#','B']

// Reads 8A as well as Am, A minor or F#m. Undefined for anything else, as tags hold any text.
/** @param {string|null|undefined} key @returns {{n:number,minor:boolean}|undefined} */
export function camelot(key) {
  const text = String(key??'').trim()
  const direct = /^0?(\d{1,2})\s*([AB])$/i.exec(text)
  if (direct) return +direct[1]>=1 && +direct[1]<=12 ? {n:+direct[1],minor:direct[2].toUpperCase()==='A'} : undefined
  const named = /^([A-G])([#♯b♭]?)\s*(m|min|minor|maj|major)?$/i.exec(text)
  if (!named) return
  const mode = named[3]??''
  const minor = mode!=='M' && /^m(in(or)?)?$/i.test(mode)
  const raw = named[1].toUpperCase()+named[2].replace('♯','#').replace('♭','B').toUpperCase()
  const at = wheel.indexOf(flats[raw]??raw)
  // The relative minor of a major key sits three semitones lower, on the same number.
  return {n:minor ? (at+9)%12+1 : at+1,minor}
}

// Tonic 0 is C.
export function code(tonic,minor) {
  const at = wheel.indexOf(notes[tonic])
  return (minor ? (at+9)%12+1 : at+1)+(minor?'A':'B')
}

export function named(key) {
  const place = camelot(key)
  if (!place) return ''
  return place.minor ? wheel[(place.n+2)%12]+'m' : wheel[place.n-1]
}

// One semitone up is seven places further on the wheel.
/** @param {string|null|undefined} key @param {number} semitones */
export function transposed(key,semitones) {
  const place = semitones ? camelot(key) : undefined
  return place ? ((place.n-1+7*semitones)%12+12)%12+1+(place.minor?'A':'B') : key
}

// Null when one of the keys is not known.
export function fits(a,b) {
  const [x,y] = [camelot(a),camelot(b)]
  if (!x || !y) return null
  const step = Math.min((x.n-y.n+12)%12,(y.n-x.n+12)%12)
  return x.minor===y.minor ? step<=1 : step===0
}

// Neighbours on the wheel are also neighbours in a sorted list.
export function rank(key) {
  const place = camelot(key)
  return place ? place.n*2+(place.minor?0:1) : null
}
