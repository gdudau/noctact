// How far the tempo slider reaches, in percent on each side.
export const ranges = [6,10,16,25,50]
export const usualRange = 16

// A tempo set by SYNC or kept from before may lie outside the chosen range. The slider then
// shows the first range that holds it, because changing a range must never change the sound.
export function reach(chosen:number,rate:number) {
  const away = Math.abs(rate-1)*100-1e-6
  return ranges.find(range=>range>=chosen && range>=away) ?? ranges[ranges.length-1]
}
// The next choice, among the ranges that hold the present tempo.
export function following(shown:number,rate:number) {
  return ranges.find(range=>range>shown) ?? reach(ranges[0],rate)
}
// Semitones by which the track sounds higher when its key follows the tempo.
export const raised = (rate:number)=>12*Math.log2(rate)

// Without this, a rounded tempo would read −0.0%.
export const percent = (rate:number,digits:number)=>((rate-1)*100).toFixed(digits).replace(/^-(0\.?0*)$/,'$1')+'%'
