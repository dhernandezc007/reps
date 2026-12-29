// Turns a training log into one clear piece of advice.
// `days` is { 'YYYY-MM-DD': { s: [[weight, reps], ...] } } for a single exercise.

export const iso = (d = new Date()) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`

export const daysBetween = (a, b) =>
  Math.round((Date.parse(b + 'T12:00Z') - Date.parse(a + 'T12:00Z')) / 864e5)

/** Last item. Array.at() is missing from older Safari. */
export const final = (list) => list[list.length - 1]

/** Best set of a session: heaviest weight, then most reps. */
export const topSet = (sets) =>
  sets.reduce((best, s) => (!best || s[0] > best[0] || (s[0] === best[0] && s[1] > best[1]) ? s : best), null)

/** Sessions that hold at least one set, oldest first. */
export const sessions = (days = {}) =>
  Object.keys(days)
    .filter((d) => days[d].s.length)
    .sort()
    .map((date) => ({ date, sets: days[date].s, top: topSet(days[date].s) }))

const tidy = (n) => Math.round(n * 100) / 100
/** Cardio sets are [minutes, miles]. Adds up a session. */
export const totals = (sets) => sets.reduce(([m, d], s) => [tidy(m + s[0]), tidy(d + s[1])], [0, 0])
/** One lifting set. Bodyweight exercises only have reps. */
export const setText = (ex, [w, r]) => (ex.body ? `${r} rep${r === 1 ? '' : 's'}` : `${w} lb × ${r}`)
export const cardioText = ([min, mi]) => `${min} min${mi ? `, ${mi} mi` : ''}`

/** Where the number pickers start: the last session's best set, or a gentle first guess. */
export const startSet = (ex, days) =>
  final(sessions(days))?.top ||
  (ex.cardio
    ? [ex.reps[0], Math.round((ex.reps[0] * ex.mph) / 6) / 10]
    : ex.body ? [0, ex.reps[0]]
    : [ex.start || (ex.kind === 'Dumbbells' ? 15 : ex.kind === 'Kettlebell' ? 20 : 30), ex.reps[0] + 2])

/** Typed values turned into sets, or null if one is unfinished. Distance may be left blank. */
export function cleanSets(ex, rows) {
  const max = ex.cardio ? [600, 100] : [1500, 100]
  const sets = rows.map((row) => row.map((v, i) => Math.min(max[i], ex.cardio && i === 1 && v === '' ? 0 : parseFloat(v))))
  const ok = sets.every(([a, b]) => Number.isFinite(a) && Number.isFinite(b) && (ex.cardio ? a > 0 : b > 0))
  return ok ? sets : null
}

/** Everything logged, grouped by day, newest first. */
export function byDay(logs, exercises) {
  const days = {}
  for (const ex of exercises) for (const { date, sets } of sessions(logs[ex.id])) (days[date] = days[date] || []).push({ ex, sets })
  return Object.keys(days).sort().reverse().map((date) => ({ date, done: days[date] }))
}

/** The whole log as a spreadsheet: one row per set, oldest first. Weight is as logged, with the Smith bar in its own column. */
export function toCsv(logs, exercises) {
  const rows = byDay(logs, exercises).reverse().flatMap(({ date, done }) =>
    done.flatMap(({ ex, sets }) => sets.map(([a, b], i) =>
      [date, ex.name, ex.group, ex.kind, i + 1, ...(ex.cardio ? ['', '', '', a, b || ''] : [ex.body ? '' : a, ex.bar || '', b, '', ''])])))
  const calm = sessions(logs.unwind).flatMap(({ date, sets }) => sets.map(([min], i) => [date, 'Unwind session', 'Unwind', '', i + 1, '', '', '', min, '']))
  const all = [...rows, ...calm].sort((a, b) => a[0].localeCompare(b[0]))
  const cell = (v) => (/[",\r\n]/.test(v) ? `"${String(v).replace(/"/g, '""')}"` : v)
  return [['Date', 'Exercise', 'Group', 'Equipment', 'Set', 'Weight (lb)', 'Bar (lb)', 'Reps', 'Minutes', 'Miles'], ...all].map((r) => r.map(cell).join(',')).join('\r\n') + '\r\n'
}

