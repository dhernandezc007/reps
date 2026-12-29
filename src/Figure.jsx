// Animated movement demos. Each exercise is two poses of a jointed figure plus
// its machine; joints in between are solved, so limbs keep their length.
import { useEffect, useRef, useState } from 'react'

const L = { torso: 52, ua: 30, fa: 30, th: 44, sh: 42 }
const rad = (d) => (d * Math.PI) / 180
const go = ([x, y], deg, len) => [x + Math.cos(rad(deg)) * len, y + Math.sin(rad(deg)) * len]
const ease = (x) => x * x * (3 - 2 * x)
const mix = (a, b, t) => (Array.isArray(a) ? a.map((v, i) => v + (b[i] - v) * t) : a + (b - a) * t)

/** Two-bone solve: where the elbow or knee sits between two ends. */
function joint(a, b, l1, l2, sign) {
  const d = Math.max(Math.abs(l1 - l2) + 0.01, Math.min(l1 + l2 - 0.01, Math.hypot(b[0] - a[0], b[1] - a[1])))
  const base = Math.atan2(b[1] - a[1], b[0] - a[0])
  const bend = Math.acos((l1 * l1 + d * d - l2 * l2) / (2 * l1 * d))
  const mid = go(a, ((base + sign * bend) * 180) / Math.PI, l1)
  return [mid, [a[0] + Math.cos(base) * d, a[1] + Math.sin(base) * d]]
}

const lerpPose = (a, b, t) =>
  Object.fromEntries(Object.keys(a).map((k) => [k, k in b ? mix(a[k], b[k], t) : a[k]]))

function solve(p) {
  const j = { hip: p.hip }
  j.sh = p.tor !== undefined ? go(p.hip, p.tor, L.torso) : p.sh
  const up = (Math.atan2(j.sh[1] - j.hip[1], j.sh[0] - j.hip[0]) * 180) / Math.PI
  j.up = up
  j.head = go(j.sh, p.nod !== undefined ? p.nod : up, 21)
  if (p.ua !== undefined) {
    j.el = go(j.sh, p.ua, L.ua)
    j.ha = go(j.el, p.fa, L.fa)
  } else {
    const h = p.hr ? go(go(j.sh, up, p.hr[0]), up + 90, p.hr[1]) : p.ha
    if (p.el) (j.el = p.el), (j.ha = h)
    else [j.el, j.ha] = joint(j.sh, h, L.ua, L.fa, p.eb ?? 1)
  }
  if (p.kn) (j.kn = p.kn), (j.ft = p.ft)
  else if (p.tha !== undefined) {
    j.kn = go(p.hip, p.tha, L.th)
    j.ft = go(j.kn, p.sha, L.sh)
  } else [j.kn, j.ft] = joint(p.hip, p.ft, L.th, L.sh, -1)
  j.toe = p.toe || go(j.ft, p.fd ?? 0, 13)
  if (p.ft2) [j.kn2, j.ft2] = p.kn2 ? [p.kn2, p.ft2] : joint(p.hip, p.ft2, L.th, L.sh, -1)
  if (j.ft2) j.toe2 = go(j.ft2, p.fd2 ?? 0, 13)
  if (p.ua2 !== undefined) (j.el2 = go(j.sh, p.ua2, L.ua)), (j.ha2 = go(j.el2, p.fa2, L.fa))
  j.arch = p.arch || 0
  return j
}

/* Shape helpers: [kind, ...numbers]. Kinds: l line, c circle, d disc, r rounded box. */
const l = (a, b, w = 4) => ['l', a, b, w]
const pad = (a, b, w = 8) => ['p', a, b, w]
const cable = (a, b) => ['w', a, b]
const disc = (c, r) => ['d', c, r]
const FLOOR = 188
const seat = (x1 = 78, x2 = 122, y = 141) => [pad([x1, y], [x2, y]), l([(x1 + x2) / 2, y + 4], [(x1 + x2) / 2, FLOOR])]
const back = (x = 77, y1 = 70, y2 = 126) => pad([x, y1], [x + 4, y2])
const stack = (x = 212, y1 = 40) => [...[0, 1, 2, 3, 4, 5, 6].map((i) => l([x - 11, FLOOR - 8 - i * 9], [x + 11, FLOOR - 8 - i * 9], 6)), l([x - 16, y1], [x - 16, FLOOR], 3), l([x + 16, y1], [x + 16, FLOOR], 3), l([x - 16, y1], [x + 16, y1], 3)]
const rails = (x) => [l([x, 14], [x, FLOOR], 4), l([x - 18, FLOOR], [x + 18, FLOOR], 5)]
const bell = (c) => [disc(c, 7.5)]
/** Kettlebell hanging from a hand, in the direction `deg`. */
const kettle = (c, deg = 90) => [['k', go(c, deg, 5)], disc(go(c, deg, 15), 9.5)]
const mat = () => [l([12, 191], [208, 191], 4)]

/* Walking and running loop instead of going from a to b. A step cycle starts as
   the foot lands; `hip` and `knee` are [moment, degrees of bend] through it. */
const cycle = (keys, at) => {
  at -= Math.floor(at)
  const i = keys.findIndex(([k], n) => at >= k && at < (keys[n + 1]?.[0] ?? 1))
  const [k0, v0] = keys[i], [k1, v1] = keys[i + 1] || [1, keys[0][1]]
  return mix(v0, v1, ease((at - k0) / (k1 - k0)))
}
const ANKLE = 176 // ankle height when standing on the belt
const gait = ({ secs, lean, arm, bend, low, hip, knee }) => (sec) => {
  const at = sec / secs
  const leg = (ph) => {
    const tha = 90 - cycle(hip, ph), sha = tha + cycle(knee, ph)
    const tilt = sha - 90, fd = Math.sign(tilt) * Math.max(0, Math.abs(tilt) - 12)
    const kn = go([0, 0], tha, L.th), ft = go(kn, sha, L.sh)
    return { tha, sha, fd, kn, ft, low: Math.max(ft[1], go(ft, fd, 13)[1]) }
  }
  const a = leg(at), b = leg(at + 0.5)
  const y = Math.min(ANKLE - Math.max(a.low, b.low), low) // stand on the lower foot; `low` leaves air between running steps
  const on = ([px, py]) => [106 + px, y + py]
  const swing = arm * Math.cos(at * 2 * Math.PI)
  return { hip: [106, y], tor: lean - 90, tha: a.tha, sha: a.sha, fd: a.fd, kn2: on(b.kn), ft2: on(b.ft), fd2: b.fd,
    ua: 90 + swing, fa: 90 + swing - bend, ua2: 90 - swing, fa2: 90 - swing - bend }
}
const treadmill = () => [pad([44, 186], [184, 186]), l([184, 184], [196, 84], 5), l([196, 84], [172, 92], 5), l([190, 78], [200, 90], 7)]
const SIT = { hip: [95, 130], ft: [143, 181], sh: [90, 78] }

