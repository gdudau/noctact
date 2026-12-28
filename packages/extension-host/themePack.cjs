const { fits,names,scheme,complete,own,find } = require('../theme/themes.mjs')
const { weak } = require('../theme/contrast.mjs')
const { guide } = require('../theme/guide.mjs')
const { tr } = require('../language/translate.mjs')

// A theme has only colours: no code, no styles, permissions or process.
function declareTheme(manifest,source) {
  if (manifest.apiVersion!==2 || manifest.main!==undefined ||
      ['permissions','commands','events','settings'].some(key=>manifest[key]?.length) || manifest.background)
    throw Error(tr('Un pachet de temă poate conține doar culori.'))
  let data
  try {data = JSON.parse(source)} catch { /* Refused below, with the same reason. */ }
  if (!data || typeof data!=='object' || !scheme(data.base) || !data.colors || typeof data.colors!=='object' || Array.isArray(data.colors))
    throw Error(tr('Fișierul theme.json este invalid. Are nevoie de „base”, cu valoarea dark sau light, și de „colors”.'))
  const entries = Object.entries(data.colors)
  // The first wrong colour is named at installation. A later version of the application only skips it.
  const [wrong] = entries.find(([name,value])=>!fits(name,value))??[]
  const theme = {base:data.base,colors:Object.fromEntries(entries.filter(([name,value])=>fits(name,value)))}
  return {theme,wrong,about:{base:theme.base,changed:Object.keys(theme.colors).length,total:names.length,weak:weak(complete(theme))}}
}

// The files for a new theme: every colour of an existing one, ready to change, and what each colour is for.
function themeTemplate(id,item) {
  const {scheme:base,colors} = item ? {scheme:item.theme.base,colors:complete(item.theme)} : find(own(id) ? id : 'light')
  const manifest = item ? JSON.parse(item.manifest) : {apiVersion:2,kind:'theme',id:'autor.tema',name:tr('Tema mea'),version:'1.0.0',
    description:tr('Culorile mele pentru NOCTACT.')}
  const file = data=>JSON.stringify(data,null,2)+'\n'
  return {folder:'noctact-tema',files:{'manifest.json':file(manifest),'theme.json':file({base,colors}),
    'guide.json':file(Object.fromEntries(names.map(name=>[name,tr(guide[name])])))}}
}
module.exports = {declareTheme,themeTemplate}
