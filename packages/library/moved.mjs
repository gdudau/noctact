// A collection may be used on another computer, where the same music sits in another folder.
const tidy = path=>path.trim().replace(/\\/g,'/').replace(/\/+$/,'')
/** @param {string} path */
export const whole = path=>/^([a-z]:([\\/]|$)|\/)/i.test(path.trim())

// The deepest folder that holds all the others.
/** @param {(string|null|undefined)[]} folders */
export function root(folders) {
  let common
  for (const folder of folders) {
    if (!folder) continue
    const parts = tidy(folder).split('/')
    if (!common) common = parts
    let same = 0
    while (same<common.length && same<parts.length && common[same]===parts[same]) same++
    common = common.slice(0,same)
  }
  return common ? common.join('/')||'/' : ''
}
// Paths outside the first folder stay as they are.
/** @param {string} path @param {string} from @param {string} to */
export function moved(path,from,to) {
  const clean = path.replace(/\\/g,'/')
  if (!to.trim()) return clean
  const base = tidy(from)
  return clean.startsWith(base+'/') ? tidy(to)+clean.slice(base.length) : clean
}
