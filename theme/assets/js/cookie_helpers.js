/* Cookie helpers, ported from Writebook (cookie_helpers.js). */
export function setCookie(name, value = "", days = 365) {
  const date = new Date()
  date.setTime(date.getTime() + days * 24 * 60 * 60 * 1000)

  document.cookie = `${name}=${value}; expires=${date.toUTCString()}; path=/`
}

export function readCookie(name) {
  const nameEQ = `${name}=`

  for (const cookie of document.cookie.split(";")) {
    const trimmed = cookie.trimStart()

    if (trimmed.startsWith(nameEQ)) {
      return trimmed.slice(nameEQ.length)
    }
  }

  return null
}
