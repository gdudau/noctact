const largest = 2*1024*1024
const kept = 300
const together = 6
const image = /^image\/(?:jpeg|png|webp|gif|avif)\b/i

// A picture is accepted only if it says that it is one and is small. Undefined means that there is none.
async function picture(response) {
  const type = response.headers.get('content-type')??''
  if (response.status!==200 || !image.test(type)) return void await response.body?.cancel()
  const parts = []
  let size = 0
  for await (const part of response.body) {
    size += part.length
    if (size>largest) return
    parts.push(part)
  }
  return size ? {type:type.split(';')[0],data:Buffer.concat(parts)} : undefined
}

// The covers of one account. The tracks of an album usually share one, so it is asked for once.
function createPictures(ask) {
  const found = new Map(), waiting = []
  let running = 0
  function next() {
    // The rows that came last on screen are served first.
    while (running<together && waiting.length) {
      running++
      waiting.pop()().finally(()=>{running--;next()})
    }
  }
  return place=>{
    const key = place.path
    const known = found.get(key)
    found.delete(key)
    const answer = known??new Promise((yes,no)=>waiting.push(()=>ask(place).then(picture).then(yes,no)))
    found.set(key,answer)
    if (found.size>kept) found.delete(found.keys().next().value)
    // A server that did not answer is asked again the next time.
    if (!known) answer.catch(()=>{if (found.get(key)===answer) found.delete(key)})
    next()
    return answer
  }
}

const headers = {'Cache-Control':'private, max-age=86400','X-Content-Type-Options':'nosniff'}
async function show(asked) {
  try {
    const found = await asked
    if (found) return new Response(found.data,{headers:{...headers,'Content-Type':found.type}})
  } catch { /* The row keeps its sign. */ }
  return new Response(null,{status:404,headers:{'Cache-Control':'no-store'}})
}
module.exports = {createPictures,picture,show}
