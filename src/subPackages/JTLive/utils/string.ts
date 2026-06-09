

export function safeToString(val: any, maxLen = 200): string {
  if (val === undefined || val === null) return ''

  let s = ''
  if (typeof val === 'string') {
    s = val
  } else if (val instanceof Error) {
    s = val.stack || `${val.name}: ${val.message}` || val.message || val.name || 'Error'
  } else if (typeof val === 'object') {
    const maybeError = val as Record<string, unknown>
    const message = typeof maybeError.message === 'string' ? maybeError.message : ''
    const errMsg = typeof maybeError.errMsg === 'string' ? maybeError.errMsg : ''
    const code = maybeError.code !== undefined && maybeError.code !== null ? String(maybeError.code) : ''

    if (message || errMsg) {
      s = [code ? `code=${code}` : '', message || errMsg].filter(Boolean).join(', ')
    } else {
      try {
        s = JSON.stringify(val)
      } catch {
        s = Object.prototype.toString.call(val)
      }
    }
  } else {
    s = String(val)
  }

  return s.length > maxLen ? s.slice(0, maxLen) : s
}