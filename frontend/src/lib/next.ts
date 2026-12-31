// Where to go after signing in. Only ever a path inside the app: the value comes from the address,
// which anyone can write.
const base = 'http://app.invalid'
const accountPages = ['/signin', '/register']

export function safeNext(value: string | null): string {
  if (!value?.startsWith('/') || !URL.canParse(value, base)) return '/'
  // Parsed as the browser would, which turns `//host` and `/\\host` into another site.
  const url = new URL(value, base)
  if (url.origin !== base || url.pathname.startsWith('//') || accountPages.includes(url.pathname)) return '/'
  return `${url.pathname}${url.search}${url.hash}`
}

/** The sign-in address that comes back to `from`. */
export const signInPath = (from: string, page: '/signin' | '/register' = '/signin') =>
  from === '/' ? page : `${page}?next=${encodeURIComponent(from)}`
