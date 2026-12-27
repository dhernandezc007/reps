import { useEffect, useMemo, useRef, useState } from 'react'
import Demo, { Hold } from './Figure.jsx'
import { EXERCISES, MUSCLES } from './exercises.js'
import { breathAt, FLOWS, minutesOf, poseById, POSES, READY, stepsOf, suggestFlow } from './poses.js'
import { Body } from './Muscles.jsx'
import { setSets } from './store.js'
import { Icon, go } from './ui.jsx'

const clock = (s) => `${Math.floor(s / 60)}:${String(Math.max(0, s) % 60).padStart(2, '0')}`

function PoseThumb({ id }) {
  return <span className="thumb pose-thumb"><Hold id={id} sec={2.5} /></span>
}
function PoseRow({ id }) {
  const p = poseById[id]
  return <li><button className="row" onClick={() => go('pose-' + id)}><PoseThumb id={id} /><div><h3>{p.name}</h3><p>{p.hold} seconds{p.sides ? ' each side' : ''}</p></div><Icon n="chev" className="chev" /></button></li>
}

export function Unwind({ logs, today, start }) {
  const groups = [...new Set(EXERCISES.filter((e) => logs[e.id]?.[today]?.s.length).map((e) => e.group))]
  const pick = suggestFlow(groups, new Date().getHours())
  const done = (logs.unwind?.[today]?.s || []).reduce((t, s) => t + s[0], 0)
  return (
    <main>
      <h1>Unwind</h1><p className="mute">{done ? `${done} quiet minute${done === 1 ? '' : 's'} today. Nice.` : 'Stretch, breathe and slow down.'}</p>
      <button className="calm" onClick={() => start({ name: pick.name, ids: pick.poses })}>
        <Hold id={pick.id === 'legs' ? 'pigeon' : pick.id === 'upper' ? 'chest-opener' : pick.id === 'gentle' ? 'down-dog' : pick.id === 'bedtime' ? 'easy-seat' : 'childs-pose'} sec={2.5} />
        <p>{groups.length ? 'Suggested after today’s workout' : 'Suggested for now'}</p><h2>{pick.name}</h2>
        <span className="pill">Begin, {minutesOf(pick.poses)} min</span>
      </button>
      <h2>Sessions</h2>
      <ul className="list plain">
        <li><button className="row" onClick={() => start({ name: 'Slow Breathing', breathe: 180 })}><div><h3>Slow Breathing</h3><p>In for 4, hold for 4, out for 6</p></div><span className="mute small">3 min</span></button></li>
        {FLOWS.map((f) => <li key={f.id}><button className="row" onClick={() => start({ name: f.name, ids: f.poses })}><div><h3>{f.name}</h3><p>{f.note}</p></div><span className="mute small num">{minutesOf(f.poses)} min</span></button></li>)}
      </ul>
      {['Stretch', 'Yoga'].map((t) => <section key={t}><h2>{t === 'Yoga' ? 'Yoga poses' : 'Stretches'}</h2><ul className="list">{POSES.filter((p) => p.type === t).map((p) => <PoseRow key={p.id} id={p.id} />)}</ul></section>)}
      <p className="small mute" style={{ marginTop: 20 }}>Ease in until you feel a gentle stretch. Stop if anything hurts.</p>
    </main>
  )
}

export function PosePage({ pose, start }) {
  const level = useMemo(() => Object.fromEntries(pose.primary.map((m) => [m, 1])), [pose])
  return (
    <main>
      <div className="nav"><button className="icon" onClick={() => go('unwind')} aria-label="Back to Unwind"><Icon n="back" /></button></div>
      <h1>{pose.name}</h1><p className="mute">{pose.primary.map((m) => MUSCLES[m].name).join(', ')}</p>
      <Demo id={pose.id} name={pose.name} />
      <button className="big" onClick={() => start({ name: pose.name, ids: [pose.id] })}>Hold for {pose.hold} seconds{pose.sides ? ' each side' : ''}</button>
      <h2>How to do it</h2><ol className="steps">{pose.steps.map((s, i) => <li key={s}><i>{i + 1}</i><span>{s}</span></li>)}</ol>
      <h2>Where you feel it</h2>
      <div className="maps"><div><Body level={level} view="front" label={`Front. Stretches ${pose.primary.map((m) => MUSCLES[m].name).join(', ')}`} />Front</div><div><Body level={level} view="back" label="Back" />Back</div></div>
      <div className="tip" style={{ marginTop: 20 }}><h3>Why it helps</h3><p>{pose.why}</p></div>
      <div className="tip" style={{ marginTop: 10 }}><h3>Make it easier</h3><p>{pose.ease}</p></div>
    </main>
  )
}

/** A soft bell, made on the spot so nothing has to download. */
function useBell() {
  const ctx = useRef(null)
  useEffect(() => {
    try {
      ctx.current = new (window.AudioContext || window.webkitAudioContext)()
      ctx.current.resume?.()
    } catch { /* no sound here */ }
    return () => { ctx.current?.close?.() }
  }, [])
  return (hz) => {
    const c = ctx.current
    if (!c) return
    for (const [mult, vol] of [[1, 0.16], [2.01, 0.05]]) {
      const o = c.createOscillator(), g = c.createGain(), t = c.currentTime
      o.frequency.value = hz * mult
      g.gain.setValueAtTime(0.0001, t)
      g.gain.exponentialRampToValueAtTime(vol, t + 0.03)
      g.gain.exponentialRampToValueAtTime(0.0001, t + 2.4)
      o.connect(g); g.connect(c.destination); o.start(t); o.stop(t + 2.5)
    }
  }
}