const SIDE = {
  'chest-press': { a: { ...SIT, ha: [109, 90] }, b: { ha: [147, 88] }, hot: ['ua', 'chest'],
    under: () => [...seat(), back()], over: (j) => [l([128, 28], j.ha, 4), l([80, 28], [128, 28], 4), l([80, 28], [80, 70], 4), disc(j.ha, 5)] },
  'incline-press': { a: { hip: [98, 132], ft: [146, 181], sh: [74, 86], ha: [98, 80] }, b: { ha: [120, 48] }, hot: ['ua', 'chest'],
    under: () => [...seat(82, 126, 143), pad([62, 82], [86, 134])], over: (j) => [l([52, 34], j.ha), l([52, 34], [52, FLOOR]), disc(j.ha, 5)] },
  'smith-bench': { a: { hip: [130, 128], ft: [172, 181], sh: [78, 128], ha: [84, 111] }, b: { ha: [84, 70] }, hot: ['ua', 'chest'],
    under: () => [...rails(84), pad([56, 139], [142, 139]), l([66, 142], [66, FLOOR]), l([132, 142], [132, FLOOR])], over: (j) => [disc(j.ha, 15), ['h', j.ha, 4]] },
  'smith-incline': { a: { hip: [98, 132], ft: [146, 181], sh: [74, 86], ha: [92, 73] }, b: { ha: [92, 32] }, hot: ['ua', 'chest'],
    under: () => [...rails(92), ...seat(82, 126, 143), pad([62, 82], [86, 134])], over: (j) => [disc(j.ha, 13), ['h', j.ha, 4]] },
  'db-bench': { a: { hip: [130, 128], ft: [172, 181], sh: [78, 128], ha: [88, 110] }, b: { ha: [80, 70] }, hot: ['ua', 'chest'],
    under: () => [pad([56, 139], [142, 139]), l([66, 142], [66, FLOOR]), l([132, 142], [132, FLOOR])], over: (j) => bell(j.ha) },
  'lat-pulldown': { a: { ...SIT, sh: [93, 78], ha: [108, 21] }, b: { sh: [87, 79], ha: [106, 72] }, hot: ['ua', 'back'],
    under: (j) => [...seat(), ...stack(212, 8), l([108, 8], [196, 8], 3), cable([108, 8], j.ha)], over: (j) => [l([j.ha[0] - 9, j.ha[1] + 2], [j.ha[0] + 9, j.ha[1] - 2], 5), pad([124, 122], [132, 122], 9)] },
  'seated-row': { a: { hip: [82, 130], ft: [146, 160], fd: -70, sh: [84, 78], ha: [138, 100] }, b: { sh: [77, 78], ha: [93, 102] }, hot: ['ua', 'back'],
    under: (j) => [...seat(62, 112), l([158, 140], [150, 174], 6), l([154, 160], [196, FLOOR], 4), ...stack(), cable(j.ha, [196, 102])], over: (j) => [l([j.ha[0], j.ha[1] - 7], [j.ha[0], j.ha[1] + 7], 5)] },
  'db-row': { a: { hip: [84, 97], ft: [84, 181], sh: [133, 80], nod: -12, ha: [136, 139] }, b: { ha: [112, 101] }, hot: ['ua', 'back'],
    under: () => [['f', [133, 80], [158, 106]], ['f', [158, 106], [160, 134]], pad([146, 141], [212, 141]), l([156, 144], [156, FLOOR]), l([202, 144], [202, FLOOR])], over: (j) => bell(j.ha) },
  'back-extension': { a: { hip: [104, 130], ft: [156, 172], fd: -30, tor: -52, hr: [-20, 9], eb: 1 }, b: { tor: -118 }, hot: ['back'],
    under: () => [...seat(84, 128), l([152, 184], [180, 166], 6)], over: (j) => { const r = go(go(j.sh, j.up, -6), j.up - 90, 15); return [l([98, 146], r, 4), disc(r, 7)] } },
  'shoulder-press': { a: { ...SIT, ha: [106, 66] }, b: { ha: [99, 20] }, hot: ['ua', 'delt'],
    under: () => [...seat(), back()], over: (j) => [l([48, 52], j.ha), l([48, 52], [48, FLOOR]), disc(j.ha, 5)] },
  'face-pull': { a: { hip: [84, 96], ft: [90, 181], sh: [82, 44], el: [111, 44], ha: [140, 42] }, b: { sh: [80, 44], el: [66, 42], ha: [94, 32] }, hot: ['delt', 'ua'],
    under: (j) => [...stack(212, 14), l([196, 38], [190, 38], 6), cable(j.ha, [190, 38])], over: (j) => [disc(j.ha, 4)] },
  'biceps-curl': { a: { ...SIT, sh: [94, 79], ua: 38, fa: 34 }, b: { fa: -112 }, hot: ['ua'],
    under: () => [...seat(72, 118), pad([100, 97], [124, 116], 9), l([124, 116], [150, FLOOR])], over: (j) => [l(j.el, j.ha, 3), disc(j.ha, 5)] },
  'triceps-extension': { a: { ...SIT, sh: [94, 79], ua: 38, fa: -100 }, b: { fa: 38 }, hot: ['ua'],
    under: () => [...seat(72, 118), pad([100, 97], [124, 116], 9), l([124, 116], [150, FLOOR])], over: (j) => [l(j.el, j.ha, 3), disc(j.ha, 5)] },
  pushdown: { a: { hip: [90, 96], ft: [92, 181], sh: [94, 45], ua: 96, fa: -38 }, b: { fa: 74 }, hot: ['ua'],
    under: (j) => [...stack(212, 8), l([122, 8], [196, 8], 3), cable([122, 8], j.ha)], over: (j) => [l([j.ha[0] - 6, j.ha[1] + 2], [j.ha[0] + 6, j.ha[1] - 2], 5)] },
  'cable-single-pushdown': { a: { hip: [90, 96], ft: [92, 181], sh: [94, 45], ua: 96, fa: -38, ua2: 118, fa2: 40 }, b: { fa: 74 }, hot: ['ua'],
    under: (j) => [...stack(212, 8), l([122, 8], [196, 8], 3), cable([122, 8], j.ha)], over: (j) => [disc(j.ha, 5)] },
  'cable-overhead-extension': { a: { hip: [104, 102], ft: [134, 181], ft2: [82, 181], sh: [126, 55], nod: -72, ua: -28, fa: -176 }, b: { fa: -30 }, hot: ['ua'],
    under: (j) => [...stack(28, 14), l([44, 34], [50, 34], 6), cable([50, 34], j.ha)], over: (j) => [disc(j.ha, 4)] },
  'cable-kickback': { a: { hip: [82, 98], ft: [88, 181], sh: [125, 69], nod: -14, ua: 162, fa: 72 }, b: { fa: 164 }, hot: ['ua'],
    under: (j) => [...stack(212, 14), l([196, 134], [190, 134], 6), cable(j.ha, [190, 134])], over: (j) => [disc(j.ha, 4)] },
  'cable-front-raise': { a: { hip: [106, 96], ft: [108, 181], sh: [108, 45], ua: 88, fa: 82 }, b: { ua: 4, fa: 0 }, hot: ['delt'],
    under: (j) => [...stack(28, 14), l([44, 178], [54, 178], 6), cable([54, 178], j.ha)], over: (j) => [disc(j.ha, 5)] },
  'push-up': { a: { hip: [122, 168], ft: [36, 172], fd: 62, sh: [174, 166], ha: [168, 185] }, b: { hip: [117.5, 144.5], sh: [167, 128] }, hot: ['ua', 'chest'],
    under: mat, over: () => [] },
  'cable-curl': { a: { hip: [90, 96], ft: [92, 181], sh: [92, 45], ua: 88, fa: 66 }, b: { fa: -58 }, hot: ['ua'],
    under: (j) => [...stack(212, 14), l([196, 178], [186, 178], 6), cable(j.ha, [186, 178])], over: (j) => [disc(j.ha, 5)] },
  'hammer-curl': { a: { hip: [112, 96], ft: [114, 181], sh: [114, 45], ua: 92, fa: 84 }, b: { fa: -56 }, hot: ['ua', 'fa'],
    under: () => [], over: (j) => bell(j.ha) },
  'leg-press': { a: { hip: [84, 146], ft: [134, 122], fd: -112, sh: [50, 107], ha: [84, 160] }, b: { ft: [158, 107] }, hot: ['th'],
    under: () => [pad([38, 112], [72, 154], 9), pad([72, 156], [100, 159], 9), l([84, 162], [84, FLOOR]), l([60, FLOOR], [200, FLOOR], 4), l([108, 172], [206, 112], 4)],
    over: (j) => { const m = go(j.ft, -22, 6); return [l(go(m, -112, 30), go(m, 68, 16), 7), l(m, go(m, 58, 34), 4)] } },
  'leg-extension': { a: { hip: [92, 118], sh: [84, 67], ha: [100, 122], tha: 4, sha: 98, fd: 10 }, b: { sha: 6, fd: -82 }, hot: ['th'],
    under: () => [pad([76, 130], [126, 131], 9), pad([68, 62], [74, 118], 9), l([100, 134], [100, FLOOR]), l([80, FLOOR], [124, FLOOR])],
    over: (j) => { const a = go(j.kn, (Math.atan2(j.ft[1] - j.kn[1], j.ft[0] - j.kn[0]) * 180) / Math.PI, 36); const an = (Math.atan2(j.ft[1] - j.kn[1], j.ft[0] - j.kn[0]) * 180) / Math.PI; return [l(j.kn, go(a, an - 90, 10), 3), disc(go(a, an - 90, 11), 6)] } },
  'leg-curl': { a: { hip: [92, 118], sh: [84, 67], ha: [100, 122], tha: 4, sha: 12, fd: -76 }, b: { sha: 112, fd: 24 }, hot: ['thb'],
    under: () => [pad([76, 130], [120, 131], 9), pad([68, 62], [74, 118], 9), l([100, 134], [100, FLOOR]), l([80, FLOOR], [124, FLOOR])],
    over: (j) => { const an = (Math.atan2(j.ft[1] - j.kn[1], j.ft[0] - j.kn[0]) * 180) / Math.PI; const a = go(go(j.kn, an, 36), an + 90, 11); return [l(j.kn, a, 3), disc(a, 6), pad([114, 108], [126, 109], 7)] } },
  'smith-squat': { a: { hip: [90, 97], ft: [102, 181], sh: [97, 46], ha: [102, 40] }, b: { hip: [70, 140], sh: [97, 95], ha: [102, 89] }, hot: ['th', 'glute'],
    under: () => rails(92), over: (j) => [disc([92, j.sh[1] - 7], 15), ['h', [92, j.sh[1] - 7], 4]] },
  'hack-squat': { a: { hip: [108, 92], ft: [150, 163], fd: 24, sh: [82, 47], ha: [100, 62] }, b: { hip: [128, 126], sh: [102, 81], ha: [120, 96] }, hot: ['th'],
    under: (j) => [l([44, 20], [136, 178], 4), l([136, 178], [190, FLOOR], 4), l([140, 169], [182, 188], 7), pad(go(j.sh, 150, 13), go(j.hip, 150, 13), 9)], over: (j) => [pad(go(j.sh, -120, 9), go(go(j.sh, -120, 9), -30, 8), 8)] },
  'smith-rdl': { a: { hip: [90, 97], ft: [92, 181], sh: [95, 45], ha: [104, 104] }, b: { hip: [66, 101], sh: [112, 77], ha: [104, 136], nod: -20 }, hot: ['thb', 'glute'],
    under: () => rails(104), over: (j) => [disc(j.ha, 15), ['h', j.ha, 4]] },
  'db-rdl': { a: { hip: [90, 97], ft: [92, 181], sh: [95, 45], ha: [102, 104] }, b: { hip: [66, 101], sh: [112, 77], ha: [108, 136], nod: -20 }, hot: ['thb', 'glute'],
    under: () => [], over: (j) => bell(j.ha) },
  'hip-thrust': { a: { hip: [112, 163], ft: [164, 181], sh: [72, 130], nod: -105, ha: [118, 147] }, b: { hip: [124, 131], nod: -150, ha: [122, 114] }, hot: ['thb', 'glute'],
    under: () => [...rails(120), pad([44, 146], [76, 146]), l([60, 150], [60, FLOOR])], over: (j) => [disc([120, j.ha[1]], 12), ['h', [120, j.ha[1]], 4]] },
  'treadmill-walk': { gait: gait({ secs: 1.15, lean: 2, arm: 24, bend: 18, low: 200, hip: [[0, 24], [0.52, -14], [0.85, 27]], knee: [[0, 4], [0.14, 14], [0.4, 5], [0.7, 58], [0.96, 4]] }), hot: ['shin', 'glute'], hot2: ['shin'], under: treadmill },
  'treadmill-jog': { gait: gait({ secs: 0.8, lean: 6, arm: 32, bend: 82, low: 95, hip: [[0, 28], [0.4, -16], [0.78, 38]], knee: [[0, 14], [0.16, 34], [0.38, 14], [0.66, 88], [0.95, 14]] }), hot: ['th', 'shin'], hot2: ['th', 'shin'], under: treadmill },
  'treadmill-run': { gait: gait({ secs: 0.66, lean: 10, arm: 44, bend: 92, low: 94, hip: [[0, 34], [0.36, -24], [0.76, 56]], knee: [[0, 16], [0.14, 36], [0.34, 14], [0.62, 112], [0.94, 18]] }), hot: ['th', 'thb', 'shin'], hot2: ['th', 'shin'], under: treadmill },
  'glute-kickback': { a: { hip: [104, 98], sh: [142, 62], ha: [168, 96], tha: 62, sha: 128, fd: 60 }, b: { tha: 132, sha: 146, fd: 70 }, hot: ['thb', 'glute'],
    under: () => [['f', [104, 98], [112, 140]], ['f', [112, 140], [104, 181]], ['f', [104, 181], [117, 181]], pad([132, 88], [158, 66], 9), l([146, 80], [176, FLOOR]), l([86, FLOOR], [190, FLOOR])],
    over: (j) => { const m = go(j.ft, 150, 7); return [l(go(m, 60, 12), go(m, -120, 10), 7)] } },
  'calf-raise': { a: { ...SIT, ha: [122, 116], ft: [142, 181], toe: [154, 175] }, b: { ft: [143, 164] }, hot: ['shin'],
    under: () => [...seat(), pad([152, 183], [166, 183], 10)], over: (j) => [pad([j.kn[0] - 12, j.kn[1] - 13], [j.kn[0] + 2, j.kn[1] - 12], 9), l([j.kn[0] - 4, j.kn[1] - 14], [186, 104], 4), l([186, 104], [186, FLOOR], 4)] },
  'barbell-curl': { a: { hip: [90, 96], ft: [92, 181], sh: [92, 45], ua: 90, fa: 74 }, b: { fa: -60 }, hot: ['ua'],
    under: () => [], over: (j) => [disc(j.ha, 13), ['h', j.ha, 3.5]] },
  'db-curl': { a: { hip: [90, 96], ft: [92, 181], sh: [92, 45], ua: 92, fa: 84 }, b: { fa: -58 }, hot: ['ua'], under: () => [], over: (j) => bell(j.ha) },
  'incline-curl': { a: { hip: [98, 132], ft: [146, 181], sh: [74, 86], ua: 94, fa: 88 }, b: { fa: -52 }, hot: ['ua'],
    under: () => [...seat(82, 126, 143), pad([62, 82], [86, 134])], over: (j) => bell(j.ha) },
  'preacher-curl': { a: { ...SIT, sh: [94, 79], ua: 38, fa: 34 }, b: { fa: -100 }, hot: ['ua'],
    under: () => [...seat(72, 118), pad([100, 97], [124, 116], 9), l([124, 116], [150, FLOOR])], over: (j) => [disc(j.ha, 12), ['h', j.ha, 3.5]] },
  'concentration-curl': { a: { hip: [84, 130], ft: [132, 181], sh: [112, 87], nod: -30, ua: 74, fa: 84 }, b: { fa: -74 }, hot: ['ua'],
    under: () => seat(62, 108), over: (j) => bell(j.ha) },
  'goblet-squat': { a: { hip: [90, 97], ft: [98, 181], sh: [92, 45], ha: [111, 58] }, b: { hip: [68, 138], sh: [94, 93], ha: [113, 106] }, hot: ['th', 'glute'],
    under: () => [], over: (j) => kettle([j.ha[0], j.ha[1] - 3]) },
  'kb-swing': { a: { hip: [64, 108], ft: [92, 181], sh: [104, 75], nod: -24, ua: 122, fa: 126 }, b: { hip: [90, 97], sh: [87, 45], nod: -90, ua: 6, fa: 2 }, hot: ['thb', 'glute'],
    under: () => [], over: (j) => kettle(j.ha, (Math.atan2(j.ha[1] - j.el[1], j.ha[0] - j.el[0]) * 180) / Math.PI) },
  'kb-deadlift': { a: { hip: [62, 126], ft: [92, 181], sh: [101, 92], nod: -30, ha: [100, 151] }, b: { hip: [90, 97], sh: [91, 45], nod: -88, ha: [97, 104] }, hot: ['thb', 'glute'],
    under: () => [], over: (j) => kettle(j.ha) },
  'kb-rdl': { a: { hip: [92, 97], sh: [93, 45], nod: -88, ha: [98, 104], kn: [94, 140], ft: [90, 181], fd: 0, ft2: [96, 181] }, b: { hip: [92, 100], sh: [142, 86], nod: -14, ha: [142, 145], kn: [49, 104], ft: [8, 104], fd: 95, ft2: [98, 181] }, hot: ['glute'],
    under: () => [], over: (j) => kettle(j.ha) },
  'kb-lunge': { a: { hip: [118, 97], ft: [122, 181], sh: [118, 45], ha: [120, 104], kn2: [122, 140], ft2: [118, 181], fd2: 0 }, b: { hip: [94, 134], sh: [95, 82], ha: [97, 141], kn2: [82, 176], ft2: [42, 172], fd2: 62 }, hot: ['th', 'glute'],
    under: () => [], over: (j) => kettle(j.ha) },

  /* Stretches and yoga: a is the way in, b is the hold. */
  'forward-fold': { a: { hip: [92, 97], ft: [98, 181], sh: [94, 45], nod: -88, ha: [102, 104] }, b: { hip: [84, 98], sh: [112, 142], nod: 80, ha: [106, 182] }, hot: ['thb', 'shin'] },
  'quad-stretch': { a: { hip: [96, 97], sh: [98, 45], ha: [94, 104], kn: [98, 140], ft: [94, 181], fd: 0, ft2: [98, 181] }, b: { ha: [76, 100], kn: [97, 141], ft: [76, 104], fd: -110 }, hot: ['th'] },
  'calf-stretch': { a: { hip: [100, 98], sh: [112, 48], ha: [158, 62], ft: [122, 181], ft2: [92, 181] }, b: { hip: [98, 114], sh: [118, 66], ft: [132, 181], ft2: [48, 181] }, hot: [], hot2: ['shin'], wall: 168 },
  'chest-opener': { a: { hip: [106, 96], ft: [106, 181], sh: [106, 44], ha: [100, 103] }, b: { sh: [103, 44], ha: [58, 80], nod: -100 }, hot: ['chest', 'delt'] },
  'triceps-stretch': { a: { hip: [106, 96], ft: [106, 181], sh: [106, 45], ua: 60, fa: 60 }, b: { ua: -82, fa: 112 }, hot: ['ua'] },
  'seated-fold': { a: { hip: [58, 174], kn: [101, 175], ft: [143, 176], fd: -88, sh: [58, 122], nod: -90, ha: [92, 168] }, b: { sh: [102, 147], nod: 6, ha: [144, 166] }, hot: ['thb', 'back'] },
  'figure-four': { a: { hip: [116, 176], sh: [64, 177], ha: [122, 184], kn: [142, 142], ft: [162, 180], fd: 0, kn2: [140, 144], ft2: [160, 180] }, b: { ha: [112, 146], kn: [122, 133], ft: [163, 128], fd: -80, kn2: [150, 150], ft2: [118, 130], fd2: -120 }, hot: ['glute', 'thb'] },
  'knees-to-chest': { a: { hip: [120, 175], sh: [68, 177], ha: [126, 184], kn: [146, 141], ft: [166, 180], fd: 0 }, b: { ha: [106, 134], kn: [98, 137], ft: [137, 126], fd: -60 }, hot: ['back', 'glute'] },
  'childs-pose': { a: { hip: [84, 136], sh: [92, 85], nod: -80, ha: [104, 140], kn: [96, 178], ft: [55, 182], fd: 180 }, b: { hip: [66, 160], sh: [115, 168], nod: 24, ha: [173, 183], kn: [105, 180], ft: [65, 183] }, hot: ['back'] },
  'cat-cow': { a: { hip: [74, 138], sh: [126, 132], arch: 12, nod: -58, ha: [128, 184], kn: [76, 180], ft: [36, 183], fd: 180 }, b: { arch: -20, nod: 62 }, hot: ['back'], sway: true },
  'down-dog': { a: { hip: [82, 140], sh: [132, 134], nod: 10, ha: [168, 184], ft: [72, 181] }, b: { hip: [104, 98], sh: [138, 137], nod: 60, ha: [172, 184], ft: [80, 181] }, hot: ['thb', 'shin'] },
  'low-lunge': { a: { hip: [88, 132], sh: [94, 81], ha: [124, 130], ft: [136, 181], kn2: [74, 178], ft2: [34, 183], fd2: 180 }, b: { hip: [98, 146], sh: [94, 94], ha: [100, 36], ft: [142, 181], kn2: [64, 179], ft2: [24, 183] }, hot: ['glute'], hot2: ['th'] },
  cobra: { a: { hip: [112, 177], sh: [164, 176], nod: 0, ha: [160, 187], el: [138, 172], kn: [68, 180], ft: [27, 183], fd: 180 }, b: { sh: [154, 146], nod: -66, el: [148, 170], ha: [166, 187] }, hot: ['abs'] },
  pigeon: { a: { hip: [96, 164], sh: [102, 113], nod: -84, ha: [128, 164], kn: [138, 178], ft: [112, 184], fd: 180, kn2: [54, 176], ft2: [14, 184], fd2: 180 }, b: { hip: [94, 168], sh: [138, 146], nod: 14, ha: [182, 184] }, hot: ['glute', 'th'] },
  bridge: { a: { hip: [116, 176], sh: [64, 178], nod: 180, el: [90, 184], ha: [118, 185], ft: [152, 181] }, b: { hip: [108, 148] }, hot: ['glute', 'thb'] },
  'legs-up': { a: { hip: [132, 175], sh: [80, 177], el: [102, 183], ha: [130, 185], kn: [150, 136], ft: [156, 98], fd: -90 }, b: { hip: [142, 176], sh: [90, 178], el: [112, 184], ha: [140, 186], kn: [150, 133], ft: [153, 92], fd: 185 }, hot: ['thb', 'shin'], wall: 168 },
  rest: { a: { hip: [116, 177], sh: [64, 178], el: [88, 184], ha: [116, 185], kn: [158, 172], ft: [196, 181], fd: -70 }, b: { kn: [159, 179], ft: [200, 181], ha: [117, 185] }, hot: [] },

  'ab-crunch': { a: { hip: [98, 130], ft: [146, 181], tor: -98, hr: [8, 19], eb: 1 }, b: { tor: -52 }, hot: ['abs'],
    under: () => [...seat(80, 124), pad([80, 100], [84, 126])], over: (j) => [l([72, 108], go(j.head, j.up - 90, 18), 4), l(go(j.head, j.up - 90, 18), j.ha, 4), disc(j.ha, 5)] },
}

