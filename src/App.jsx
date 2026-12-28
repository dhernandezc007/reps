import { useEffect, useMemo, useRef, useState } from 'react'
import { advise, cardioText, daysBetween, final, iso, nextRoutine, sessions, totals, volume } from './coach.js'
import { byId, EXERCISES, GROUPS, MUSCLES, ROUTINES } from './exercises.js'
import Demo from './Figure.jsx'
import { Body, levelOf, Thumb } from './Muscles.jsx'
import { poseById } from './poses.js'
import { exportLogs, importLogs, setName, setSets, useStore } from './store.js'
import { Icon, go } from './ui.jsx'
import { Player, PosePage, Unwind } from './Unwind.jsx'

/* ---- Small pieces ---- */
const when = (date, today) => {
  const n = daysBetween(date, today)
  return n <= 0 ? 'Today' : n === 1 ? 'Yesterday' : n < 7 ? `${n} days ago` : new Date(date + 'T12:00').toLocaleDateString(undefined, { month: 'short', day: 'numeric' })
}
/** The same, for the middle of a sentence. Month names keep their capital. */
const ago = (date, today) => when(date, today).replace(/^(Today|Yesterday)$/, (m) => m.toLowerCase())
const setText = ([w, r]) => `${w} lb × ${r}`
/** One line for a session: total time and distance for cardio, best set for lifts. */
const sessionText = (ex, s) => (ex.cardio ? cardioText(totals(s.sets)) : setText(s.top))
const count = (n) => `${n} set${n === 1 ? '' : 's'}`

/** Today's date, kept right when the app is reopened the next morning. */
function useToday() {
  const [d, set] = useState(iso)
  const [, tick] = useState(0) // the hour, for the greeting
  useEffect(() => {
    const f = () => (set(iso()), tick(new Date().getHours()))
    const t = setInterval(f, 30000)
    document.addEventListener('visibilitychange', f)
    return () => (clearInterval(t), document.removeEventListener('visibilitychange', f))
  }, [])
  return d
}

function Row({ ex, sub, done, onClick }) {
  return (
    <li>
      <button className="row" onClick={onClick || (() => go(ex.id))}>
        {done ? <span className="thumb ok"><Icon n="tick" className="tick" /></span> : <Thumb ex={ex} />}
        <div><h3>{ex.name}</h3><p className="num">{sub}</p></div>
        <Icon n="chev" className="chev" />
      </button>
    </li>
  )
}

