import logo from './logo.svg?raw'
import mark from './mark.svg?raw'
import logoLight from './logo-light.svg?raw'
import markLight from './mark-light.svg?raw'
import { useSkin } from '../theme/current'
import './fonts.css'
import './logo.css'

// The drawings are the original files of the identity kit, unchanged. Where the whole logo would be
// narrower than 144 px, only the mark is shown.
export function Logo() {
  const {light} = useSkin()
  return <h1 className="logo" aria-label="NOCTACT">
    <span className="whole" aria-hidden="true" dangerouslySetInnerHTML={{__html:light ? logoLight : logo}}/>
    <span className="short" aria-hidden="true" dangerouslySetInnerHTML={{__html:light ? markLight : mark}}/>
  </h1>
}
export function Mark() {
  const {light} = useSkin()
  return <span className="mark" aria-hidden="true" dangerouslySetInnerHTML={{__html:light ? markLight : mark}}/>
}