/** Guided session. `plan` is { name, ids } for poses or { name, breathe: seconds }. */
export function Player({ plan, logs, today, close }) {
  const steps = useMemo(() => (plan.breathe ? [{ breathe: true }] : stepsOf(plan.ids)), [plan])
  const [i, setI] = useState(0)
  const [sec, setSec] = useState(0) // time into this step, including getting ready
  const [play, setPlay] = useState(true)
  const [sound, setSound] = useState(true)
  const [over, setOver] = useState(false)
  const spent = useRef(0)
  const box = useRef(null)
  const bell = useBell()
  const ring = (hz) => sound && bell(hz)

  const step = steps[i]
  const pose = step.id && poseById[step.id]
  const ready = pose ? READY : 0
  const total = ready + (pose ? pose.hold : plan.breathe)

  const move = (n) => { setSec(0); setI(n) }
  const finish = () => {
    setOver(true)
    // Only count it if some real time was spent.
    if (spent.current >= 20) setSets('unwind', today, [...(logs.unwind?.[today]?.s || []), [Math.max(1, Math.round(spent.current / 60)), pose ? i + 1 : 0]])
  }

  useEffect(() => {
    if (!play || over) return
    let raf, prev
    const tick = (now) => {
      // Capped, so the session waits for you if the phone locks.
      const d = prev ? Math.min(now - prev, 250) / 1000 : 0
      prev = now
      spent.current += d
      setSec((s) => s + d)
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [play, over])

  const holding = sec >= ready
  useEffect(() => { if (holding && pose && !over) ring(396) }, [holding, i])
  useEffect(() => {
    if (sec < total || over) return
    if (i + 1 < steps.length) move(i + 1)
    else { ring(528); finish() }
  }, [sec >= total])

  useEffect(() => {
    const was = document.activeElement
    box.current.focus()
    document.body.style.overflow = 'hidden'
    const k = (e) => e.key === 'Escape' && close()
    addEventListener('keydown', k)
    // Keep the screen on where the browser allows it.
    let lock, gone = false
    const wake = () => { if (document.visibilityState === 'visible') navigator.wakeLock?.request('screen').then((l) => (gone ? l.release() : (lock = l)), () => {}) }
    wake()
    document.addEventListener('visibilitychange', wake)
    return () => { gone = true; lock?.release?.(); document.removeEventListener('visibilitychange', wake); removeEventListener('keydown', k); document.body.style.overflow = ''; was?.focus?.() }
  }, [])

  const left = Math.max(0, Math.ceil(holding ? total - sec : ready - sec))
  const next = steps[i + 1]
  const breath = plan.breathe && breathAt(sec)
  const C = 2 * Math.PI * 46
  const mins = Math.max(1, Math.round(spent.current / 60))
  return (
    <div className="player" role="dialog" aria-modal="true" aria-label={plan.name} tabIndex={-1} ref={box}>
      <div className="p-top">
        <button className="icon" onClick={close} aria-label="End session"><Icon n="x" /></button>
        <span>{plan.name}</span>
        <button className="icon" onClick={() => setSound(!sound)} aria-label="Sound" aria-pressed={sound}><Icon n={sound ? 'sound' : 'mute'} /></button>
      </div>
      {over ? (
        <div className="p-end"><h1>Well done</h1><p>{spent.current >= 20 ? `${mins} minute${mins === 1 ? '' : 's'} just for you.` : 'Come back whenever you like.'}</p><button className="pill" onClick={close}>Done</button></div>
      ) : (
        <>
          {!plan.breathe && steps.length > 1 && <div className="p-bar" aria-hidden="true">{steps.map((_, n) => <i key={n}><b style={{ width: n < i ? '100%' : n > i ? 0 : Math.min(100, (sec / total) * 100) + '%' }} /></i>)}</div>}
          <div className="p-stage">
            {breath ? <div className="breath"><i style={{ transform: `scale(${0.42 + breath.size * 0.58})` }} /><strong className="num">{breath.left}</strong></div>
              : <Hold key={i} id={step.id} sec={sec} flip={step.side === 'Right side'} />}
          </div>
          <div className="p-text">
            <p aria-live="polite">{breath ? `${clock(left)} left` : holding ? step.side || 'Hold and breathe' : i && steps[i - 1].id === step.id ? 'Switch sides' : 'Get into position'}</p>
            <h1 aria-live="polite">{breath ? breath.label : pose.name}</h1>
            {pose && <p>{pose.steps[holding ? Math.min(2, 1 + Math.floor(((sec - ready) / pose.hold) * 2)) : 0]}</p>}
          </div>
          <div className="p-ctl">
            {plan.breathe ? <span /> : <button className="icon" disabled={!i} onClick={() => move(i - 1)} aria-label="Previous pose"><Icon n="prev" /></button>}
            <button className="p-play" onClick={() => setPlay(!play)} aria-label={play ? 'Pause' : 'Resume'}>
              <svg viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="46" /><circle cx="50" cy="50" r="46" className="on" strokeDasharray={C} strokeDashoffset={C * (1 - (holding ? Math.min(1, (sec - ready) / (total - ready)) : 0))} /></svg>
              {play && !breath ? <strong className="num">{left}</strong> : <Icon n={play ? 'pause' : 'play'} />}
            </button>
            {plan.breathe ? <span /> : <button className="icon" onClick={() => (next ? move(i + 1) : finish())} aria-label={next ? 'Next pose' : 'Finish'}><Icon n="next" /></button>}
          </div>
          <p className="p-next">{!plan.breathe && (next ? `Next: ${poseById[next.id].name}${next.side ? `, ${next.side.toLowerCase()}` : ''}` : 'Last one')}</p>
        </>
      )}
    </div>
  )
}
