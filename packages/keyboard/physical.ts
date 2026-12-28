import { tr, word } from '../language/translate.mjs'

const letters = (chars:string)=>[...chars].map(c=>'Key'+c)
export const rows = [
  Array.from({length:12},(_,i)=>'F'+(i+1)),
  ['Backquote',...[...'1234567890'].map(n=>'Digit'+n),'Minus','Equal','Backspace'],
  [...letters('QWERTYUIOP'),'BracketLeft','BracketRight','Backslash'],
  [...letters('ASDFGHJKL'),'Semicolon','Quote','Enter'],
  ['IntlBackslash',...letters('ZXCVBNM'),'Comma','Period','Slash'],
  ['Space','Insert','Home','PageUp','Delete','End','PageDown','ArrowLeft','ArrowUp','ArrowDown','ArrowRight']
]
export const pad = ['Divide','Multiply','Subtract','7','8','9','Add','4','5','6','1','2','3','Enter','0','Decimal']
  .map(k=>'Numpad'+k)
const symbols:Record<string,string> = {
  Divide:'/',Multiply:'×',Subtract:'−',Add:'+',Decimal:'.',Enter:'↵',Space:word('Spațiu'),
  ArrowLeft:'←',ArrowRight:'→',ArrowUp:'↑',ArrowDown:'↓',BracketLeft:'[',BracketRight:']',
  Minus:'-',Equal:'=',Backquote:'`',Backspace:'⌫',Semicolon:';',Quote:"'",Backslash:'\\',
  Comma:',',Period:'.',Slash:'/',IntlBackslash:'ISO',Insert:'Ins',Delete:'Del',PageUp:'Pg↑',PageDown:'Pg↓'
}
export function legend(code:string,short=false) {
  const name = code.replace(/^(Key|Digit|Numpad)/,'')
  return (!short && code.startsWith('Numpad')?'N':'')+tr(symbols[name]??name)
}

// Reserved keys provide orientation without intercepting OS and accessibility controls.
export const reserved:Record<string,string> = {
  Escape:'Esc',Tab:'Tab',CapsLock:'Caps',ShiftLeft:'Shift',ShiftRight:'Shift',
  ControlLeft:'Ctrl',MetaLeft:'◆',AltLeft:'Alt',AltRight:'AltGr',ControlRight:'Ctrl',NumLock:'Num'
}
export const visualRows = [
  ['Escape',...rows[0]],
  rows[1],
  ['Tab',...rows[2]],
  ['CapsLock',...rows[3]],
  ['ShiftLeft',...rows[4],'ShiftRight'],
  ['ControlLeft','MetaLeft','AltLeft','Space','AltRight','ControlRight',...rows[5].slice(1)]
]
