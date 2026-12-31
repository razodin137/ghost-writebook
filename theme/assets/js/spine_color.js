/* Spine cloth: samples the book's cover image and picks the dominant hue,
 * weighted by chroma so photos lead and near-grayscale covers fall back to
 * the existing `--shelf-edge` (tag color or paper). Disposable: delete this
 * file and its import + call in index.js to go back to the fallback only.
 */
const SAMPLE_SIZE = 48
const HUE_BINS = 12
const BIN_WIDTH = (Math.PI * 2) / HUE_BINS
const MIN_CHROMA = 0.025
const MIN_LIGHTNESS = 0.12
const MAX_LIGHTNESS = 0.94
const MIN_SHARE = 0.12
const SPINE_LIGHTNESS = [ 0.55, 0.7 ]
const SPINE_CHROMA = [ 0.06, 0.14 ]
const CHROMA_BOOST = 1.4

function linearChannel(channel) {
  const value = channel / 255
  return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4
}

function toOklab(r, g, b) {
  const red = linearChannel(r)
  const green = linearChannel(g)
  const blue = linearChannel(b)
  const l = Math.cbrt(0.4122214708 * red + 0.5363325363 * green + 0.0514459929 * blue)
  const m = Math.cbrt(0.2119034982 * red + 0.6806995451 * green + 0.1073969566 * blue)
  const s = Math.cbrt(0.0883024619 * red + 0.2817188376 * green + 0.6299787005 * blue)

  return [
    0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s
  ]
}

function zeroBins() {
  return Array.from({ length: HUE_BINS }).fill(0)
}

function spineColor(data) {
  const weights = zeroBins()
  const counts = zeroBins()
  const lSums = zeroBins()
  const aSums = zeroBins()
  const bSums = zeroBins()
  const total = data.length / 4

  for (let i = 0; i < data.length; i += 4) {
    if (data[i + 3] >= 128) {
      const [ lightness, a, b ] = toOklab(data[i], data[i + 1], data[i + 2])
      const chroma = Math.hypot(a, b)

      if (
        chroma >= MIN_CHROMA &&
        lightness >= MIN_LIGHTNESS &&
        lightness <= MAX_LIGHTNESS
      ) {
        const bin =
          Math.floor((Math.atan2(b, a) + Math.PI) / BIN_WIDTH) % HUE_BINS

        weights[bin] += chroma
        counts[bin] += 1
        lSums[bin] += lightness * chroma
        aSums[bin] += a * chroma
        bSums[bin] += b * chroma
      }
    }
  }

  let best = 0

  for (let bin = 1; bin < HUE_BINS; bin++) {
    if (weights[bin] > weights[best]) {
      best = bin
    }
  }

  let weight = 0
  let count = 0
  let lSum = 0
  let aSum = 0
  let bSum = 0

  for (const offset of [ -1, 0, 1 ]) {
    const bin = (best + offset + HUE_BINS) % HUE_BINS

    weight += weights[bin]
    count += counts[bin]
    lSum += lSums[bin]
    aSum += aSums[bin]
    bSum += bSums[bin]
  }

  if (!weight || count / total < MIN_SHARE) {
    return null
  }

  const lightness = lSum / weight
  const a = aSum / weight
  const b = bSum / weight
  const chroma = Math.hypot(a, b) * CHROMA_BOOST
  const hue = (Math.atan2(b, a) * 180) / Math.PI

  const spineLightness = Math.min(
    SPINE_LIGHTNESS[1],
    Math.max(SPINE_LIGHTNESS[0], lightness)
  )
  const spineChroma = Math.min(
    SPINE_CHROMA[1],
    Math.max(SPINE_CHROMA[0], chroma)
  )

  return `oklch(${Math.round(spineLightness * 100)}% ${spineChroma.toFixed(3)} ${Math.round((hue + 360) % 360) % 360})`
}

function sampleSpineColor(image) {
  try {
    const canvas = document.createElement("canvas")
    canvas.width = SAMPLE_SIZE
    canvas.height = SAMPLE_SIZE
    const context = canvas.getContext("2d")

    context.drawImage(image, 0, 0, SAMPLE_SIZE, SAMPLE_SIZE)

    return spineColor(
      context.getImageData(0, 0, SAMPLE_SIZE, SAMPLE_SIZE).data
    )
  } catch {
    return null
  }
}

export function initSpineColor() {
  const library = document.querySelector("[data-library]")
  const track = library?.querySelector(".shelf__track")

  if (!library || !track || library.classList.contains("library--no-spine-detect")) {
    return
  }

  const cached = new WeakMap()
  const pending = new WeakSet()

  function apply(book) {
    if (book.dataset.spineColor === "manual") {
      return
    }

    if (cached.has(book)) {
      book.style.setProperty("--shelf-edge", cached.get(book))
      return
    }

    if (pending.has(book)) {
      return
    }

    const image = book.querySelector(".shelf__face--front img.book__cover")

    if (!image) {
      return
    }

    const resolve = () => {
      pending.delete(book)

      const color = sampleSpineColor(image)

      if (!color) {
        return
      }

      cached.set(book, color)

      if (book.classList.contains("is-selected")) {
        book.style.setProperty("--shelf-edge", color)
      }
    }

    pending.add(book)

    if (image.complete && image.naturalWidth) {
      resolve()
    } else {
      image.addEventListener("load", resolve, { once: true })
      image.addEventListener(
        "error",
        () => pending.delete(book),
        { once: true }
      )
    }
  }

  function update() {
    const selected = track.querySelector(".shelf__book.is-selected")

    if (selected) {
      apply(selected)
    }
  }

  new MutationObserver(update).observe(track, {
    attributes: true,
    attributeFilter: [ "class" ],
    subtree: true
  })

  update()
}
