/* Keep Ghost's Portal and Sodo Search off the critical path until needed.
 * Their script tags are excluded from ghost_head; on the first trigger click
 * (or portal/search hash) we inject the same tags Ghost would have rendered.
 */
const PORTAL_SCRIPT = "https://cdn.jsdelivr.net/ghost/portal@latest/umd/portal.min.js"
const SEARCH_SCRIPT = "https://cdn.jsdelivr.net/ghost/sodo-search@latest/umd/sodo-search.min.js"
const SEARCH_STYLES = "https://cdn.jsdelivr.net/ghost/sodo-search@latest/umd/main.css"
const PORTAL_HASH = /^#\/(?:portal|share)\b/
const SEARCH_HASH = /^#\/search\b/

export function initLazyApps() {
  const root = document.documentElement
  const siteUrl = root.dataset.ghostSite || window.location.origin
  const apiUrl =
    root.dataset.ghostApi || new URL("/ghost/api/content/", siteUrl).href
  const apiKey = root.dataset.ghostKey || ""
  const locale = root.dataset.ghostLocale || "en"
  let portalPromise = null
  let searchPromise = null
  let portalLoaded = false
  let searchLoaded = false

  function injectScript(src, marker, attributes) {
    return new Promise((resolve, reject) => {
      const script = document.createElement("script")
      script.src = src
      script.async = true
      script.crossOrigin = "anonymous"
      script.setAttribute(marker, "")

      for (const [ name, value ] of Object.entries(attributes)) {
        script.setAttribute(name, value)
      }

      script.addEventListener("load", resolve, { once: true })
      script.addEventListener(
        "error",
        () => {
          script.remove()
          reject(new Error(`Could not load ${src}`))
        },
        { once: true }
      )
      document.head.append(script)
    })
  }

  function loadPortal() {
    if (!portalPromise) {
      portalPromise = injectScript(PORTAL_SCRIPT, "data-lazy-portal", {
        "data-i18n": "true",
        "data-ghost": siteUrl,
        "data-key": apiKey,
        "data-api": apiUrl,
        "data-locale": locale
      })
        .then(() => {
          portalLoaded = true
        })
        .catch((error) => {
          portalPromise = null
          throw error
        })
    }

    return portalPromise
  }

  function loadSearch() {
    if (!searchPromise) {
      searchPromise = injectScript(SEARCH_SCRIPT, "data-lazy-search", {
        "data-key": apiKey,
        "data-styles": SEARCH_STYLES,
        "data-sodo-search": siteUrl,
        "data-locale": locale
      })
        .then(() => {
          searchLoaded = true
        })
        .catch((error) => {
          searchPromise = null
          throw error
        })
    }

    return searchPromise
  }

  function reportFailure(app, error, trigger) {
    console.error(`[ghost-writebook] Could not load ${app}`, error)
    trigger?.setAttribute("aria-busy", "false")

    const notice = document.createElement("p")
    notice.className = "lazy-app-error"
    notice.setAttribute("role", "alert")
    notice.textContent = `Could not load ${app}. Please check your connection and try again.`
    document.body.append(notice)
    window.setTimeout(() => notice.remove(), 5000)
  }

  document.addEventListener(
    "click",
    (event) => {
      const target = event.target instanceof Element ? event.target : null

      if (!target) {
        return
      }

      const searchTrigger = target.closest("[data-ghost-search]")

      if (searchTrigger && !searchLoaded) {
        searchTrigger.setAttribute("aria-busy", "true")
        loadSearch()
          .then(() => {
            searchTrigger.setAttribute("aria-busy", "false")
            searchTrigger.click()
          })
          .catch((error) => reportFailure("search", error, searchTrigger))

        return
      }

      const portalTrigger = target.closest(
        'a[href*="#/portal"], a[href*="#/share"], [data-portal]'
      )

      if (portalTrigger && !portalLoaded) {
        const href = portalTrigger.getAttribute("href") || ""
        const usesHash = PORTAL_HASH.test(href.split("?")[0])

        portalTrigger.setAttribute("aria-busy", "true")
        loadPortal()
          .then(() => {
            portalTrigger.setAttribute("aria-busy", "false")

            if (!usesHash && typeof portalTrigger.click === "function") {
              portalTrigger.click()
            }
          })
          .catch((error) => reportFailure("signup", error, portalTrigger))
      }
    },
    true
  )

  const loadForHash = () => {
    if (PORTAL_HASH.test(window.location.hash)) {
      loadPortal().catch((error) => reportFailure("signup", error))
    } else if (SEARCH_HASH.test(window.location.hash)) {
      loadSearch().catch((error) => reportFailure("search", error))
    }
  }

  window.addEventListener("hashchange", loadForHash)
  loadForHash()
}
