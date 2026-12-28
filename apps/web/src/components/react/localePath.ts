/** Same page in the other language: /lab/vim <-> /en/lab/vim */
export function otherLocalePath(locale: string): string {
  // a page without a translation (404) has no hreflang links: go to the other home page
  if (!document.querySelector('link[rel="alternate"][hreflang]')) return locale === 'en' ? '/' : '/en/'
  const path = window.location.pathname
  if (locale === 'en') return path.replace(/^\/en(\/|$)/, '/') || '/'
  return path === '/' ? '/en/' : `/en${path}`
}
