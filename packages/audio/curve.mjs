/** @param {number} position */
export function gains(position) {
  const angle = (Math.min(1, Math.max(-1, position)) + 1) * Math.PI / 4
  return [Math.cos(angle), Math.sin(angle)]
}
