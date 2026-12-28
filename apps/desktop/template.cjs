const { dialog } = require('electron')
const { mkdir,writeFile } = require('node:fs/promises')
const { join } = require('node:path')
const { template } = require('../../packages/extension-host/languagePack.cjs')
const { themeTemplate } = require('../../packages/extension-host/themePack.cjs')
const { toolTemplate } = require('../../packages/extension-host/toolPack.cjs')
const { tr } = require('../../packages/language/translate.mjs')

// Always a new folder, so the work of a translator is never overwritten.
async function fresh(place) {
  for (let i=1;i<100;i++) {
    const folder = place+(i>1 ? '-'+i : '')
    try {
      await mkdir(folder)
      return folder
    } catch (error) {
      if (error.code!=='EEXIST') throw Error(tr('Nu am putut scrie în directorul ales.'))
    }
  }
  throw Error(tr('Nu am putut scrie în directorul ales.'))
}
async function saveFiles(window,title,{folder,files}) {
  const {canceled,filePaths} = await dialog.showOpenDialog(window,{
    title,properties:['openDirectory','createDirectory']
  })
  if (canceled || !filePaths.length) return null
  const place = await fresh(join(filePaths[0],folder))
  for (const [name,text] of Object.entries(files)) await writeFile(join(place,name),text,'utf8')
  return place
}
async function saveTemplate(window,item) {
  if (item && !item.texts) throw Error(tr('Extensie inexistentă.'))
  return saveFiles(window,tr('Alege unde se salvează fișierele de tradus'),template(item||undefined))
}
// Starts from an included theme or from an installed one.
const saveTheme = async (window,id,item)=>saveFiles(window,tr('Alege unde se salvează fișierele temei'),themeTemplate(id,item?.theme && item))
const saveTool = async window=>saveFiles(window,tr('Alege unde se salvează fișierele extensiei'),toolTemplate())
module.exports = {saveTemplate,saveTheme,saveTool}