/* ---- Today ---- */
const greet = (h) => (h < 4 ? 'Good evening' : h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening')

/** One friendly line under the greeting, based on the log. */
function nudge(trained, doneToday, unwound, today) {
  const week = [...trained].filter((d) => { const n = daysBetween(d, today); return n >= 0 && n < 7 }).length
  const prior = final([...trained].filter((d) => d < today).sort())
  if (doneToday) return unwound ? 'You trained and you slowed down. That is a full day.' : 'Great work today. A few minutes in Unwind will help you recover.'
  if (!prior) return 'Your first workout is ready when you are.'
  const gap = daysBetween(prior, today)
  if (gap > 6) return `It has been ${gap} days. Start easy, it comes back fast.`
  if (week >= 5) return `${week} workouts in 7 days. Resting today would be fine too.`
  return `${week} workout${week === 1 ? '' : 's'} in the last 7 days. ${gap === 1 ? 'You were here yesterday.' : 'Ready for another?'}`
}

const routineLevel = (r) => {
  const l = {}
  for (const id of r.ex) for (const [m, v] of Object.entries(levelOf(byId[id]))) l[m] = Math.max(l[m] || 0, v)
  return l
}

function Today({ logs, status, name, today, openRoutine, openData }) {
  const trained = useMemo(() => new Set(EXERCISES.flatMap((e) => sessions(logs[e.id]).map((s) => s.date))), [logs])
  const now = new Date(today + 'T12:00')
  const week = Array.from({ length: 7 }, (_, i) => { const d = new Date(now); d.setDate(d.getDate() - 6 + i); return d })
  const next = nextRoutine(logs, ROUTINES, today)
  const level = useMemo(() => routineLevel(next), [next])
  const doneNext = next.ex.filter((id) => logs[id]?.[today]?.s.length).length
  const rank = { plateau: 0, up: 1, ease: 2 }
  const tips = EXERCISES.map((ex) => ({ ex, a: advise(ex, logs[ex.id], today) }))
    .filter(({ ex, a }) => a.kind in rank && !logs[ex.id]?.[today]?.s.length)
    .sort((a, b) => rank[a.a.kind] - rank[b.a.kind]).slice(0, 3)
  const done = EXERCISES.filter((e) => logs[e.id]?.[today]?.s.length)
  return (
    <main>
      <div className="top">
        <p className="mute">{now.toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' })}</p>
        <button className="icon" onClick={openData} aria-label="Your name and data"><Icon n="more" /></button>
      </div>
      <h1>{greet(new Date().getHours())}{name && `, ${name}`}.</h1>
      <p className="mute">{nudge(trained, done.length > 0, logs.unwind?.[today]?.s.length > 0, today)}</p>
      {!name && <button className="add-name" onClick={openData}>Add your name</button>}
      {status === 'memory' && <p className="warn">This browser is blocking storage, so sets will be lost when you close the app. Turn off private browsing to keep them.</p>}
      <ol className="week">
        {week.map((d) => { const k = iso(d); return <li key={k} className={(trained.has(k) ? 'done ' : '') + (k === today ? 'now' : '')}>{d.toLocaleDateString(undefined, { weekday: 'narrow' })}<b>{d.getDate()}</b>{trained.has(k) && <span className="sr">trained</span>}</li> })}
      </ol>
      <button className="hero" onClick={() => openRoutine(next.id)}>
        <div><p>{doneNext ? `${doneNext} of ${next.ex.length} done` : 'Up next'}</p><h2>{next.name}</h2><p>{next.note}</p><span className="pill">{doneNext === next.ex.length ? 'Review' : doneNext ? 'Continue' : 'Start'}</span></div>
        <Body level={level} view={next.id === 'pull' ? 'back' : 'front'} />
      </button>
      {tips.length > 0 && <><h2>Suggestions</h2><ul className="list">{tips.map(({ ex, a }) => <Row key={ex.id} ex={ex} sub={a.options?.[0] ? `${a.title}: ${a.options[0].label}` : a.title} />)}</ul></>}
      {done.length > 0 && <><h2>Done today</h2><ul className="list">{done.map((ex) => { const s = sessions({ t: logs[ex.id][today] })[0]; return <Row key={ex.id} ex={ex} done sub={ex.cardio ? sessionText(ex, s) : `${count(s.sets.length)}, best ${setText(s.top)}`} /> })}</ul></>}
      <h2>Workouts</h2>
      <ul className="list plain">{ROUTINES.map((r) => <li key={r.id}><button className="row" onClick={() => openRoutine(r.id)}><div><h3>{r.name}</h3><p>{r.note}</p></div><Icon n="chev" className="chev" /></button></li>)}</ul>
      <h2>Cardio</h2>
      <ul className="list">{EXERCISES.filter((e) => e.cardio).map((ex) => { const last = final(sessions(logs[ex.id])); return <Row key={ex.id} ex={ex} sub={last ? `${sessionText(ex, last)}, ${ago(last.date, today)}` : `${ex.reps[0]} to ${ex.reps[1]} minutes`} /> })}</ul>
    </main>
  )
}

/* ---- Routine ---- */
function Routine({ r, logs, today, open }) {
  const level = useMemo(() => routineLevel(r), [r])
  return (
    <main>
      <div className="nav"><button className="icon" onClick={() => go('today')} aria-label="Back to Today"><Icon n="back" /></button></div>
      <h1>{r.name}</h1><p className="mute">{r.note}. Aim for 2 or 3 sets of each.</p>
      <div className="maps" style={{ margin: '18px 0' }}><Body level={level} view="front" label={`Front muscles worked by ${r.name}`} /><Body level={level} view="back" label={`Back muscles worked by ${r.name}`} /></div>
      <ul className="list">{r.ex.map((id) => { const ex = byId[id], n = logs[id]?.[today]?.s.length, last = final(sessions(logs[id])); return <Row key={id} ex={ex} done={n > 0} onClick={() => open(id)} sub={n ? `${count(n)} today` : last ? `Last: ${setText(last.top)}` : `${ex.reps[0]} to ${ex.reps[1]} reps`} /> })}</ul>
    </main>
  )
}

/* ---- Library ---- */
function Library({ logs, today, view, setView }) {
  const { q, g } = view
  const words = q.toLowerCase().split(/\s+/).filter(Boolean)
  const hit = (e) => { const t = [e.name, e.id, e.kind, e.group, ...e.primary.map((m) => MUSCLES[m].name + ' ' + MUSCLES[m].latin)].join(' ').toLowerCase(); return words.every((w) => t.includes(w)) }
  const found = EXERCISES.filter((e) => (g === 'All' || e.group === g) && hit(e))
  return (
    <main>
      <h1>Exercises</h1>
      <input id="search" className="search" type="search" placeholder="Search by name or muscle" aria-label="Search exercises" value={q} onChange={(e) => setView({ g, q: e.target.value })} />
      <div className="chips">{['All', ...GROUPS].map((n) => <button key={n} aria-pressed={g === n} onClick={() => setView({ q, g: n })}>{n}</button>)}</div>
      {GROUPS.filter((n) => found.some((e) => e.group === n)).map((n) => (
        <section key={n}><h2>{n}</h2><ul className="list">{found.filter((e) => e.group === n).map((ex) => { const last = final(sessions(logs[ex.id])); return <Row key={ex.id} ex={ex} sub={last ? `${sessionText(ex, last)}, ${ago(last.date, today)}` : ex.kind} /> })}</ul></section>
      ))}
      {!found.length && <div className="empty" style={{ marginTop: 24 }}><h3>No matches</h3><p>Try a muscle, like “glutes” or “back”.</p></div>}
    </main>
  )
}

/* ---- Exercise ---- */
function Stepper({ id, label, value, set, step, max }) {
  const [text, setText] = useState(null) // what is being typed, if anything
  const clamp = (n) => Math.min(max, Math.max(0, n))
  const bump = (d) => (setText(null), set(clamp(Math.round((value + d) * 100) / 100)))
  return (
    <div className="step">
      <label htmlFor={id}>{label}</label>
      <input id={id} inputMode={id === 'reps' ? 'numeric' : 'decimal'} autoComplete="off" value={text ?? value} onFocus={(e) => e.target.select()} onBlur={() => setText(null)}
        onChange={(e) => {
          const t = e.target.value.replace(',', '.').replace(id === 'reps' ? /\D/g : /[^\d.]/g, '')
          setText(t)
          const n = parseFloat(t)
          set(Number.isFinite(n) ? clamp(n) : 0)
        }} />
      <div><button onClick={() => bump(-step)} aria-label={`Less ${label.toLowerCase()}`}><Icon n="minus" /></button><button onClick={() => bump(step)} aria-label={`More ${label.toLowerCase()}`}><Icon n="plus" /></button></div>
    </div>
  )
}

/** Speed and pace worked out from time and distance. */
function paceText(min, mi) {
  if (!min || !mi) return 'Add the distance to see your speed.'
  const sec = Math.round((min / mi) * 60)
  return `${((mi / min) * 60).toFixed(1)} mph, ${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')} per mile`
}

function Log({ ex, days, today, startRest, next, openNext }) {
  const sets = days?.[today]?.s || []
  const [w0, r0] = final(sets) || final(sessions(days))?.top || (ex.cardio && [ex.reps[0], Math.round((ex.reps[0] * ex.mph) / 6) / 10]) || [ex.kind === 'Dumbbells' ? 15 : ex.kind === 'Kettlebell' ? 20 : 30, ex.reps[0] + 2]
  // Follows the last set, even if history syncs in late, until a number is changed by hand.
  const [w1, setW] = useState(null)
  const [r1, setR] = useState(null)
  const w = w1 ?? w0, r = r1 ?? r0
  const label = ex.cardio ? ex.noun[0].toUpperCase() + ex.noun.slice(1) : 'Set'
  // Advice is based on earlier sessions, so it stays put while today's sets go in.
  const advice = useMemo(() => { const { [today]: _, ...past } = days || {}; return advise(ex, past, today) }, [ex, days, today])
  const add = () => {
    document.activeElement?.blur()
    setSets(ex.id, today, [...sets, [w, r]])
    if (!ex.cardio) startRest()
  }
  return (
    <>
      <div className={'tip' + (['plateau', 'up'].includes(advice.kind) ? ' loud' : '')}>
        <h3>{advice.title}</h3><p>{advice.body}</p>
        {advice.options?.length > 0 && <div className="opts">{advice.options.map((o) => <button key={o.label} className="num" onClick={() => (setW(o.w), setR(o.r))}>{o.label}</button>)}</div>}
      </div>
      {ex.cardio
        ? <><div className="entry"><Stepper id="minutes" label="Minutes" value={w} set={setW} step={1} max={600} /><Stepper id="miles" label="Distance (mi)" value={r} set={setR} step={0.1} max={100} /></div><p className="small mute num pace">{paceText(w, r)}</p></>
        : <div className="entry"><Stepper id="weight" label={ex.bar ? 'Plates (lb)' : 'Weight (lb)'} value={w} set={setW} step={5} max={1500} /><Stepper id="reps" label="Reps" value={r} set={setR} step={1} max={100} /></div>}
      {ex.bar > 0 && <p className="small mute num pace">{w} lb plates + {ex.bar} lb bar = {Math.round((w + ex.bar) * 100) / 100} lb total</p>}
      <button className="big" disabled={ex.cardio ? !w : !r} onClick={add}>{ex.cardio ? `Log ${ex.noun}` : `Log set ${sets.length + 1}`}</button>
      {sets.length > 0 && <ol className="list plain sets">{sets.map((s, i) => <li key={i}><div className="set"><span>{label} {i + 1}</span><strong className="num">{ex.cardio ? cardioText(s) : setText(s)}</strong><button aria-label={`Delete ${label.toLowerCase()} ${i + 1}`} onClick={() => setSets(ex.id, today, sets.filter((_, j) => j !== i))}><Icon n="x" /></button></div></li>)}</ol>}
      {next && sets.length > 0 && <button className="next row" onClick={openNext}><Thumb ex={next} /><div><p>Next</p><h3>{next.name}</h3></div><Icon n="chev" className="chev" /></button>}
    </>
  )
}

function Learn({ ex }) {
  const level = useMemo(() => levelOf(ex), [ex])
  const names = (l) => l.map((m) => MUSCLES[m].name).join(', ')
  return (
    <>
      <div className="maps"><div><Body level={level} view="front" label={`Front. Main: ${names(ex.primary)}`} />Front</div><div><Body level={level} view="back" label={`Back. Helping: ${names(ex.secondary) || 'none'}`} />Back</div></div>
      <div className="key"><span><i />Main muscles</span>{ex.secondary.length > 0 && <span><i className="assist" />Helping</span>}</div>
      <h2>Muscles worked</h2>
      <ul className="list plain">{ex.primary.map((m) => <li key={m}><div className="muscle"><h3>{MUSCLES[m].name}</h3><p>{MUSCLES[m].latin}. {MUSCLES[m].does}</p></div></li>)}
        {ex.secondary.length > 0 && <li><div className="muscle"><h3>Also helping</h3><p>{names(ex.secondary)}</p></div></li>}</ul>
      <h2>Set up</h2><p>{ex.setup}</p>
      <h2>How to do it</h2><ol className="steps">{ex.steps.map((s, i) => <li key={s}><i>{i + 1}</i><span>{s}</span></li>)}</ol>
      <h2>Avoid</h2><ul className="steps">{ex.avoid.map((s) => <li key={s}><i><Icon n="x" /></i><span>{s}</span></li>)}</ul>
      <div className="tip" style={{ marginTop: 28 }}><h3>Good to know</h3><p>{ex.tip}</p></div>
    </>
  )
}

function Chart({ all, cardio }) {
  const pts = all.slice(-12)
  const val = (s) => (cardio ? totals(s.sets)[0] : s.top[0])
  const unit = cardio ? 'min' : 'lb'
  const ys = pts.map(val)
  const lo = Math.min(...ys), hi = Math.max(...ys), W = 300, H = 110
  const at = pts.map((s, i) => [pts.length > 1 ? 5 + (i / (pts.length - 1)) * (W - 10) : W / 2, hi === lo ? H / 2 : H - 24 - ((val(s) - lo) / (hi - lo)) * (H - 50)])
  const day = (s) => new Date(s.date + 'T12:00').toLocaleDateString(undefined, { month: 'short', day: 'numeric' })
  const [ex, ey] = final(at)
  return (
    <div className="chart">
      <h3>{cardio ? 'Minutes by session' : 'Best set by session'}</h3>
      <svg viewBox={`0 0 ${W} ${H + 24}`} role="img" aria-label={`${cardio ? 'Time' : 'Weight'} went from ${ys[0]} to ${final(ys)} ${cardio ? 'minutes' : 'pounds'} over ${pts.length} sessions`}>
        <polyline points={at.map((p) => p.join()).join(' ')} fill="none" stroke="var(--ink)" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
        <circle cx={ex} cy={ey} r="5" fill="var(--ink)" />
        <text x={ex + (pts.length > 1 ? 5 : 0)} y={ey - 12} textAnchor={pts.length > 1 ? 'end' : 'middle'} style={{ fill: 'var(--ink)', fontWeight: 600 }}>{final(ys)} {unit}</text>
        {pts.length > 1 && <><text x="0" y={at[0][1] + (ys[0] > ys[1] ? -12 : 20)}>{ys[0]} {unit}</text><text x="0" y={H + 20}>{day(pts[0])}</text></>}
        <text x={pts.length > 1 ? W : W / 2} y={H + 20} textAnchor={pts.length > 1 ? 'end' : 'middle'}>{day(final(pts))}</text>
      </svg>
    </div>
  )
}

function History({ ex, days, today }) {
  const all = sessions(days)
  if (!all.length) return <div className="empty"><h3>{ex.cardio ? 'Nothing logged yet' : 'No sets yet'}</h3><p>Log your first {ex.cardio ? ex.noun : 'set'} and your progress shows up here.</p></div>
  const best = all.reduce((b, s) => (s.top[0] > b[0] || (s.top[0] === b[0] && s.top[1] > b[1]) ? s.top : b), [0, 0])
  const sums = all.map((s) => totals(s.sets))
  return (
    <>
      <Chart all={all} cardio={ex.cardio} />
      <div className="stats num" style={{ gridTemplateColumns: '1fr 1fr', margin: '10px 0 0' }}>{ex.cardio ? <div><b>{Math.max(...sums.map((s) => s[0]))} min</b><span>Longest</span></div> : <div><b>{best[0]} × {best[1]}</b><span>Personal best</span></div>}<div><b>{all.length}</b><span>Session{all.length === 1 ? '' : 's'}</span></div></div>
      <h2>Sessions</h2>
      <ul className="list plain">{[...all].reverse().slice(0, 60).map((s) => <li key={s.date}><div className="muscle"><h3>{when(s.date, today)}</h3><p className="num">{ex.cardio ? s.sets.map(cardioText).join(' + ') : s.sets.map(setText).join(', ')}</p></div></li>)}</ul>
    </>
  )
}

function Exercise({ ex, logs, today, startRest, flow, open }) {
  const [tab, setTab] = useState('Log')
  const order = flow?.ex || []
  const at = order.indexOf(ex.id)
  const nextId = at < 0 ? null : [...order.slice(at + 1), ...order.slice(0, at)].find((id) => !logs[id]?.[today]?.s.length)
  return (
    <main>
      <div className="nav"><button className="icon" onClick={() => go(at >= 0 ? 'workout-' + flow.id : 'exercises')} aria-label="Back"><Icon n="back" /></button></div>
      <h1>{ex.name}</h1><p className="mute">{ex.primary.map((m) => MUSCLES[m].name).join(', ')}</p>
      <Demo id={ex.id} name={ex.name} />
      <div className="seg" role="tablist">{['Log', 'Learn', 'History'].map((t) => <button key={t} role="tab" aria-selected={tab === t} onClick={() => setTab(t)}>{t}</button>)}</div>
      {tab === 'Log' && <Log key={today} ex={ex} days={logs[ex.id]} today={today} startRest={startRest} next={byId[nextId]} openNext={() => open(nextId)} />}
      {tab === 'Learn' && <Learn ex={ex} />}
      {tab === 'History' && <History ex={ex} days={logs[ex.id]} today={today} />}
    </main>
  )
}

/* ---- Progress ---- */
function Progress({ logs, today }) {
  const vol = useMemo(() => volume(logs, EXERCISES, today), [logs, today])
  const top = Math.max(1, ...Object.values(vol))
  const level = Object.fromEntries(Object.entries(vol).map(([m, v]) => [m, v / top]))
  const all = EXERCISES.map((ex) => ({ ex, s: sessions(logs[ex.id]) })).filter((e) => e.s.length)
  const thisWeek = (list) => list.flatMap((e) => e.s).filter((s) => { const n = daysBetween(s.date, today); return n >= 0 && n < 7 })
  const byLatest = (list) => [...list].sort((a, b) => final(b.s).date.localeCompare(final(a.s).date))
  const lifts = byLatest(all.filter((e) => !e.ex.cardio)), cardio = byLatest(all.filter((e) => e.ex.cardio))
  const recent = thisWeek(lifts), moved = thisWeek(cardio)
  const [min, mi] = totals(moved.flatMap((s) => s.sets))
  const calm = sessions(logs.unwind).filter((s) => { const n = daysBetween(s.date, today); return n >= 0 && n < 7 }).flatMap((s) => s.sets).reduce((t, s) => t + s[0], 0)
  const lifted = lifts.reduce((sum, e) => sum + thisWeek([e]).flatMap((s) => s.sets).reduce((t, [w, r]) => t + (w + e.ex.bar) * r, 0), 0)
  const rested = Object.keys(MUSCLES).filter((m) => !vol[m] && EXERCISES.some((e) => e.primary.includes(m)))
  if (!all.length) return <main><h1>Progress</h1><div className="empty" style={{ marginTop: 24 }}><h3>Nothing to show yet</h3><p>Log a workout and this fills in with the muscles you trained and how your lifts are moving.</p></div></main>
  return (
    <main>
      <h1>Progress</h1><p className="mute">Last 7 days</p>
      <div className="stats num"><div><b>{new Set([...recent, ...moved].map((s) => s.date)).size}</b><span>Workouts</span></div><div><b>{recent.reduce((t, s) => t + s.sets.length, 0)}</b><span>Sets</span></div><div><b>{lifted >= 10000 ? Math.round(lifted / 1000) + 'k' : lifted.toLocaleString()}</b><span>Pounds lifted</span></div></div>
      {calm > 0 && <p className="mute small" style={{ margin: '-6px 4px 16px' }}>Plus {calm} quiet minute{calm === 1 ? '' : 's'} in Unwind.</p>}
      <div className="maps"><div><Body level={level} view="front" label="Front muscles trained this week" />Front</div><div><Body level={level} view="back" label="Back muscles trained this week" />Back</div></div>
      <p className="small mute" style={{ margin: '12px 4px 0' }}>Stronger shade means more sets.</p>
      {recent.length > 0 && rested.length > 0 && <div className="tip" style={{ marginTop: 20 }}><h3>Not trained this week</h3><p>{rested.map((m) => MUSCLES[m].name).join(', ')}</p></div>}
      {recent.length > 0 && <><h2>Sets by muscle</h2><ul className="bars">{Object.entries(vol).sort((a, b) => b[1] - a[1]).map(([m, v]) => <li key={m}><div><span>{MUSCLES[m].name}</span><span className="num mute">{v}</span></div><i style={{ '--w': (v / top) * 100 + '%' }} /></li>)}</ul><p className="small mute" style={{ marginTop: 8 }}>A set counts as half for muscles that only help.</p></>}
      {cardio.length > 0 && <><h2>Cardio</h2>
        <div className="stats num" style={{ margin: '0 0 10px' }}><div><b>{moved.length}</b><span>Session{moved.length === 1 ? '' : 's'}</span></div><div><b>{min}</b><span>Minutes</span></div><div><b>{mi}</b><span>Miles</span></div></div>
        <ul className="list">{cardio.map(({ ex, s }) => <Row key={ex.id} ex={ex} sub={`${sessionText(ex, final(s))}, ${ago(final(s).date, today)}`} />)}</ul></>}
      {lifts.length > 0 && <><h2>Your lifts</h2>
      <ul className="list">{lifts.map(({ ex, s }) => { const d = final(s).top[0] - s[0].top[0]; return <Row key={ex.id} ex={ex} sub={`${setText(final(s).top)}${d > 0 ? `, up ${d} lb since you started` : ''}`} /> })}</ul></>}
    </main>
  )
}

/* ---- Rest timer ---- */
function Rest({ end, set }) {
  const [now, setNow] = useState(Date.now)
  const left = Math.ceil((end - now) / 1000)
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 250); return () => clearInterval(t) }, [])
  useEffect(() => { if (left < -8) set(null) }, [left, set])
  return (
    <div className="rest num" role="timer">
      <span>{left > 0 ? `Rest ${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}` : 'Next set'}</span>
      {left > 0 && <button onClick={() => set(end + 30000)}>+30 s</button>}
      <button onClick={() => set(null)}>{left > 0 ? 'Skip' : 'Done'}</button>
    </div>
  )
}

