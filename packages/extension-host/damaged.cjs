const { tr } = require('../language/translate.mjs')

// What the list shows for a package that can no longer be read. The manifest is not trusted, only its name is tried.
function damaged(id,manifest,error) {
  let name = id
  try {
    const text = JSON.parse(manifest).name
    if (typeof text==='string' && text.trim()) name = text.slice(0,80)
  } catch { /* The id says enough. */ }
  return {id,kind:'tool',name,version:'—',description:tr('Extensia nu poate fi citită de această versiune: {reason}',{reason:error.message}),
    permissions:[],events:[],settings:[],commands:[],background:false,enabled:false,bundled:false,running:false,shown:null,problem:'',broken:true}
}
module.exports = {damaged}