for (const d of Object.values(SIDE)) {
  if (!d.under) (d.pose = true), (d.under = () => [...mat(), ...(d.wall ? [l([d.wall, 20], [d.wall, 188], 5)] : [])])
  if (!d.over) d.over = () => []
}

/* Front view: points for one side, mirrored. */
const FSEAT = { head: 44, sh: [19, 70], hip: [11, 122], kn: [19, 142], ft: [19, 180] }
const FRONT = {
  'pec-deck': { a: { ...FSEAT, el: [45, 80], ha: [64, 64] }, b: { el: [30, 86], ha: [7, 74] }, hot: ['chest'],
    under: () => [pad([120, 62], [120, 120], 30), pad([98, 140], [142, 140])], behind: (j, m) => [l(m([58, 14]), m([j.ha[0], 26]), 4), l(m([j.ha[0], 26]), m(j.ha), 4)], each: (j, m) => [l(m([j.ha[0], j.ha[1] - 7]), m([j.ha[0], j.ha[1] + 9]), 5)], extra: [l([62, 14], [178, 14])] },
  'rear-delt-fly': { a: { ...FSEAT, el: [22, 84], ha: [9, 72] }, b: { el: [47, 72], ha: [74, 68] }, hot: ['delt'],
    under: () => [pad([98, 140], [142, 140])], behind: (j, m) => [l(m([58, 14]), m([j.ha[0], 26]), 4), l(m([j.ha[0], 26]), m(j.ha), 4)], each: (j, m) => [l(m([j.ha[0], j.ha[1] - 7]), m([j.ha[0], j.ha[1] + 9]), 5)], extra: [l([62, 14], [178, 14])], top: [pad([120, 92], [120, 122], 26)] },
  'lateral-raise': { a: { ...FSEAT, el: [28, 98], ha: [22, 124] }, b: { el: [49, 68], ha: [74, 80] }, hot: ['delt'],
    under: () => [pad([120, 62], [120, 120], 30), pad([98, 140], [142, 140])], each: (j, m) => { const c = [(j.el[0] * 2 + j.sh[0]) / 3 + 8, (j.el[1] * 2 + j.sh[1]) / 3 - 4]; return [l(m([26, 40]), m(c), 4), l(m([c[0] - 4, c[1] - 7]), m([c[0] + 4, c[1] + 7]), 7)] }, extra: [l([94, 40], [146, 40])] },
  'hip-abduction': { a: { ...FSEAT, el: [30, 98], ha: [28, 124], kn: [12, 142], ft: [12, 180] }, b: { kn: [44, 138], ft: [48, 176] }, hot: ['th'],
    under: () => [pad([120, 62], [120, 120], 30), pad([98, 134], [142, 134])], each: (j, m) => [l(m([j.kn[0] + 12, j.kn[1] - 9]), m([j.kn[0] + 12, j.kn[1] + 9]), 7)], extra: [] },
  'hip-adduction': { a: { ...FSEAT, el: [30, 98], ha: [28, 124], kn: [44, 138], ft: [48, 176] }, b: { kn: [15, 142], ft: [15, 180] }, hot: ['th'],
    under: () => [pad([120, 62], [120, 120], 30), pad([98, 134], [142, 134])], each: (j, m) => [l(m([j.kn[0] - 11, j.kn[1] - 9]), m([j.kn[0] - 11, j.kn[1] + 9]), 6)], extra: [] },
}