/* ---- Backup sheet ---- */
function Data({ status, name, close }) {
  const [who, setWho] = useState(name)
  const saveName = () => { if (who.trim() !== name) setName(who) }
  const [msg, setMsg] = useState('')
  const [text, setText] = useState('')
  const box = useRef()
  useEffect(() => {
    const was = document.activeElement
    box.current.focus()
    const k = (e) => e.key === 'Escape' && close()
    addEventListener('keydown', k)
    return () => (removeEventListener('keydown', k), was?.focus?.())
  }, [close])
  const copy = async () => {
    try { await navigator.clipboard.writeText(exportLogs()); setMsg('Backup copied. Paste it into Notes to keep it safe.') }
    catch { setText(exportLogs()); setMsg('Copying is blocked here. Select the text below and copy it.') }
  }
  const restore = () => {
    try { const n = importLogs(text); setText(''); setMsg(n ? `Restored ${n} exercise${n === 1 ? '' : 's'}.` : 'You already have everything in that backup.') }
    catch { setMsg('That does not look like a Reps backup. Copy the whole text and try again.') }
  }
  return (
    <div className="scrim" onClick={(e) => e.target === e.currentTarget && close()}>
      <div className="sheet" role="dialog" aria-modal="true" aria-label="You" tabIndex={-1} ref={box}>
        <div className="top" style={{ alignItems: 'center' }}><h2>You</h2><button className="icon" onClick={close} aria-label="Close"><Icon n="x" /></button></div>
        <form className="name" onSubmit={(e) => { e.preventDefault(); saveName(); close() }}>
          <label htmlFor="name">First name</label>
          <input id="name" className="search" value={who} maxLength={30} autoComplete="given-name" enterKeyHint="done" placeholder="Used in your greeting" onChange={(e) => setWho(e.target.value)} />
          <button className="big" disabled={who.trim() === name}>Save name</button>
        </form>
        <h2 style={{ marginTop: 28 }}>Your data</h2>
        <p className="mute">{status === 'synced' ? 'Your log is saved to your Claude account and on this device.' : status === 'memory' ? 'Your log is not being saved in this browser.' : 'Your log is saved on this device only. Copy a backup now and then.'}</p>
        <button className="big soft" onClick={copy}>Copy backup</button>
        <textarea id="restore" value={text} onChange={(e) => setText(e.target.value)} placeholder="Paste a backup here to restore it" aria-label="Backup text" />
        <button className="big soft" disabled={!text.trim()} onClick={restore}>Restore</button>
        <p className="small" role="status" style={{ marginTop: 12 }}>{msg}</p>
      </div>
    </div>
  )
}

