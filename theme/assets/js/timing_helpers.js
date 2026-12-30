/* Timing helpers, ported from Writebook (timing_helpers.js). */
export function nextFrame() {
  return new Promise(requestAnimationFrame)
}
