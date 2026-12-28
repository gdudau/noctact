export function clock(seconds:number) {
  const two = (value:number)=>String(value).padStart(2,'0')
  const whole = Math.floor(seconds), hours = Math.floor(whole/3600)
  return (hours ? hours+':'+two(Math.floor(whole/60)%60) : String(Math.floor(whole/60)))+':'+two(whole%60)
}
