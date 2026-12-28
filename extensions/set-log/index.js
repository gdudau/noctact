/** @param {import('../../packages/extension-sdk').DeckForge2} sdk */
function activate(sdk) {
  let enough = 30
  const decks = {A:{},B:{}}
  let log = []

  const label = ({title,artist})=>(artist ? artist+' – ' : '')+title
  const heard = entry=>entry.total+(entry.since ? Date.now()-entry.since : 0)
  function open(side,track) {
    decks[side] = {text:label(track),total:0,since:0,first:0,listed:false}
    return decks[side]
  }
  // A track enters the log once per load, at the place given by its start.
  function review() {
    for (const entry of [decks.A,decks.B]) {
      if (entry.listed || !entry.first || heard(entry)<enough*1000) continue
      entry.listed = true
      log.push(entry)
    }
    log.sort((a,b)=>a.first-b.first)
  }
  const two = n=>String(n).padStart(2,'0')
  const clock = time=>two(time.getHours())+':'+two(time.getMinutes())
  const day = time=>[time.getFullYear(),two(time.getMonth()+1),two(time.getDate())].join('-')
  const quote = value=>'"'+String(value).replaceAll('"','""')+'"'
  // Long sets keep the newest tracks on screen. The files keep all that fit.
  function files() {
    const rows = log.slice(-300).map(({first,text})=>({time:new Date(first),text:text.slice(0,90)}))
    const name = 'Set '+day(rows[0].time)
    return [
      {title:sdk.tr('Salvează ca text'),save:{name:name+'.txt',text:rows.map((row,i)=>(i+1)+'. '+clock(row.time)+'  '+row.text).join('\n')+'\n'}},
      // The mark at the start tells spreadsheets that the text is UTF-8.
      {title:sdk.tr('Salvează CSV'),save:{name:name+'.csv',text:'\ufeff'+sdk.tr('Nr,Data,Ora,Piesa')+'\r\n'+
        rows.map((row,i)=>[i+1,day(row.time),clock(row.time),quote(row.text)].join(',')).join('\r\n')+'\r\n'}}
    ]
  }
  function refresh() {
    review()
    if (!log.length) return sdk.show(sdk.tr('Nicio piesă redată încă {count} de secunde.',{count:enough}))
    const from = Math.max(0,log.length-40)
    sdk.show({
      text:from ? sdk.tr('Ultimele 40 din {count} piese',{count:log.length}) : '',
      items:log.slice(from).map((entry,i)=>({text:(from+i+1)+'. '+entry.text.slice(0,120),detail:clock(new Date(entry.first))})),
      actions:files()
    })
  }

  sdk.on('deck.load',({deck,track},{settings})=>{
    adopt(settings)
    review()
    if (track) open(deck,track)
  })
  sdk.on('deck.play',({deck,track},{settings})=>{
    adopt(settings)
    if (!track) return
    // The extension may be enabled while a track is already loaded.
    const entry = decks[deck].text===label(track) ? decks[deck] : open(deck,track)
    entry.since = Date.now()
    entry.first ||= entry.since
    refresh()
  })
  sdk.on('deck.pause',({deck})=>{
    const entry = decks[deck]
    if (entry.since) entry.total += Date.now()-entry.since
    entry.since = 0
    refresh()
  })
  function adopt({seconds}) {
    enough = seconds
  }
  sdk.on('settings.change',values=>{
    adopt(values)
    refresh()
  })
  sdk.on('language.change',refresh)
  // An empty answer leaves the live list on screen.
  sdk.register('list',({settings})=>{
    adopt(settings)
    refresh()
    return ''
  })
  sdk.register('clear',()=>{
    review()
    log = []
    refresh()
    return ''
  })
}
