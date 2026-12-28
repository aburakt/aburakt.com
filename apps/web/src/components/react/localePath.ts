/** Same page in the other language: /lab/vim <-> /en/lab/vim */
export function otherLocalePath(locale: string): string {
  const path = window.location.pathname
  if (locale === 'en') return path.replace(/^\/en(\/|$)/, '/') || '/'
  return path === '/' ? '/en/' : `/en${path}`
}
