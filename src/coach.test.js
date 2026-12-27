import test from 'node:test'
import assert from 'node:assert/strict'
import { advise, sessions, volume, daysBetween } from './coach.js'

const ex = { id: 'x', reps: [8, 12], step: 5, primary: ['chest'], secondary: ['triceps'] }
const log = (o) => Object.fromEntries(Object.entries(o).map(([d, s]) => [d, { s }]))

test('no history asks for a starting weight', () => assert.equal(advise(ex, {}, '2026-03-15').kind, 'start'))

test('same weight and reps for two weeks suggests one more rep or heavier', () => {
  const a = advise(ex, log({ '2026-03-01': [[100, 10]], '2026-03-08': [[100, 10]], '2026-03-15': [[100, 10]] }), '2026-03-15')
  assert.equal(a.kind, 'plateau')
  assert.deepEqual(a.options.map((o) => [o.w, o.r]), [[100, 11], [105, 8]])
})
test('plateau at the top of the range suggests heavier only', () => {
  const a = advise(ex, log({ '2026-03-01': [[100, 12]], '2026-03-15': [[100, 12]] }), '2026-03-15')
  assert.deepEqual(a.options.map((o) => [o.w, o.r]), [[105, 8]])
})
test('under two weeks is not a plateau', () => {
  assert.equal(advise(ex, log({ '2026-03-02': [[100, 10]], '2026-03-15': [[100, 10]] }), '2026-03-15').kind, 'steady')
})
test('two back-to-back sessions then a gap is not a plateau', () => {
  assert.equal(advise(ex, log({ '2026-03-01': [[100, 10]], '2026-03-02': [[100, 10]] }), '2026-03-16').kind, 'steady')
})
test('progress resets the plateau clock', () => {
  const a = advise(ex, log({ '2026-03-01': [[100, 10]], '2026-03-08': [[100, 10]], '2026-03-15': [[100, 11]] }), '2026-03-15')
  assert.equal(a.kind, 'steady')
})
test('five stuck weeks suggests a lighter week', () => {
  const a = advise(ex, log({ '2026-02-01': [[100, 10]], '2026-02-20': [[100, 10]], '2026-03-08': [[100, 10]] }), '2026-03-10')
  assert.equal(a.options[0].w, 90)
})
test('all sets at the top of the range means more weight', () => {
  assert.equal(advise(ex, log({ '2026-03-14': [[100, 12], [100, 12]] }), '2026-03-15').kind, 'up')
})
test('a long break eases back in', () => assert.equal(advise(ex, log({ '2026-01-01': [[100, 10]] }), '2026-03-15').kind, 'ease'))
test('emptied days are ignored', () => assert.equal(sessions(log({ '2026-03-01': [] })).length, 0))
test('day maths survives daylight saving', () => assert.equal(daysBetween('2026-03-07', '2026-03-09'), 2))
test('volume counts assisting muscles at half', () => {
  assert.deepEqual(volume({ x: log({ '2026-03-14': [[1, 1], [1, 1]], '2026-03-01': [[1, 1]] }) }, [ex], '2026-03-15'), { chest: 2, triceps: 1 })
})
