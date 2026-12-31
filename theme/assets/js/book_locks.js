/* Whole-book locks for tag pages and the posts inside them.
 * Ghost has no native tag access, so this theme setting maps tag slugs to
 * members, paid, or named tiers. It gates what the theme shows; use Ghost's
 * native post visibility when content must be protected server-side.
 */

const ACTIVE_SUBSCRIPTION_STATUSES = new Set([ "active", "trialing", "comped", "gift" ])
const LOCK_RULE_SEPARATOR = /[;\n]+/

const LOCK_ICON = "<svg viewBox=\"0 0 24 24\" xmlns=\"http://www.w3.org/2000/svg\" aria-hidden=\"true\"><path d=\"M12 2a5 5 0 0 0-5 5v3H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8a2 2 0 0 0-2-2h-1V7a5 5 0 0 0-5-5Zm-3 8V7a3 3 0 0 1 6 0v3H9Zm3 4a1.5 1.5 0 0 1 .75 2.8V18a.75.75 0 0 1-1.5 0v-1.2A1.5 1.5 0 0 1 12 14Z\" fill=\"currentColor\"/></svg>"

function normalizeBookValue(value) {
  return String(value || "").trim().toLowerCase()
}

export function parseBookLocks(config) {
  const locks = new Map()

  if (!config) {
    return locks
  }

  String(config)
    .split(LOCK_RULE_SEPARATOR)
    .forEach((entry) => {
      const separator = entry.indexOf("=")

      if (separator === -1) {
        return
      }

      const slugs = entry
        .slice(0, separator)
        .split(",")
        .map(normalizeBookValue)
        .filter(Boolean)
      const spec = entry.slice(separator + 1).trim()
      const lowerSpec = spec.toLowerCase()
      let lock = null

      if (lowerSpec === "members" || lowerSpec === "member") {
        lock = { level: "members", tiers: [] }
      } else if (lowerSpec === "paid") {
        lock = { level: "paid", tiers: [] }
      } else if (lowerSpec.startsWith("tiers:")) {
        const tiers = spec
          .slice(spec.indexOf(":") + 1)
          .split("|")
          .map((tier) => tier.trim())
          .filter(Boolean)

        if (tiers.length > 0) {
          lock = { level: "tiers", tiers }
        }
      }

      if (!lock) {
        return
      }

      slugs.forEach((slug) => locks.set(slug, lock))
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

async function fetchCurrentMember() {
  const site = document.documentElement.dataset.ghostSite || window.location.origin
  const base = site.endsWith("/") ? site : `${site}/`
  const url = new URL("members/api/member/", base)

  try {
    const response = await fetch(url, {
      credentials: "same-origin",
      headers: { Accept: "application/json" }
    })

    if (!response.ok || response.status === 204) {
      return null
    }

    const text = await response.text()

    if (!text.trim()) {
      return null
    }

    const data = JSON.parse(text)

    return data.member || data
  } catch {
    return null
  }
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

function createLockCta(lock, member, subject) {
  const aside = document.createElement("aside")
  const content = document.createElement("div")
  const heading = document.createElement("h2")
  const subheading = document.createElement("h5")

  aside.className = `gh-post-upgrade-cta post-upgrade-cta paywall-cta post-upgrade-cta--locked${subject === "book" ? " book-lock-cta" : ""}`
  content.className = "gh-post-upgrade-cta-content"
  heading.textContent = lockHeading(lock, subject)
  subheading.className = "post-upgrade-cta__subheading"
  subheading.textContent = subject === "book" ? "To read this book?" : "To read this post?"
  content.append(heading, subheading)

  if (member) {
    const upgrade = document.createElement("a")

    upgrade.className = "gh-btn"
    upgrade.dataset.portal = "account/plans"
    upgrade.href = "#/portal/account/plans"
    upgrade.textContent = "Upgrade your account"
    content.append(upgrade)
  } else {
    const subscribe = document.createElement("a")
    const signinLine = document.createElement("p")
    const signinSmall = document.createElement("small")
    const signin = document.createElement("a")

    subscribe.className = "gh-btn"
    subscribe.dataset.portal = "signup"
    subscribe.href = "#/portal/signup"
    subscribe.textContent = "Subscribe"
    signin.dataset.portal = "signin"
    signin.href = "#/portal/signin"
    signin.textContent = "Sign In"
    signinSmall.append("Already a member? ", signin)
    signinLine.append(signinSmall)
    content.append(subscribe, signinLine)
  }

  aside.append(content)

  return aside
}

function appendLockIcon(container) {
  if (!container || container.querySelector(".toc__lock")) {
    return
  }

  const lock = document.createElement("span")
  const screenReader = document.createElement("span")

  lock.className = "toc__lock"
  lock.innerHTML = LOCK_ICON
  screenReader.className = "for-screen-reader"
  screenReader.textContent = "Locked"
  lock.append(screenReader)
  container.append(lock)
}

function applyShelfLock(figure) {
  if (figure.dataset.bookLocked === "true") {
    return
  }

  figure.dataset.bookLocked = "true"
  const caption = figure.querySelector("h2")
  const badge = document.createElement("span")

  badge.className = "book-lock-badge"
  badge.innerHTML = `${LOCK_ICON}<span>Locked</span>`
  ;(caption || figure).append(badge)
}

function applyTocLeafLock(leaf) {
  leaf.classList.add("toc__leaf--book-locked")
  appendLockIcon(leaf.querySelector(".toc__thumbnail"))
}

function lockBookPage(book, lock, member) {
  book.querySelectorAll(".toc, .book__meta-row").forEach((element) => element.remove())
  book.dataset.bookLocked = "true"
  book.insertAdjacentElement("afterend", createLockCta(lock, member, "book"))
}

function lockPostPage(page, lock, member) {
  const content = page.querySelector(".post > .post__content")

  if (!content) {
    return
  }

  page.querySelectorAll(".post > .post-upgrade-cta").forEach((element) => element.remove())
  content.hidden = true
  content.insertAdjacentElement("afterend", createLockCta(lock, member, "post"))
}

function targetSlugs(target) {
  const slugs = new Set()

  if (target.dataset.bookSlug) {
    slugs.add(normalizeBookValue(target.dataset.bookSlug))
  }

  if (target.dataset.bookSlugs) {
    target.dataset.bookSlugs.split(",").forEach((slug) => {
      const normalized = normalizeBookValue(slug)

      if (normalized) {
        slugs.add(normalized)
      }
    })
  }

  return slugs
}

function deniedLockForTarget(target, locks, member, seen) {
  let denied = null

  for (const slug of targetSlugs(target)) {
    const lock = locks.get(slug)

    if (lock && !denied) {
      let allowed = seen.get(lock)

      if (allowed === undefined) {
        allowed = memberHasBookAccess(lock, member)
        seen.set(lock, allowed)
      }

      if (!allowed) {
        denied = lock
      }
    }
  }

  return denied
}

function markLockedTargets(locks, member) {
  const seen = new Map()

  document.querySelectorAll("[data-book-slug], [data-book-slugs]").forEach((target) => {
    const lock = deniedLockForTarget(target, locks, member, seen)

    if (!lock) {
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
      applyShelfLock(target)
    }
  })
}

export async function initBookLocks() {
  const locks = parseBookLocks(document.documentElement.dataset.bookLocks)

  if (locks.size === 0) {
    return
  }

  const member = await fetchCurrentMember()
  markLockedTargets(locks, member)
}

initBookLocks()
