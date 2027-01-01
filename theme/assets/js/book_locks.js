/* Whole-book locks for tag pages, shelf cards, and the posts inside them.
 *
 * Book locks are configured in Ghost Admin → Design → Theme settings →
 * Locked books, mapping public tag slugs to access:
 *   architecture=members; design=paid; travel=tiers:Tier One|Tier Two
 *
 * These are presentation gates, not protection: locked post HTML is still in
 * the page and readable with JavaScript off. Anything that must stay private
 * needs Ghost's native post visibility (per-post access in Ghost Admin).
 */

const ACTIVE_SUBSCRIPTION_STATUSES = new Set([ "active", "trialing", "past_due", "unpaid", "comped", "gift" ])
const LOCK_RULE_SEPARATOR = /[;\n]+/
const MEMBER_CACHE_KEY = "ghost-book-locks:member"
const PENDING_CLASS = "book-locks-pending"

const LOCK_ICON = "<svg viewBox=\"0 0 24 24\" xmlns=\"http://www.w3.org/2000/svg\" aria-hidden=\"true\"><path d=\"M12 2a5 5 0 0 0-5 5v3H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8a2 2 0 0 0-2-2h-1V7a5 5 0 0 0-5-5Zm-3 8V7a3 3 0 0 1 6 0v3H9Zm3 4a1.5 1.5 0 0 1 .75 2.8V18a.75.75 0 0 1-1.5 0v-1.2A1.5 1.5 0 0 1 12 14Z\" fill=\"currentColor\"/></svg>"

function normalizeBookValue(value) {
  return String(value || "").trim().toLowerCase()
}

function parseLockSpec(spec) {
  const lowerSpec = spec.toLowerCase()

  if (lowerSpec === "members" || lowerSpec === "member") {
    return { level: "members", tiers: [] }
  }

  if (lowerSpec === "paid") {
    return { level: "paid", tiers: [] }
  }

  if (lowerSpec.startsWith("tiers:")) {
    const tiers = spec
      .slice(spec.indexOf(":") + 1)
      .split("|")
      .map((tier) => tier.trim())
      .filter(Boolean)

    if (tiers.length > 0) {
      return { level: "tiers", tiers }
    }
  }

  return null
}

function parseBookLockRules(config) {
  const locks = new Map()
  const invalid = []

  if (!config) {
    return { locks, invalid }
  }

  String(config)
    .split(LOCK_RULE_SEPARATOR)
    .forEach((rawEntry) => {
      const entry = rawEntry.trim()

      if (!entry) {
        return
      }

      const separator = entry.indexOf("=")

      if (separator === -1) {
        invalid.push({ entry, reason: "missing =" })
        return
      }

      const slugs = entry
        .slice(0, separator)
        .split(",")
        .map(normalizeBookValue)
        .filter(Boolean)
      const spec = entry.slice(separator + 1).trim()

      if (slugs.length === 0) {
        invalid.push({ entry, reason: "missing tag slug" })
        return
      }

      const lock = parseLockSpec(spec)

      if (!lock) {
        invalid.push({ entry, reason: `unknown access "${spec}"` })
        return
      }

      slugs.forEach((slug) => locks.set(slug, lock))
    })

  return { locks, invalid }
}

export function parseBookLocks(config) {
  const { locks, invalid } = parseBookLockRules(config)

  invalid.forEach(({ entry, reason }) => {
    console.warn(
      `[ghost-writebook] Ignoring locked books rule "${entry}": ${reason}. ` +
      "Use \"slug=members\", \"slug=paid\", or \"slug=tiers:Tier One|Tier Two\"."
    )
  })

  return locks
}

function collectMemberTiers(member) {
  const owned = new Set()

  if (!member) {
    return owned
  }

  const addTier = (tier) => {
    if (!tier) {
      return
    }

    if (tier.name) {
      owned.add(normalizeBookValue(tier.name))
    }

    if (tier.slug) {
      owned.add(normalizeBookValue(tier.slug))
    }
  }

  if (Array.isArray(member.products)) {
    member.products.forEach(addTier)
  }

  if (Array.isArray(member.tiers)) {
    member.tiers.forEach(addTier)
  }

  if (Array.isArray(member.subscriptions)) {
    member.subscriptions.forEach((subscription) => {
      const status = normalizeBookValue(subscription.status)

      if (status && !ACTIVE_SUBSCRIPTION_STATUSES.has(status)) {
        return
      }

      addTier(subscription.tier)
      addTier(subscription.price && subscription.price.tier)
      addTier(subscription.plan && subscription.plan.tier)
    })
  }

  return owned
}

