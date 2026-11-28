import english from './en.json'
import romanUrdu from './roman-urdu.json'

const dictionaries = { en: english, 'roman-urdu': romanUrdu }

function findValue(dictionary, key) {
  return key.split('.').reduce((value, part) => value?.[part], dictionary)
}

export function t(key, language = 'en') {
  const dictionary = dictionaries[language] ?? english
  return findValue(dictionary, key) ?? findValue(english, key) ?? key
}
