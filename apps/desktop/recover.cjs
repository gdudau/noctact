const calm = 60*1000

// The page may only return to itself, for example after the settings came back from their copy.
const returns = (from,to)=>!!from && from.split('#')[0]===to.split('#')[0]

// A page that crashed starts again by itself once. If it falls again soon, the user decides.
function watchCrash({reload,ask,now=Date.now}) {
  let last = -Infinity, asking = false
  return async reason=>{
    if (reason==='clean-exit' || asking) return
    const again = now()-last<calm
    last = now()
    if (!again) return reload()
    asking = true
    try {if (await ask()) reload()}
    finally {
      asking = false
      last = now()
    }
  }
}
module.exports = {returns,watchCrash}