export function memberHasBookAccess(lock, member) {
  if (!lock) {
    return true
  }

  if (!member) {
    return false
  }

  if (lock.level === "members") {
    return true
  }

  const owned = collectMemberTiers(member)
  const isPaid =
    member.paid === true ||
    (member.status && member.status !== "free") ||
    owned.size > 0

  if (lock.level === "paid") {
    return Boolean(isPaid)
  }

  if (lock.level === "tiers") {
    return lock.tiers.some((tier) => owned.has(normalizeBookValue(tier)))
  }

  return false
}

function normalizeMember(member) {
  if (!member) {
    return null
  }

  const tiers = Array.from(collectMemberTiers(member), (name) => ({ name, slug: "" }))
  const paid =
    member.paid === true ||
    Boolean(member.status && member.status !== "free") ||
    tiers.length > 0

  return { paid, status: paid ? "paid" : "free", tiers }
}

/* default.hbs renders the member session server-side, so access is decided
 * without a round trip. Returns undefined when the template rendered none. */
function readServerMember() {
  const data = document.documentElement.dataset

  if (!data.memberState) {
    return undefined
  }

  if (data.memberState !== "member") {
    return null
  }

  const tiers = (data.memberTiers || "")
    .split("||")
    .map(normalizeBookValue)
    .filter(Boolean)
    .map((name) => ({ name, slug: "" }))

  return {
    paid: data.memberPaid === "true",
    status: data.memberPaid === "true" ? "paid" : "free",
    tiers
  }
}

function writeMemberCache(member) {
  try {
    localStorage.setItem(MEMBER_CACHE_KEY, JSON.stringify(member))
  } catch {
    // Storage can be unavailable (private mode, quota); the cache is optional.
  }
}

function readMemberCache() {
  let raw

  try {
    raw = localStorage.getItem(MEMBER_CACHE_KEY)
  } catch {
    return undefined
  }

  if (raw === null) {
    return undefined
  }

  try {
    const cached = JSON.parse(raw)

    if (cached === null) {
      return null
    }

    if (Array.isArray(cached.tiers) && typeof cached.paid === "boolean") {
      return cached
    }
  } catch {
    return undefined
  }

  return undefined
}

/* null means signed out, undefined means the request could not be answered. */
async function fetchCurrentMember() {
  const site = document.documentElement.dataset.ghostSite || window.location.origin
  const base = site.endsWith("/") ? site : `${site}/`
  const url = new URL("members/api/member/", base)

  try {
    const response = await fetch(url, {
      credentials: "same-origin",
      headers: { Accept: "application/json" }
    })

    if (response.status === 204) {
      return null
    }

    if (!response.ok) {
      return undefined
    }

    const text = await response.text()

    if (!text.trim()) {
      return null
    }

    const data = JSON.parse(text)

    return data.member || data
  } catch {
    return undefined
  }
}

async function resolveFallbackMember() {
  const fetched = await fetchCurrentMember()

  if (fetched === undefined) {
    const cached = readMemberCache()

    return cached === undefined ? null : cached
  }

  const member = normalizeMember(fetched)

  writeMemberCache(member)

  return member
}

function formatTierList(tiers) {
  if (tiers.length === 0) {
    return ""
  }

  if (tiers.length === 1) {
    return tiers[0]
  }

  if (tiers.length === 2) {
    return `${tiers[0]} and ${tiers[1]}`
  }

  return `${tiers.slice(0, -1).join(", ")} and ${tiers.at(-1)}`
}

function lockAudience(lock) {
  if (lock.level === "members") {
    return "members"
  }

  if (lock.level === "paid") {
    return "paid members"
  }

  return `subscribers of ${formatTierList(lock.tiers)}`
}

function lockHeading(lock, subject) {
  const audience = lockAudience(lock)

  if (subject === "book") {
    return `This book is for ${audience} only.`
  }

  return `This post is for ${audience} only.`
}