/* Standing, facing you. Arms given as angles (ua, fa) swing in an arc; 0 is straight out, 90 is down. */
const FSTAND = { head: 25, sh: [19, 51], hip: [11, 103], kn: [14, 143], ft: [16, 181] }
const towers = () => [l([20, 8], [20, 188]), l([220, 8], [220, 188]), l([20, 8], [220, 8]), l([12, 188], [28, 188], 5), l([212, 188], [228, 188], 5)]
/** Cable fly: a pulley at height y on each side. */
const fly = (y, a, b) => ({ a: { ...FSTAND, ...a }, b, hot: ['chest'], under: towers, extra: [], behind: (j, m) => [l(m([100, y]), m([94, y]), 7), cable(m([94, y]), m(j.ha))], each: (j, m) => [disc(m(j.ha), 4.5)] })
FRONT['cable-fly'] = fly(56, { el: [46, 58], ha: [73, 57] }, { el: [38, 73], ha: [6, 74] })
FRONT['cable-fly-low'] = fly(176, { el: [40, 71], ha: [60, 91] }, { el: [38, 68], ha: [6, 50] })
FRONT['cable-fly-high'] = fly(18, { el: [44, 42], ha: [68, 30] }, { el: [33, 77], ha: [6, 97] })
FRONT['cable-rear-delt-fly'] = { a: { ...FSTAND, el: [22, 68], ha: [-6, 58] }, b: { el: [47, 54], ha: [74, 52] }, hot: ['delt'], under: towers, extra: [],
  behind: (j, m) => [l(m([100, 56]), m([94, 56]), 7)], each: (j, m) => [cable(m([-94, 56]), m(j.ha)), disc(m(j.ha), 4)] }
