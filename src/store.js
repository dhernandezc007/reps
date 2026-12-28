// The training log. Saved on this device straight away, and synced through the
// host's database when there is one (the hosted version on claude.ai).
// Shape: { [exerciseId]: { [date]: { s: [[weight, reps]], u: updatedAt } } }
// Cardio uses the same pairs for [minutes, miles].
import { useSyncExternalStore } from 'react'

const KEY = 'reps.logs.v1'
const subs = new Set()
let status = 'device' // device | synced | memory
let logs = {}
try {
  logs = JSON.parse(localStorage.getItem(KEY)) || {}
} catch {
  status = 'memory'
}

// Name for the greeting: { name, u: updatedAt }
let profile = { name: '', u: 0 }
try {
  const p = JSON.parse(localStorage.getItem('reps.profile.v1'))
  if (typeof p?.name === 'string') profile = { name: p.name, u: p.u || 0 }
} catch { /* start without a name */ }

let snap = { logs, status, name: profile.name }
const emit = () => {
  snap = { logs, status, name: profile.name }
  subs.forEach((f) => f())
}
const saveLocal = () => {
  try {
    localStorage.setItem(KEY, JSON.stringify(logs))
    localStorage.setItem('reps.profile.v1', JSON.stringify(profile))
    if (status === 'memory') status = 'device'
  } catch {
    if (status !== 'synced') status = 'memory'
  }
}

export const useStore = () =>
  useSyncExternalStore((f) => (subs.add(f), () => subs.delete(f)), () => snap)

const okDay = (d, v) =>
  /^\d{4}-\d\d-\d\d$/.test(d) && Array.isArray(v?.s) && v.s.every((s) => Array.isArray(s) && s.length === 2 && s.every((n) => Number.isFinite(n) && n >= 0))

/** Newest edit of each day wins. Returns the merged days, and whether each side was missing something. */
export function merge(mine = {}, theirs = {}) {
  const days = { ...mine }
  let changed = false
  for (const [d, v] of Object.entries(theirs))
    if (okDay(d, v) && (!mine[d] || (v.u || 0) > (mine[d].u || 0))) {
      days[d] = { s: v.s.map((s) => [...s]), u: v.u || 0 }
      changed = true
    }
  const ahead = Object.keys(mine).some((d) => !theirs[d] || (mine[d].u || 0) > (theirs[d].u || 0))
  return { days, changed, ahead }
}

export function setSets(exId, date, sets) {
  logs = { ...logs, [exId]: { ...logs[exId], [date]: { s: sets, u: Date.now() } } }
  saveLocal()
  emit()
  push(exId)
}

const PROFILE = 'profile' // stored beside the exercises
export function setName(name) {
  profile = { name: name.trim().slice(0, 30), u: Date.now() }
  saveLocal()
  emit()
  push(PROFILE)
}

export function importLogs(text) {
  const data = JSON.parse(text)
  if (data?.app !== 'reps' || typeof data.logs !== 'object') throw new Error('Not a Reps backup')
  let n = 0
  for (const [id, days] of Object.entries(data.logs)) {
    const m = merge(logs[id], days)
    if (!m.changed) continue
    logs = { ...logs, [id]: m.days }
    n++
    push(id)
  }
  if (!profile.name && typeof data.name === 'string') setName(data.name)
  saveLocal()
  emit()
  return n
}
export const exportLogs = () => JSON.stringify({ app: 'reps', version: 1, name: profile.name, logs })

/* ---- Sync ---- */
let col = null
let ready = false // no writes until the first confirmed read
const busy = new Set()
const again = new Set()

async function push(id) {
  if (!col || !ready) return
  if (busy.has(id)) return void again.add(id) // one write at a time per document
  busy.add(id)
  try {
    do {
      again.delete(id)
      await col.doc(id).set(id === PROFILE ? { ...profile } : { days: logs[id] })
    } while (again.has(id))
    if (status !== 'synced') (status = 'synced'), emit()
  } catch {
    // Still safe on this device; the next confirmed snapshot sends it again.
    saveLocal()
    if (status === 'synced') status = 'device'
    emit()
  } finally {
    busy.delete(id)
  }
}

export async function connect() {
  if (!window.claude?.use) return
  try {
    const [db, user] = await Promise.all([window.claude.use('db'), window.claude.use('user')])
    const uid = await user?.id()
    if (!db || !uid) return
    col = db.collection(`data/users/${uid}`)
    col.onSnapshot(
      (qs) => {
        const them = qs.docs.find((d) => d.id === PROFILE)?.data()
        const remote = Object.fromEntries(qs.docs.filter((d) => d.id !== PROFILE).map((d) => [d.id, d.data()?.days || {}]))
        const send = []
        let touched = false
        if (typeof them?.name === 'string' && (them.u || 0) > profile.u) (profile = { name: them.name.slice(0, 30), u: them.u }), (touched = true)
        else if (profile.u > (them?.u || 0)) send.push(PROFILE)
        for (const id of new Set([...Object.keys(logs), ...Object.keys(remote)])) {
          const m = merge(logs[id], remote[id])
          if (m.changed) (logs = { ...logs, [id]: m.days }), (touched = true)
          if (m.ahead) send.push(id)
        }
        if (touched) saveLocal()
        if (!qs.metadata.fromCache) {
          ready = true
          status = 'synced'
          if (!qs.metadata.hasPendingWrites) send.forEach(push)
        }
        emit()
      },
      () => {
        col = null
        status = 'device'
        saveLocal()
        emit()
      },
    )
  } catch {
    /* stays on this device */
  }
}
