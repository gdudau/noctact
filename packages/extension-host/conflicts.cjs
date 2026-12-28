const { known } = require('../language/dictionaries.mjs')
const { tr } = require('../language/translate.mjs')

// Why a package cannot be added next to the others. A theme has no code, so its new version replaces the old one.
function refuse(item,others,damaged) {
  const {id,source,theme,language} = item.info
  const same = others.find(({info})=>info.id===id)
  if (damaged || same && !(theme && same.info.theme))
    throw Error(tr('Extensia este deja instalată. Dezinstaleaz-o înainte de înlocuire.'))
  const provider = source?.provider
  if (provider && others.some(({info})=>info.source?.provider===provider))
    throw Error(tr('Există deja o conexiune cu numele intern {provider}.',{provider}))
  const code = language?.code
  if (code && (known(code) || others.some(({info})=>info.language?.code===code)))
    throw Error(tr('Limba {code} există deja. Dezinstalează întâi pachetul ei.',{code}))
}
module.exports = {refuse}
