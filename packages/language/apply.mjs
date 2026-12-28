import { choose } from './dictionaries.mjs'

// One place tells the page, screen readers and the desktop process about the language.
export function apply(id) {
  const language = choose(id)
  document.documentElement.lang = language
  window.deckforge?.language(language)
}
