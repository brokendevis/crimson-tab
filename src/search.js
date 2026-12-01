export const providers = {
  firefox: { label: 'Firefox default', short: 'Fx' },
  google: { label: 'Google', short: 'G', address: 'https://www.google.com/search', parameter: 'q' },
  yandex: { label: 'Yandex', short: 'Я', address: 'https://ya.ru/search/', parameter: 'text' },
  duckduckgo: {
    label: 'DuckDuckGo',
    short: 'DDG',
    address: 'https://duckduckgo.com/',
    parameter: 'q',
  },
}

export function isProvider(value) {
  return typeof value === 'string' && Object.hasOwn(providers, value)
}

export function searchUrl(provider, query) {
  const { address, parameter } = providers[provider]
  const url = new URL(address)
  url.searchParams.set(parameter, query)
  return url.href
}
