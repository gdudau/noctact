import { createBridge } from './bridge'
import { createAccounts } from './accounts'
import { createMidiAccess } from './midi'
import { createTrial } from './outputs'
import { listen } from './host.ts'

// The console needs this width. On a smaller screen the whole page is drawn smaller instead of being cut.
const narrowest = 1180
if (screen.width<narrowest) document.querySelector('meta[name=viewport]')?.setAttribute('content','width='+narrowest)
document.documentElement.dataset.device = 'android'
const {connections,language,changed} = createAccounts()
listen(changed)
window.deckforge = {...createBridge(),connections,language,midi:createMidiAccess(),outputs:createTrial()}
// The interface looks for the bridge as soon as it loads, so it comes last.
void import('../ui/main')
