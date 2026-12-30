import jellyfin from '../../../extensions/jellyfin/manifest.json'
import plex from '../../../extensions/plex/manifest.json'
import { listen } from './http.ts'
import { createKeeper } from './keeper.ts'
import { native } from './native.ts'
import { services, type Activate } from './resident.ts'

const code = import.meta.glob<Activate>('../../../extensions/{jellyfin,plex}/index.js',{eager:true,import:'activate'})
for (const [path,activate] of Object.entries(code)) services.set(path.split('/').at(-2)!,activate)
listen()
Object.assign(globalThis,{noctactAsk:createKeeper([jellyfin,plex])})
native().ready()