const lockCtas = new WeakMap()

function hideElement(element, hidden) {
  element.hidden = hidden
  element.style.display = hidden ? "none" : ""
}

/* The CTA markup is fixed; member state and lock wording are patched in place
 * so the anchors Portal wired listeners onto stay the same elements. */
function buildLockCta(subject) {
  const aside = document.createElement("aside")
  const content = document.createElement("div")
  const heading = document.createElement("h2")
  const subheading = document.createElement("h5")
  const action = document.createElement("a")
  const signinLine = document.createElement("p")
  const signinSmall = document.createElement("small")
  const signin = document.createElement("a")

  aside.className = `gh-post-upgrade-cta post-upgrade-cta paywall-cta post-upgrade-cta--locked${subject === "book" ? " book-lock-cta" : ""}`
  aside.dataset.bookLockCta = subject
  content.className = "gh-post-upgrade-cta-content"
  subheading.className = "post-upgrade-cta__subheading"
  subheading.textContent = subject === "book" ? "To read this book?" : "To read this post?"
  action.className = "gh-btn"
  signin.dataset.portal = "signin"
  signin.href = "#/portal/signin"
  signin.textContent = "Sign In"
  signinSmall.append("Already a member? ", signin)
  signinLine.append(signinSmall)
  content.append(heading, subheading, action, signinLine)
  aside.append(content)

  return aside
}

function updateLockCta(cta, lock, member) {
  const heading = cta.querySelector("h2")
  const action = cta.querySelector(".gh-btn")
  const signinLine = cta.querySelector("p")

  heading.textContent = lockHeading(lock, cta.dataset.bookLockCta)

  if (member) {
    action.dataset.portal = "account/plans"
    action.href = "#/portal/account/plans"
    action.textContent = "Upgrade your account"
    signinLine.hidden = true
  } else {
    action.dataset.portal = "signup"
    action.href = "#/portal/signup"
    action.textContent = "Subscribe"
    signinLine.hidden = false
  }
}

function applyLockCta(key, insertAfter, subject, lock, member) {
  let cta = lockCtas.get(key)

  if (!cta || !cta.isConnected) {
    cta = buildLockCta(subject)
    lockCtas.set(key, cta)
    insertAfter.insertAdjacentElement("afterend", cta)
  }

  updateLockCta(cta, lock, member)
}

function removeLockCta(key) {
  const cta = lockCtas.get(key)

  if (!cta) {
    return
  }

  cta.remove()
  lockCtas.delete(key)
}

function appendLockIcon(container) {
  if (!container || container.querySelector(".toc__lock")) {
    return
  }

  const lock = document.createElement("span")
  const screenReader = document.createElement("span")

  lock.className = "toc__lock toc__lock--book"
  lock.innerHTML = LOCK_ICON
  screenReader.className = "for-screen-reader"
  screenReader.textContent = "Locked"
  lock.append(screenReader)
  container.append(lock)
}

let shelfPortalBound = false

function openPortal(action) {
  const anchor = document.createElement("a")

  anchor.href = action === "account/plans" ? "#/portal/account/plans" : "#/portal/signup"
  anchor.dataset.portal = action === "account/plans" ? "account/plans" : "signup"
  anchor.hidden = true
  anchor.setAttribute("aria-hidden", "true")
  document.body.append(anchor)
  anchor.click()
  window.setTimeout(() => anchor.remove(), 15000)
}

function bindShelfPortal() {
  if (shelfPortalBound) {
    return
  }

  shelfPortalBound = true
  document.addEventListener(
    "click",
    (event) => {
      const target = event.target instanceof Element ? event.target : null
      const book = target ? target.closest(".library__book[data-book-locked='true']") : null

      if (!book) {
        return
      }

      event.preventDefault()
      event.stopPropagation()
      event.stopImmediatePropagation()
      openPortal(book.dataset.bookPortalAction || "signup")
    },
    true
  )
}

