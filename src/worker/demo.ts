export const DEMO_COOKIE = 'cap_demo'
export const DEMO_PREFIX = 'demo:'
const DEMO_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export const isDemoSub = (sub: string) => sub.startsWith(DEMO_PREFIX)

export function readCookie(request: Request, name: string): string | null {
  const header = request.headers.get('cookie')
  if (!header) return null
  for (const part of header.split(';')) {
    const [key, ...rest] = part.trim().split('=')
    if (key === name) return rest.join('=') || null
  }
  return null
}

/** The anonymous space of this browser, or null. */
export function readDemoSub(request: Request): string | null {
  const value = readCookie(request, DEMO_COOKIE)
  return value && DEMO_ID.test(value) ? `${DEMO_PREFIX}${value}` : null
}
