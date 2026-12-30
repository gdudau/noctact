const { tr } = require('../language/translate.mjs')

function explain(code) {
  switch (code) {
    case 'ENOSPC': return tr('Spațiu insuficient pe disc pentru înregistrare.')
    case 'LIMIT': return tr('Înregistrarea a atins limita de 4 GB a formatului WAV.')
    case 'SLOW': return tr('Discul nu a ținut pasul cu înregistrarea.')
    case 'FFMPEG': return tr('Pentru MP3 este nevoie de FFmpeg cu libmp3lame, disponibil în PATH.')
    case 'MP3': return tr('Codarea MP3 s-a oprit neașteptat.')
    default: return tr('Nu am putut scrie în Muzică/NOCTACT.')
  }
}
const told = saved=>({...saved,problem:saved.problem && explain(saved.problem)})
module.exports = {explain,told}