/* ---- App ---- */
const TABS = [
  ['today', 'Today', 'M5 6.5h14a1.5 1.5 0 011.5 1.5v10.5a1.5 1.5 0 01-1.5 1.5H5a1.5 1.5 0 01-1.5-1.5V8A1.5 1.5 0 015 6.5zM3.5 11h17M8 4v3M16 4v3'],
  ['exercises', 'Exercises', 'M7 7v10M17 7v10M4 9.5v5M20 9.5v5M7 12h10'],
  ['unwind', 'Unwind', 'M12 19c-4.5 0-8-2.5-9-7 2.5 0 4.5.7 6 2-.5-3.5.7-6.5 3-9 2.3 2.5 3.5 5.5 3 9 1.5-1.3 3.5-2 6-2-1 4.5-4.5 7-9 7z'],
  ['progress', 'Progress', 'M4 17l5-6 4 3.5L20 7M15.5 7H20v4.5'],
]
const readHash = () => location.hash.slice(1) || 'today'

export default function App() {
  const { logs, status, name } = useStore()
  const today = useToday()
  const [route, setRoute] = useState(readHash)
  const [flowId, setFlow] = useState(null)
  const [library, setLibrary] = useState({ q: '', g: 'All' })
  const [rest, setRest] = useState(null)
  const [data, setData] = useState(false)
  const [plan, setPlan] = useState(null)
  const scroll = useRef({})
  useEffect(() => {
    // Remember where each list was scrolled to, so Back returns to the same spot.
    const keep = () => { scroll.current[readHash()] = scrollY }
    const f = () => (setRoute(readHash()), setPlan(null), setData(false)) // swiping back also closes a session
    addEventListener('scroll', keep, { passive: true })
    addEventListener('hashchange', f)
    return () => (removeEventListener('hashchange', f), removeEventListener('scroll', keep))
  }, [])
  const ex = byId[route]
  useEffect(() => { scrollTo(0, ex || route.startsWith('pose-') ? 0 : scroll.current[route] || 0) }, [route, ex])

  const routine = ROUTINES.find((r) => 'workout-' + r.id === route)
  const flow = ROUTINES.find((r) => r.id === flowId)
  const openInFlow = (id) => { if (routine) setFlow(routine.id); go(id) }
  useEffect(() => { if (!ex && !routine) setFlow(null) }, [ex, routine])
  const close = useRef(() => setData(false)).current
  const pose = route.startsWith('pose-') && poseById[route.slice(5)]
  const start = (x) => { setRest(null); setPlan(x) }
  const p = { logs, today, status, name }
  const tab = ex ? 'exercises' : pose ? 'unwind' : ['exercises', 'unwind', 'progress'].includes(route) ? route : 'today'
  return (
    <div className={rest ? 'resting' : undefined}>
      {ex ? <Exercise key={ex.id} {...p} ex={ex} flow={flow} open={openInFlow} startRest={() => setRest(Date.now() + 90000)} />
        : routine ? <Routine key={route} {...p} r={routine} open={openInFlow} />
        : route === 'exercises' ? <Library key="l" {...p} view={library} setView={setLibrary} />
        : pose ? <PosePage key={route} pose={pose} start={start} />
        : route === 'unwind' ? <Unwind key="u" {...p} start={start} />
        : route === 'progress' ? <Progress key="p" {...p} />
        : <Today key="t" {...p} openRoutine={(id) => go('workout-' + id)} openData={() => setData(true)} />}
      {rest && <Rest end={rest} set={setRest} />}
      <nav className="tabs" aria-label="Main">{TABS.map(([id, name, d]) => <a key={id} href={'#' + id} aria-current={(flow && ex ? 'today' : tab) === id ? 'page' : undefined}><svg viewBox="0 0 24 24" aria-hidden="true"><path d={d} /></svg>{name}</a>)}</nav>
      {plan && <Player plan={plan} logs={logs} today={today} close={() => setPlan(null)} />}
      {data && <Data status={status} name={name} close={close} />}
    </div>
  )
}
