import test from 'node:test'
import assert from 'node:assert/strict'
import { breathAt, FLOWS, minutesOf, poseById, POSES, stepsOf, suggestFlow } from './poses.js'
import { byId, EXERCISES, MUSCLES, ROUTINES } from './exercises.js'
import { nextRoutine } from './coach.js'

test('every workout and session points at something real', () => {
  for (const r of ROUTINES) for (const id of r.ex) assert.ok(byId[id], id)
  for (const f of FLOWS) for (const id of f.poses) assert.ok(poseById[id], id)
  for (const e of [...EXERCISES, ...POSES]) for (const m of [...e.primary, ...(e.secondary || [])]) assert.ok(MUSCLES[m], m)
  assert.equal(Object.keys(byId).length, EXERCISES.length)
})
test('two-sided poses are held on each side', () => assert.equal(stepsOf(['pigeon', 'cobra']).length, 3))
test('sessions stay short', () => FLOWS.forEach((f) => assert.ok(minutesOf(f.poses) >= 4 && minutesOf(f.poses) <= 9, f.id + minutesOf(f.poses))))
test('sessions follow what was trained', () => {
  assert.equal(suggestFlow(['Legs'], 18).id, 'legs')
  assert.equal(suggestFlow(['Cardio'], 18).id, 'legs')
  assert.equal(suggestFlow(['Arms'], 18).id, 'upper')
  assert.equal(suggestFlow(['Legs', 'Back'], 18).id, 'cooldown')
  assert.equal(suggestFlow([], 22).id, 'bedtime')
})
test('breath cycle', () => {
  assert.equal(breathAt(0).label, 'Breathe in'); assert.equal(breathAt(5).size, 1); assert.equal(breathAt(13.9).label, 'Breathe out'); assert.equal(breathAt(14).size, 0)
})
const day = (d) => ({ [d]: { s: [[10, 10]] } })
test('kettlebell legs count as leg day', () => {
  const logs = { 'smith-bench': day('2026-03-01'), 'lat-pulldown': day('2026-03-02'), 'goblet-squat': day('2026-03-03') }
  assert.equal(nextRoutine(logs, ROUTINES, '2026-03-04').id, 'push')
})
test('leg day offers the version used last', () => {
  const logs = { 'smith-bench': day('2026-03-02'), 'lat-pulldown': day('2026-03-03'), 'goblet-squat': day('2026-03-01') }
  assert.equal(nextRoutine(logs, ROUTINES, '2026-03-04').id, 'kettlebell')
})
test('a workout in progress comes first', () => {
  const t = '2026-03-04'
  assert.equal(nextRoutine({ 'barbell-curl': day(t), 'incline-curl': day(t) }, ROUTINES, t).id, 'arms')
})
test('new users start with full body', () => assert.equal(nextRoutine({}, ROUTINES, '2026-03-04').id, 'full'))