FRONT['db-lateral-raise'] = { a: { ...FSTAND, ua: 82, fa: 86 }, b: { ua: 6, fa: -2 }, hot: ['delt'], under: () => [], extra: [], each: (j, m) => bell(m(j.ha)) }
FRONT['cable-lateral-raise'] = { a: { ...FSTAND, ua: 94, fa: 120 }, b: { ua: 6, fa: -2 }, still: { ua: 62, fa: 140 }, hot: ['delt'], extra: [],
  under: () => [l([20, 8], [20, 188]), l([12, 188], [28, 188], 5), l([20, 176], [26, 176], 7)], each: (j, m, i) => (i ? [] : [cable([26, 176], m(j.ha)), disc(m(j.ha), 4.5)]) }

const kbTop = (j) => kettle([120, j.ha[1]])
FRONT['kb-sumo'] = { a: { head: 25, sh: [19, 51], hip: [11, 103], kn: [30, 143], ft: [40, 181], el: [20, 80], ha: [5, 104] }, b: { head: 60, sh: [19, 86], hip: [12, 138], kn: [48, 146], ft: [40, 181], el: [20, 113], ha: [5, 138] }, hot: ['th'], under: () => [], extra: [], each: () => [], end: kbTop }
FRONT.butterfly = { pose: true, a: { head: 82, sh: [19, 108], hip: [12, 160], kn: [40, 148], ft: [8, 178], el: [30, 134], ha: [12, 170] }, b: { kn: [54, 170] }, hot: ['th'], under: mat, extra: [], each: () => [] }
FRONT['easy-seat'] = { pose: true, a: { head: 84, sh: [19, 111], hip: [12, 162], kn: [52, 172], ft: [10, 181], el: [35, 136], ha: [44, 163] }, b: { head: 80, sh: [20, 107] }, hot: [], under: mat, extra: [], each: () => [], sway: true }

