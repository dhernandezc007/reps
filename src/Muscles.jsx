import { memo } from 'react'
import * as body from './body.js'
import { MUSCLES } from './exercises.js'

/** level: { muscleId: 0..1 }. Shapes shared by two muscles show the stronger one. */
function shade(level, view) {
  const out = {}
  for (const [m, v] of Object.entries(level)) for (const s of MUSCLES[m]?.[view] || []) out[s] = Math.max(out[s] || 0, v)
  return out
}
const BOX = { full: [30, 90, 664, 1276], upper: [152, 268, 420, 420], lower: [172, 660, 380, 380], calf: [172, 960, 380, 380] }

export const Body = memo(function Body({ level, view, crop = 'full', label }) {
  const s = shade(level, view)
  const [x, y, w, h] = BOX[crop]
  return (
    <svg viewBox={`${x + (view === 'back' ? 724 : 0)} ${y} ${w} ${h}`} className={'body body-' + crop} role={label ? 'img' : undefined} aria-label={label} aria-hidden={label ? undefined : true}>
      {Object.entries(body[view]).map(([slug, paths]) =>
        paths.map((d, i) => <path key={slug + i} d={d} className={slug === 'hair' ? 'b-hair' : 'b'} style={s[slug] ? { fill: 'var(--ink)', fillOpacity: 0.3 + s[slug] * 0.7 } : undefined} />),
      )}
    </svg>
  )
})

export const levelOf = (ex) => ({ ...Object.fromEntries(ex.secondary.map((m) => [m, 0.2])), ...Object.fromEntries(ex.primary.map((m) => [m, 1])) })

export const Thumb = memo(function Thumb({ ex }) {
  const m = MUSCLES[ex.primary[0]]
  const view = ex.primary[0] === 'calves' || !m.front || ex.primary[0] === 'triceps' ? 'back' : 'front'
  const crop = ex.primary[0] === 'calves' ? 'calf' : ex.group === 'Legs' || ex.cardio ? 'lower' : 'upper'
  return <span className="thumb"><Body level={levelOf(ex)} view={view} crop={crop} /></span>
})
