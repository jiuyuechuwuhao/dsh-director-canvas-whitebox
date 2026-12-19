
export function computeSafeArea(viewportW, viewportH, targetAspect) {
  const ratios = { '9:16': 9 / 16, '16:9': 16 / 9, '2.35:1': 2.35 }
  const target = ratios[targetAspect] || 16 / 9
  const current = viewportW / viewportH
  if (current > target) {
    const w = viewportH * target
    return { x: Math.round((viewportW - w) / 2), y: 0, w: Math.round(w), h: viewportH }
  }
  const h = viewportW / target
  return { x: 0, y: Math.round((viewportH - h) / 2), w: viewportW, h: Math.round(h) }
}

export function computeRuleOfThirds(x, y, w, h) {
  return {
    lines: [
      { x1: x + w / 3, y1: y, x2: x + w / 3, y2: y + h },
      { x1: x + (2 * w) / 3, y1: y, x2: x + (2 * w) / 3, y2: y + h },
      { x1: x, y1: y + h / 3, x2: x + w, y2: y + h / 3 },
      { x1: x, y1: y + (2 * h) / 3, x2: x + w, y2: y + (2 * h) / 3 },
    ],
  }
}