const P = ([x, y]) => `${x.toFixed(2)},${y.toFixed(2)}`
const Bone = ({ a, b, w, on, far }) => (
  <line x1={a[0]} y1={a[1]} x2={b[0]} y2={b[1]} strokeWidth={w} className={on ? 'fig-on' : far ? 'fig-far' : 'fig'} />
)
const Gear = ({ shapes }) =>
  shapes.map((s, i) => {
    const [k, a, b, w] = s
    if (k === 'd') return <circle key={i} cx={a[0]} cy={a[1]} r={b} className="gear-disc" />
    if (k === 'h') return <circle key={i} cx={a[0]} cy={a[1]} r={b} className="gear-hole" />
    if (k === 'k') return <circle key={i} cx={a[0]} cy={a[1]} r="6" className="gear-ring" />
    if (k === 'f') return <Bone key={i} a={a} b={b} w={12} far />
    return <polyline key={i} points={`${P(a)} ${P(b)}`} strokeWidth={k === 'w' ? 1.5 : w} className={k === 'p' ? 'gear-pad' : k === 'w' ? 'gear-wire' : 'gear'} />
  })

function Side({ def, t }) {
  const j = solve(def.gait ? def.gait(t) : lerpPose(def.a, def.b, t))
  const on = (k) => def.hot.includes(k)
  // Patches of working muscle that sit on the trunk
  const along = (f, off) => go(mix(j.sh, j.hip, f), j.up + 90, off)
  return (
    <>
      <Gear shapes={def.under(j)} />
      {j.ft2 && <><Bone a={j.ft2} b={j.toe2} w={9} far /><Bone a={j.kn2} b={j.ft2} w={12} far on={def.hot2?.includes('shin')} /><Bone a={j.hip} b={j.kn2} w={15} far on={def.hot2?.includes('th')} /></>}
      {j.ha2 && <><Bone a={j.sh} b={j.el2} w={11} far /><Bone a={j.el2} b={j.ha2} w={9} far /></>}
      <circle cx={j.head[0]} cy={j.head[1]} r="10.5" className="fig-fill" />
      <Bone a={j.ft} b={j.toe} w={9} />
      <Bone a={j.kn} b={j.ft} w={12} on={on('shin')} />
      <Bone a={j.hip} b={j.kn} w={16} on={on('th')} />
      {on('thb') && <line x1={go(mix(j.hip, j.kn, 0.12), 0, 0)[0]} y1={mix(j.hip, j.kn, 0.12)[1]} x2={mix(j.hip, j.kn, 0.92)[0]} y2={mix(j.hip, j.kn, 0.92)[1]} strokeWidth="13" className="fig-on" />}
      <path d={`M${P(j.sh)} Q${P(go(mix(j.sh, j.hip, 0.5), j.up + 90, j.arch * 2))} ${P(j.hip)}`} strokeWidth="22" className="fig fig-line" />
      {on('chest') && <Bone a={along(0.08, 6)} b={along(0.36, 6)} w={10} on />}
      {on('back') && <path d={`M${P(along(0.1, -6))} Q${P(along(0.46, j.arch * 1.7 - 6))} ${P(along(0.82, -6))}`} strokeWidth="10" className="fig-on fig-line" />}
      {on('abs') && <Bone a={along(0.4, 6)} b={along(0.92, 6)} w={10} on />}
      {on('glute') && <Bone a={along(0.98, -4)} b={along(1.04, -3)} w={16} on />}
      <line x1={j.sh[0]} y1={j.sh[1]} x2={j.el[0]} y2={j.el[1]} strokeWidth="14" className="fig-gap" />
      <Bone a={j.sh} b={j.el} w={11} on={on('ua')} />
      <Bone a={j.el} b={j.ha} w={9} on={on('fa')} />
      {on('delt') && <circle cx={j.sh[0]} cy={j.sh[1]} r="7.5" className="fig-on-fill" />}
      <Gear shapes={def.over(j)} />
    </>
  )
}