const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`
const PLATEAU_DAYS = 14
const LAYOFF_DAYS = 21

/** Cardio advice: build up time first, then speed. */
function adviseCardio(ex, days, today) {
  const [lo, hi] = ex.reps
  const all = sessions(days)
  // Same speed as last time, for a different number of minutes.
  const plan = (min, mph) => { const r = Math.round((min * mph) / 6) / 10; return { w: min, r, label: cardioText([min, r]) } }
  if (!all.length)
    return { kind: 'start', title: 'Start easy', body: `Try ${lo} minutes at a pace you can keep up. Log the time and distance shown on the treadmill.`, options: [plan(lo, ex.mph)] }
  const last = final(all)
  const [min, mi] = totals(last.sets)
  const mph = min ? (mi / min) * 60 : 0
  const idle = daysBetween(last.date, today)
  if (idle > LAYOFF_DAYS) {
    const less = Math.max(5, Math.round((min * 0.7) / 5) * 5)
    return { kind: 'ease', title: 'Ease back in', body: `It has been ${plural(idle, 'day')} since your last ${ex.noun}. Start with a shorter one.`, options: less < min ? [plan(less, mph)] : [] }
  }
  const title = `Last time: ${cardioText([min, mi])}`
  if (min >= hi) return { kind: 'steady', title, body: 'That is a solid session. Keep the time the same and go a little faster when it feels easy.', options: [] }
  const more = Math.min(hi, min + ex.step)
  return { kind: 'steady', title, body: `If that felt comfortable, try ${more} minutes at the same pace.`, options: [plan(more, mph)] }
}

/** Bodyweight advice: more reps, then a harder version. */
function adviseBody(ex, days, today) {
  const [lo, hi] = ex.reps
  const all = sessions(days)
  const goal = (r) => ({ w: 0, r, label: setText(ex, [0, r]) })
  if (!all.length)
    return { kind: 'start', title: 'Find your starting point', body: 'Do as many clean reps as you can, stopping when you have about two left. Log it, and suggestions start from there.' }
  const last = final(all)
  const r = last.top[1]
  const idle = daysBetween(last.date, today)
  if (idle > LAYOFF_DAYS) {
    const less = Math.max(1, Math.round(r * 0.7))
    return { kind: 'ease', title: 'Ease back in', body: `It has been ${plural(idle, 'day')} since your last session. Start with fewer reps.`, options: less < r ? [goal(less)] : [] }
  }
  if (last.sets.length >= 2 && last.sets.every((s) => s[1] >= hi))
    return { kind: 'up', title: 'Ready for a harder version', body: `Every set reached ${hi} reps last time. ${ex.harder}` }
  const title = `Last time: ${setText(ex, last.top)}`
  if (r >= hi) return { kind: 'steady', title, body: `You hit ${hi}. Do it on every set, then try a harder version.`, options: [] }
  return { kind: 'steady', title, body: r < lo ? `Build up to ${lo} clean reps. An easier version is a good way to get there.` : `Match it, then try for ${r + 1}.`, options: [goal(r + 1)] }
}

export function advise(ex, days, today = iso()) {
  if (ex.cardio) return adviseCardio(ex, days, today)
  if (ex.body) return adviseBody(ex, days, today)
  const [lo, hi] = ex.reps
  const all = sessions(days)
  if (!all.length)
    return {
      kind: 'start',
      title: 'Find your starting weight',
      body: `Pick a weight you can lift ${lo + 2} times and still have two good reps left. Log it, and suggestions start from there.`,
    }

  const last = final(all)
  const [w, r] = last.top
  const idle = daysBetween(last.date, today)
  const heavier = { w: w + ex.step, r: lo, label: `${w + ex.step} lb × ${lo}` }
  const oneMore = { w, r: r + 1, label: `${w} lb × ${r + 1}` }
  const down = Math.max(0, Math.round((w * 0.9) / 5) * 5)

  if (idle > LAYOFF_DAYS)
    return {
      kind: 'ease',
      title: 'Ease back in',
      body: `It has been ${plural(idle, 'day')} since your last session. Start a little lighter and you should be back to ${w} lb soon.`,
      options: down < w ? [{ w: down, r: Math.min(r, hi), label: `${down} lb × ${Math.min(r, hi)}` }] : [],
    }

  // How long has the top set been exactly the same?
  let first = all.length - 1
  while (first > 0 && all[first - 1].top[0] === w && all[first - 1].top[1] === r) first--
  const run = all.length - first
  const since = all[first].date
  // Two sessions at least a week apart, so a single busy weekend never counts as a plateau.
  const stuck = run >= 2 && daysBetween(since, last.date) >= 7 && daysBetween(since, today) >= PLATEAU_DAYS

  if (stuck) {
    const weeks = Math.floor(daysBetween(since, today) / 7)
    const lead = `You have done ${w} lb × ${r} for ${weeks} weeks.`
    if (weeks >= 5 && down < w && r < hi)
      return {
        kind: 'plateau',
        title: 'Try a lighter week',
        body: `${lead} Drop to ${down} lb for a week and focus on slow, clean reps, then come back and go for ${r + 1}.`,
        options: [{ w: down, r: hi, label: `${down} lb × ${hi}` }, oneMore],
      }
    if (r >= hi)
      return {
        kind: 'plateau',
        title: 'Time to go heavier',
        body: `${lead} That is the top of your rep range, so add ${ex.step} lb. Fewer reps at first is normal.`,
        options: [heavier],
      }
    return {
      kind: 'plateau',
      title: 'Go for one more rep',
      body: `${lead} Aim for ${r + 1} reps on your first set, or move up ${ex.step} lb and do ${lo}.`,
      options: r + 1 > lo + 1 ? [oneMore, heavier] : [oneMore],
    }
  }

  const working = last.sets.filter((s) => s[0] === w)
  if (working.length >= 2 && working.every((s) => s[1] >= hi))
    return {
      kind: 'up',
      title: 'Ready for more weight',
      body: `Every set at ${w} lb reached ${hi} reps last time. Add ${ex.step} lb and start again from ${lo}.`,
      options: [heavier],
    }

  if (r < lo)
    return {
      kind: 'hold',
      title: 'Stay at this weight',
      body: `Build up to ${lo} clean reps at ${w} lb before adding more. If your form slips, drop ${ex.step} lb.`,
      options: [oneMore],
    }

  return {
    kind: 'steady',
    title: `Last time: ${w} lb × ${r}`,
    body: r < hi ? `Match it, then try for ${r + 1}. Once you reach ${hi} on every set, go heavier.` : `You hit ${hi}. Do it on every set, then go heavier.`,
    options: r < hi ? [oneMore] : [],
  }
}

/** Sets per muscle over the last `n` days. Primary muscles count 1, assisting muscles 0.5. Cardio has no sets to count. */
export function volume(logs, exercises, today = iso(), n = 7) {
  const out = {}
  for (const ex of exercises.filter((e) => !e.cardio))
    for (const s of sessions(logs[ex.id])) {
      const ago = daysBetween(s.date, today)
      if (ago < 0 || ago >= n) continue
      for (const m of ex.primary) out[m] = (out[m] || 0) + s.sets.length
      for (const m of ex.secondary) out[m] = (out[m] || 0) + s.sets.length / 2
    }
  return out
}

/** What to train next: anything underway today, otherwise whichever of push, pull or legs has waited longest. */
export function nextRoutine(logs, routines, today) {
  const latest = (r) => final(r.ex.map((id) => final(sessions(logs[id]))?.date || '').sort())
  const doneToday = (r) => r.ex.filter((id) => logs[id]?.[today]?.s.length).length
  if (!routines.some(latest)) return routines[0]
  const underway = routines
    .filter((r) => doneToday(r) >= 2 && doneToday(r) < r.ex.length)
    .sort((a, b) => doneToday(b) / b.ex.length - doneToday(a) / a.ex.length)[0]
  if (underway) return underway
  // Workouts that share a slot (machine legs, kettlebell legs) stand in for each other.
  const slots = {}
  for (const r of routines) if (r.slot && (!slots[r.slot] || latest(r) > latest(slots[r.slot]))) slots[r.slot] = r
  return Object.values(slots).sort((a, b) => latest(a).localeCompare(latest(b)))[0]
}