function applyShelfLock(figure, member) {
  figure.dataset.bookLocked = "true"
  figure.dataset.bookPortalAction = member ? "account/plans" : "signup"
  figure
    .querySelectorAll(".shelf__face--front, .shelf__face--back")
    .forEach((face) => appendLockOverlay(face))

  if (!figure.querySelector(".book-lock-badge")) {
    const caption = figure.querySelector("h2")
    const badge = document.createElement("span")

    badge.className = "book-lock-badge"
    badge.innerHTML = `${LOCK_ICON}<span>Locked</span>`
    ;(caption || figure).append(badge)
  }

  bindShelfPortal()
}

function clearShelfLock(figure) {
  delete figure.dataset.bookLocked
  delete figure.dataset.bookPortalAction
  figure
    .querySelectorAll(".book-lock-overlay, .book-lock-badge")
    .forEach((element) => element.remove())
}

function applyTocLeafLock(leaf) {
  leaf.classList.add("toc__leaf--book-locked")
  appendLockIcon(leaf.querySelector(".toc__thumbnail"))
}

function clearTocLeafLock(leaf) {
  leaf.classList.remove("toc__leaf--book-locked")
  leaf.querySelectorAll(".toc__lock--book").forEach((element) => element.remove())
}

function appendLockOverlay(container) {
  if (!container || container.querySelector(".book-lock-overlay")) {
    return
  }

  const overlay = document.createElement("span")

  overlay.className = "book-lock-overlay"
  overlay.setAttribute("aria-hidden", "true")
  overlay.innerHTML = LOCK_ICON
  container.append(overlay)
}

function suppressSubscribeCta() {
  document.getElementById("subscribe-cta")?.remove()
}

function lockBookPage(book, lock, member) {
  book.querySelectorAll(".toc, .book__meta-row").forEach((element) => hideElement(element, true))
  appendLockOverlay(book.querySelector(".book__sidebar"))
  book.dataset.bookLocked = "true"
  applyLockCta(book, book, "book", lock, member)
  suppressSubscribeCta()
}

function unlockBookPage(book) {
  book.querySelectorAll(".toc, .book__meta-row").forEach((element) => hideElement(element, false))
  book.querySelectorAll(".book__sidebar .book-lock-overlay").forEach((element) => element.remove())
  removeLockCta(book)
  delete book.dataset.bookLocked
}

function lockPostPage(page, lock, member) {
  const content = page.querySelector(".post > .post__content")

  if (!content) {
    return
  }

  page
    .querySelectorAll(".post > .post-upgrade-cta, .post .post__comments")
    .forEach((element) => hideElement(element, true))
  hideElement(content, true)
  page.dataset.bookLocked = "true"
  applyLockCta(page, content, "post", lock, member)
  suppressSubscribeCta()
}

function unlockPostPage(page) {
  const content = page.querySelector(".post > .post__content")

  page
    .querySelectorAll(".post > .post-upgrade-cta, .post .post__comments")
    .forEach((element) => hideElement(element, false))

  if (content) {
    hideElement(content, false)
  }

  removeLockCta(page)
  delete page.dataset.bookLocked
}

function parseTargetTags(target) {
  const tags = []

  if (target.dataset.bookTags) {
    target.dataset.bookTags.split("||").forEach((part) => {
      const separator = part.indexOf("::")

      if (separator === -1) {
        const slug = normalizeBookValue(part)

        if (slug) {
          tags.push({ slug, name: "" })
        }

        return
      }

      tags.push({
        slug: normalizeBookValue(part.slice(0, separator)),
        name: part.slice(separator + 2).trim()
      })
    })
  }

  if (tags.length === 0 && target.dataset.bookSlug) {
    tags.push({ slug: normalizeBookValue(target.dataset.bookSlug), name: "" })
  }

  if (target.dataset.bookSlugs) {
    target.dataset.bookSlugs.split(",").forEach((slug) => {
      const normalized = normalizeBookValue(slug)

      if (normalized) {
        tags.push({ slug: normalized, name: "" })
      }
    })
  }

  return tags
}

function deniedLockForTarget(target, explicitLocks, member, seen) {
  const tags = parseTargetTags(target)

  for (const tag of tags) {
    const lock = explicitLocks.get(tag.slug)

    if (lock) {
      let allowed = seen.get(lock)

      if (allowed === undefined) {
        allowed = memberHasBookAccess(lock, member)
        seen.set(lock, allowed)
      }

      if (!allowed) {
        return lock
      }
    }
  }

  return null
}