function Front({ def, t }) {
  const pose = lerpPose(def.a, def.b, t)
  const bend = (p) => { if (p.ua === undefined) return p; const el = go(p.sh, p.ua, 29); return { ...p, el, ha: go(el, p.fa, 28) } }
  const j = bend(pose)
  const arms = [j, def.still ? bend({ ...pose, ...def.still }) : j] // `still` rests the second arm
  const on = (k) => def.hot.includes(k)
  const sides = [1, -1].map((s) => (p) => [120 + p[0] * s, p[1]])
  return (
    <>
      <Gear shapes={[...def.under(j), ...def.extra, ...(def.behind ? sides.flatMap((m) => def.behind(j, m)) : [])]} />
      <circle cx="120" cy={j.head} r="11" className="fig-fill" />
      <path d={`M101,${j.sh[1]} L139,${j.sh[1]} L130,${j.hip[1] - 2} L110,${j.hip[1] - 2} Z`} className="fig-trunk" />
      {on('chest') && sides.map((m, i) => <Bone key={i} a={m([6, j.sh[1] + 8])} b={m([14, j.sh[1] + 6])} w={13} on />)}
      {sides.map((m, i) => (
        <g key={i}>
          <Bone a={m(j.hip)} b={m(j.kn)} w={15} on={on('th')} />
          <Bone a={m(j.kn)} b={m(j.ft)} w={11} />
        </g>
      ))}
      {def.top && <Gear shapes={def.top} />}
      {sides.map((m, i) => (
        <g key={i}>
          <line x1={m(j.sh)[0]} y1={m(j.sh)[1]} x2={m(arms[i].el)[0]} y2={m(arms[i].el)[1]} strokeWidth="14" className="fig-gap" />
          <Bone a={m(j.sh)} b={m(arms[i].el)} w={11} />
          <Bone a={m(arms[i].el)} b={m(arms[i].ha)} w={9} />
          {on('delt') && !(i && def.still) && <circle cx={m(j.sh)[0]} cy={m(j.sh)[1]} r="8.5" className="fig-on-fill" />}
          <Gear shapes={def.each(j, m, i)} />
        </g>
      ))}
      {def.end && <Gear shapes={def.end(j)} />}
    </>
  )
}

