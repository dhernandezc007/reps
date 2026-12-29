import test from 'node:test'
import assert from 'node:assert/strict'
import { advise, byDay, cleanSets, sessions, setText, startSet, toCsv, totals, volume, daysBetween } from './coach.js'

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

const walk = { id: 'w', cardio: true, noun: 'walk', mph: 3, reps: [20, 45], step: 5, primary: ['calves'], secondary: [] }
test('cardio starts with an easy time and distance', () => {
  const a = advise(walk, {}, '2026-03-15')
  assert.deepEqual([a.kind, a.options[0].w, a.options[0].r], ['start', 20, 1])
})
test('cardio adds minutes at the same pace, using the whole session', () => {
  const a = advise(walk, log({ '2026-03-14': [[10, 0.5], [10, 0.5]] }), '2026-03-15')
  assert.deepEqual([a.options[0].w, a.options[0].r], [25, 1.3])
})
test('cardio without a distance still gets advice', () => {
  assert.equal(advise(walk, log({ '2026-03-14': [[20, 0]] }), '2026-03-15').options[0].label, '25 min')
})
test('cardio stops adding minutes at the top of its range', () => assert.equal(advise(walk, log({ '2026-03-14': [[45, 2]] }), '2026-03-15').options.length, 0))
test('cardio eases back in after a break', () => assert.equal(advise(walk, log({ '2026-01-01': [[30, 1.5]] }), '2026-03-15').options[0].w, 20))
test('cardio is not counted as sets', () => assert.deepEqual(volume({ w: log({ '2026-03-14': [[20, 1]] }) }, [walk], '2026-03-15'), {}))
const push = { id: 'p', body: true, harder: 'Go slower.', reps: [8, 20], step: 1, primary: ['chest'], secondary: [] }
test('bodyweight exercises never mention a weight', () => {
  for (const [days, today] of [[{}, '2026-03-15'], [{ '2026-03-14': [[0, 5]] }, '2026-03-15'], [{ '2026-03-14': [[0, 12]] }, '2026-03-15'], [{ '2026-03-14': [[0, 20], [0, 20]] }, '2026-03-15'], [{ '2026-01-01': [[0, 10]] }, '2026-03-15']])
    assert.doesNotMatch(JSON.stringify(advise(push, log(days), today)), /lb|weight/)
  assert.equal(setText(push, [0, 12]), '12 reps')
  assert.deepEqual(startSet(push, {}), [0, 8])
})
test('bodyweight adds a rep, then a harder version', () => {
  assert.deepEqual(advise(push, log({ '2026-03-14': [[0, 12], [0, 10]] }), '2026-03-15').options.map((o) => [o.w, o.r]), [[0, 13]])
  assert.equal(advise(push, log({ '2026-03-14': [[0, 20], [0, 21]] }), '2026-03-15').kind, 'up')
})
test('small muscles start lighter', () => assert.deepEqual(startSet({ ...ex, kind: 'Cable', start: 10 }, {}), [10, 10]))
test('the spreadsheet has one row per set, oldest first', () => {
  const list = [{ id: 'a', name: 'Press, "flat"', group: 'Chest', kind: 'Smith machine', bar: 25 }, { ...push, name: 'Push-Up', group: 'Chest', kind: 'Bodyweight' }, { ...walk, name: 'Walk', group: 'Cardio', kind: 'Treadmill' }]
  const logs = { a: log({ '2026-03-02': [[50, 8], [55, 6]] }), p: log({ '2026-03-01': [[0, 12]] }), w: log({ '2026-03-03': [[20, 0]] }), unwind: log({ '2026-03-01': [[5, 0]] }) }
  assert.deepEqual(toCsv(logs, list).trim().split('\r\n').slice(1), [
    '2026-03-01,Push-Up,Chest,Bodyweight,1,,,12,,',
    '2026-03-01,Unwind session,Unwind,,1,,,,5,',
    '2026-03-02,"Press, ""flat""",Chest,Smith machine,1,50,25,8,,',
    '2026-03-02,"Press, ""flat""",Chest,Smith machine,2,55,25,6,,',
    '2026-03-03,Walk,Cardio,Treadmill,1,,,,20,',
  ])
})
test('session totals add up cleanly', () => assert.deepEqual(totals([[10, 0.1], [10.5, 0.2]]), [20.5, 0.3]))
test('edited sets are read as numbers, and unfinished ones are refused', () => {
  assert.deepEqual(cleanSets({}, [['42.5', '8'], [50, 10]]), [[42.5, 8], [50, 10]])
  assert.deepEqual(cleanSets({}, [['0', '8']]), [[0, 8]])
  assert.equal(cleanSets({}, [['', '8']]), null)
  assert.equal(cleanSets({}, [['50', '0']]), null)
  assert.deepEqual(cleanSets({ cardio: true }, [['20', '']]), [[20, 0]])
  assert.equal(cleanSets({ cardio: true }, [['0', '1']]), null)
})
test('the log is grouped by day, newest first, without emptied days', () => {
  const a = { id: 'a' }, b = { id: 'b' }
  const logs = { a: { '2026-03-01': { s: [[50, 8]] }, '2026-03-04': { s: [] } }, b: { '2026-03-01': { s: [[20, 9]] }, '2026-03-02': { s: [[25, 9]] } } }
  assert.deepEqual(byDay(logs, [a, b]).map((d) => [d.date, d.done.map((e) => e.ex.id)]), [['2026-03-02', ['b']], ['2026-03-01', ['a', 'b']]])
})
