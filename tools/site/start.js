// Only for the browser demo: it opens in the light theme, with a short track on each deck.
const options = 'deckforge.options.v1'
try {
  if (!localStorage.getItem(options)) localStorage.setItem(options,JSON.stringify({theme:'light'}))
} catch { /* Storage is closed: the demo keeps the usual theme. */ }

const tracks = {a:'Glass Harbour',b:'Night Ferry'}
async function load(side,title) {
  const reply = await fetch(`../assets/${title.toLowerCase().replace(' ','-')}.mp3`)
  if (!reply.ok) return
  const files = new DataTransfer()
  files.items.add(new File([await reply.blob()],title+'.mp3',{type:'audio/mpeg'}))
  // The same path as a file chosen by the visitor. Whoever has already chosen one keeps it.
  const input = document.querySelector(`.deck.${side} input[type=file]`)
  if (!input || input.dataset.used) return
  input.files = files.files
  input.dispatchEvent(new Event('change',{bubbles:true}))
}
const mark = event=>{ if (event.isTrusted && event.target.type==='file') event.target.dataset.used = '1' }
addEventListener('change',mark,true)
const ready = new MutationObserver(async()=>{
  if (!document.querySelector('.deck.b input[type=file]')) return
  ready.disconnect()
  for (const [side,title] of Object.entries(tracks)) await load(side,title).catch(()=>{})
})
ready.observe(document,{childList:true,subtree:true})