function hasAnyLock(targets, explicitLocks) {
  return targets.some((target) => {
    return parseTargetTags(target).some((tag) => explicitLocks.has(tag.slug))
  })
}

function applyLockState(targets, explicitLocks, member) {
  const seen = new Map()

  targets.forEach((target) => {
    const lock = deniedLockForTarget(target, explicitLocks, member, seen)

    if (!lock) {
      clearTargetLock(target)
      return
    }

    if (target.classList.contains("book")) {
      lockBookPage(target, lock, member)
      return
    }

    if (target.classList.contains("page--page")) {
      lockPostPage(target, lock, member)
      return
    }

    if (target.classList.contains("toc__leaf")) {
      applyTocLeafLock(target)
      return
    }

    if (target.classList.contains("library__book")) {
      applyShelfLock(target, member)
    }
  })
}

function clearTargetLock(target) {
  if (target.classList.contains("book") && target.dataset.bookLocked === "true") {
    unlockBookPage(target)
    return
  }

  if (target.classList.contains("page--page") && target.dataset.bookLocked === "true") {
    unlockPostPage(target)
    return
  }

  if (
    target.classList.contains("toc__leaf") &&
    target.classList.contains("toc__leaf--book-locked")
  ) {
    clearTocLeafLock(target)
    return
  }

  if (target.classList.contains("library__book") && target.dataset.bookLocked === "true") {
    clearShelfLock(target)
  }
}

let lockContext = null
let recheckPromise = null
let recheckBound = false
let portalWasOpen = false

/* Portal updates the member session without a page load (checkout, OTC
 * sign-in). After a Portal close, tab focus or a bfcache restore, refetch the
 * session and apply the new entitlement to whatever is on screen. */
async function recheckLocks() {
  if (!lockContext || recheckPromise) {
    return recheckPromise
  }

  recheckPromise = (async () => {
    try {
      const fetched = await fetchCurrentMember()

      if (fetched === undefined) {
        return
      }

      const member = normalizeMember(fetched)

      writeMemberCache(member)
      applyLockState(lockContext.targets, lockContext.explicitLocks, member)
    } finally {
      recheckPromise = null
    }
  })()

  return recheckPromise
}

function checkPortalState() {
  const open = Boolean(document.querySelector("#ghost-portal-root iframe[title='portal-popup']"))

  if (open) {
    portalWasOpen = true
    return
  }

  if (portalWasOpen) {
    portalWasOpen = false
    recheckLocks()
  }
}

function observePortalRoot(root) {
  const observer = new MutationObserver(checkPortalState)

  observer.observe(root, { childList: true, subtree: true })
  checkPortalState()
}

function bindPortalClose() {
  const root = document.getElementById("ghost-portal-root")

  if (root) {
    observePortalRoot(root)
    return
  }

  const bodyObserver = new MutationObserver(() => {
    const added = document.getElementById("ghost-portal-root")

    if (added) {
      bodyObserver.disconnect()
      observePortalRoot(added)
    }
  })

  bodyObserver.observe(document.body, { childList: true })
}

function bindRecheck() {
  if (recheckBound) {
    return
  }

  recheckBound = true
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible") {
      recheckLocks()
    }
  })
  window.addEventListener("focus", recheckLocks)
  window.addEventListener("pageshow", (event) => {
    if (event.persisted) {
      recheckLocks()
    }
  })
  bindPortalClose()
}

export async function initBookLocks() {
  const root = document.documentElement
  const explicitLocks = parseBookLocks(root.dataset.bookLocks)
  const targets = [
    ...document.querySelectorAll("[data-book-tags], [data-book-slug], [data-book-slugs]")
  ]

  try {
    if (!hasAnyLock(targets, explicitLocks)) {
      return
    }

    lockContext = { targets, explicitLocks }
    bindRecheck()

    const serverMember = readServerMember()

    if (serverMember !== undefined) {
      writeMemberCache(serverMember)
      applyLockState(targets, explicitLocks, serverMember)
      return
    }

    const member = await resolveFallbackMember()

    applyLockState(targets, explicitLocks, member)
  } finally {
    root.classList.remove(PENDING_CLASS)
  }
}

initBookLocks()