// Centre each scene: machines with a weight stack fill the frame, the rest sit left of it.
const SHIFT = { 'push-up': 0, 'cable-overhead-extension': 0, 'cable-front-raise': 0, 'barbell-curl': -14, 'db-curl': -14, 'incline-curl': -8, 'preacher-curl': 0, 'concentration-curl': -6, 'goblet-squat': -14, 'kb-swing': 6, 'kb-deadlift': -14, 'kb-rdl': -14, 'kb-lunge': -14, 'chest-press': 0, 'incline-press': -8, 'smith-incline': -8, 'shoulder-press': -8, 'biceps-curl': 0, 'triceps-extension': 0, 'back-extension': 14, 'smith-squat': -14, 'smith-rdl': -14, 'db-rdl': -14, 'hip-thrust': 0, 'treadmill-walk': 8, 'treadmill-jog': 8, 'treadmill-run': 8, 'smith-bench': 0, 'db-bench': 0, 'leg-extension': 0, 'leg-curl': 0, 'ab-crunch': 0, 'hammer-curl': 4 }
const frame = (id) => `${SHIFT[id] ?? (FRONT[id] ? 10 : SIDE[id].pose ? 0 : 16)} 0 220 194`

export function Pose({ id, t }) {
  const def = SIDE[id] || FRONT[id]
  if (!def) return null
  return SIDE[id] ? <Side def={def} t={t} /> : <Front def={def} t={t} />
}

// One rep: lift for 1.1s, hold, lower for 2s, rest. Shows the tempo to copy.
const tempo = (s) => {
  s %= 4
  if (s < 0.4) return 0
  if (s < 1.5) return ease((s - 0.4) / 1.1)
  if (s < 1.9) return 1
  if (s < 3.9) return 1 - ease((s - 1.9) / 2)
  return 0
}

// Stretches ease in, hold with slow breathing, and ease out again.
const holdTempo = (s, sway) => {
  if (sway) return (1 - Math.cos((s * Math.PI) / 4)) / 2
  s %= 11
  return s < 2.5 ? ease(s / 2.5) : s < 9 ? 1 : 1 - ease((s - 9) / 2)
}
/** Pose for the guided player: ease in once, then breathe for as long as it lasts. */
export function Hold({ id, sec, flip }) {
  const def = SIDE[id] || FRONT[id]
  const t = def.sway ? holdTempo(sec, true) : sec < 2.5 ? ease(Math.max(0, sec) / 2.5) : 0.97 + 0.03 * Math.cos(((sec - 2.5) * Math.PI) / 3)
  return <svg viewBox={frame(id)} aria-hidden="true" style={flip ? { transform: 'scaleX(-1)' } : undefined}><Pose id={id} t={t} /></svg>
}

export default function Demo({ id, name }) {
  const def = SIDE[id] || FRONT[id]
  const still = typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches
  const [play, setPlay] = useState(!still)
  const [t, setT] = useState(still ? 1 : 0)
  const clock = useRef(0)
  useEffect(() => {
    if (!play) return
    let raf, prev
    const tick = (now) => {
      clock.current += prev ? Math.min(now - prev, 100) / 1000 : 0
      prev = now
      setT(def.gait ? clock.current : def.pose ? holdTempo(clock.current, def.sway) : tempo(clock.current))
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [play, id])
  return (
    <button className="demo" onClick={() => setPlay(!play)} aria-label={`${name} demonstration. ${play ? 'Pause' : 'Play'}`}>
      <svg viewBox={frame(id)} aria-hidden="true"><Pose id={id} t={t} /></svg>
      <span className="demo-state" aria-hidden="true">
        <svg viewBox="0 0 24 24">{play ? <path d="M8 6v12M16 6v12" /> : <path d="M8 5.5v13l10.5-6.5z" className="solid" />}</svg>
      </span>
    </button>
  )
}
