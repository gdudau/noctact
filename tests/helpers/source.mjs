import {after} from 'node:test'
import {fileURLToPath} from 'node:url'
import {parse,readExtension} from '../../packages/extension-host/manifest.cjs'
import {guest} from '../../packages/connections/guest.cjs'
import {client} from '../../packages/connections/client.cjs'

const included = name=>readExtension(fileURLToPath(new URL('../../extensions/'+name,import.meta.url)))
export const packed = ({info,source:code})=>({...info.source,id:info.id,name:info.name,code})

// The real extension in its real process. Only the network is simulated.
export const service = async name=>use(await included(name))
// An invented connection, written in a test.
export const invented = (source,operations)=>use(parse(JSON.stringify({apiVersion:2,kind:'source',id:'demo.sursa',name:'Demo',
  version:'1.0.0',description:'Test',main:'index.js',source}),'function activate(sdk) {sdk.source({'+operations+'})}'))
function use(item) {
  const {info,source:code} = item
  const process = guest(code)
  after(process.stop)
  return {...packed(item),guest:process,
    client:(fetch,device,options)=>client({guest:process,source:info.source,name:info.name,fetch,device,...options})}
}
