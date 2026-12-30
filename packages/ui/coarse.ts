// A finger is the main pointer. The styles ask the same question in touch.css and touchDeck.css.
export const coarse = ()=>!!globalThis.matchMedia?.('(pointer:coarse)').matches
