// Stretches and yoga. `hold` is seconds, for each side when `sides` is true.
const p = (id, name, type, hold, sides, primary, steps, why, ease) => ({ id, name, type, hold, sides, primary, steps, why, ease })

export const POSES = [
  p('forward-fold', 'Standing Forward Fold', 'Stretch', 40, false, ['hamstrings', 'calves', 'lowerBack'], ['Stand with your feet hip width and knees soft.', 'Fold from your hips and let your head hang.', 'Hold opposite elbows or rest your hands on your shins.'], 'Loosens the whole back of your body after squats and deadlifts.', 'Bend your knees as much as you like.'),
  p('quad-stretch', 'Standing Quad Stretch', 'Stretch', 30, true, ['quads'], ['Stand near a wall for balance.', 'Bend one knee and hold your ankle behind you.', 'Keep your knees close and tuck your hips under.'], 'Eases tight thighs after leg press, squats and lunges.', 'Loop a towel around your ankle if you can’t reach it.'),
  p('calf-stretch', 'Wall Calf Stretch', 'Stretch', 30, true, ['calves'], ['Put both hands on a wall and step one foot back.', 'Press your back heel into the floor with that leg straight.', 'Lean forward until you feel your calf.'], 'Helps your ankles bend, which makes squats feel better.', 'Step closer to the wall for less stretch.'),
  p('chest-opener', 'Standing Chest Opener', 'Stretch', 30, false, ['chest', 'frontDelts'], ['Stand tall and clasp your hands behind you.', 'Draw your shoulders back and down.', 'Lift your hands a little and breathe into your chest.'], 'Undoes the rounding you get from pressing and from sitting.', 'Hold a towel between your hands.'),
  p('triceps-stretch', 'Overhead Triceps Stretch', 'Stretch', 30, true, ['triceps', 'lats'], ['Reach one arm up and bend your elbow.', 'Let your hand drop behind your head.', 'Gently press the elbow back with your other hand.'], 'Good after any pressing or pushdowns.', 'Skip the extra press and just hold the position.'),
  p('seated-fold', 'Seated Forward Fold', 'Stretch', 45, false, ['hamstrings', 'lowerBack'], ['Sit with your legs out in front of you.', 'Sit tall, then lean forward from your hips.', 'Rest your hands wherever they land.'], 'A slow, calming stretch for your hamstrings and back.', 'Sit on a folded towel and bend your knees.'),
  p('butterfly', 'Butterfly', 'Stretch', 45, false, ['adductors'], ['Sit with the soles of your feet together.', 'Let your knees fall open.', 'Hold your ankles and sit tall.'], 'Opens your inner thighs after sumo squats and adduction.', 'Move your feet further away from you.'),
  p('figure-four', 'Figure Four', 'Stretch', 40, true, ['glutes'], ['Lie on your back with your knees bent.', 'Cross one ankle over the other knee.', 'Hold behind your thigh and draw it toward you.'], 'Reaches deep into your glutes and outer hips.', 'Keep your foot on the floor instead of lifting it.'),
  p('knees-to-chest', 'Knees to Chest', 'Stretch', 40, false, ['lowerBack', 'glutes'], ['Lie on your back.', 'Hug both knees toward your chest.', 'Rock gently from side to side.'], 'Lets your lower back relax after rows and deadlifts.', 'Hug one knee at a time.'),

  p('childs-pose', 'Child’s Pose', 'Yoga', 60, false, ['lats', 'lowerBack'], ['Kneel and sit back toward your heels.', 'Walk your hands forward and lower your chest.', 'Rest your forehead down and breathe into your back.'], 'A resting pose that lengthens your back and settles your breath.', 'Put a pillow under your chest or hips.'),
  p('cat-cow', 'Cat Cow', 'Yoga', 45, false, ['lowerBack', 'abs'], ['Start on your hands and knees.', 'Breathe in, drop your belly and look up.', 'Breathe out, round your back and tuck your chin.'], 'Slow movement that wakes up your whole spine.', 'Make the movement as small as you need.'),
  p('down-dog', 'Downward Dog', 'Yoga', 40, false, ['hamstrings', 'calves', 'lats'], ['From your hands and knees, lift your hips up and back.', 'Press the floor away and let your head hang.', 'Bend one knee, then the other, to loosen your calves.'], 'Stretches your shoulders, hamstrings and calves together.', 'Keep both knees bent.'),
  p('low-lunge', 'Low Lunge', 'Yoga', 40, true, ['quads', 'glutes'], ['Step one foot forward and lower your back knee.', 'Sink your hips forward.', 'Lift your chest and reach up.'], 'Opens the front of your hips, which tighten up from sitting.', 'Put a folded towel under your knee and rest your hands on your thigh.'),
  p('cobra', 'Cobra', 'Yoga', 30, false, ['abs', 'chest'], ['Lie on your stomach with your hands under your shoulders.', 'Press the tops of your feet down.', 'Lift your chest, keeping your elbows soft.'], 'Opens your chest and stretches your stomach.', 'Stay lower and rest on your forearms.'),
  p('pigeon', 'Pigeon', 'Yoga', 45, true, ['glutes'], ['From your hands and knees, bring one shin forward.', 'Slide your other leg straight back.', 'Fold forward over your front leg.'], 'One of the best releases for tight hips after leg day.', 'If your knee complains, do Figure Four instead.'),
  p('bridge', 'Bridge', 'Yoga', 30, false, ['glutes', 'lowerBack'], ['Lie on your back, feet flat and close to your hips.', 'Press through your feet and lift your hips.', 'Breathe slowly, then roll down one bone at a time.'], 'Gently opens the front of your hips and chest.', 'Lift only as high as feels easy.'),
  p('legs-up', 'Legs Up the Wall', 'Yoga', 90, false, ['hamstrings', 'calves'], ['Sit sideways against a wall, then swing your legs up.', 'Rest your arms by your sides.', 'Close your eyes and let your legs get heavy.'], 'Takes the weight off tired legs. Lovely before bed.', 'Move your hips a little away from the wall.'),
  p('easy-seat', 'Easy Seat', 'Yoga', 45, false, ['lowerBack'], ['Sit cross-legged with your hands on your knees.', 'Grow tall through the top of your head.', 'Breathe in through your nose, and out for longer.'], 'A quiet minute to arrive and slow down.', 'Sit on a cushion so your knees drop below your hips.'),
  p('rest', 'Final Rest', 'Yoga', 90, false, ['lowerBack'], ['Lie on your back with your legs relaxed.', 'Let your arms fall open, palms up.', 'Let go of your breath. There is nothing to do.'], 'Gives your body time to take in everything you just did.', 'Put a pillow under your knees.'),
]
export const poseById = Object.fromEntries(POSES.map((x) => [x.id, x]))

export const READY = 5 // seconds to get into each position

export const FLOWS = [
  { id: 'cooldown', name: 'Cool Down', note: 'After any workout', poses: ['forward-fold', 'quad-stretch', 'calf-stretch', 'chest-opener', 'triceps-stretch', 'childs-pose'] },
  { id: 'legs', name: 'Leg Release', note: 'For the day you trained legs', poses: ['quad-stretch', 'low-lunge', 'pigeon', 'butterfly', 'seated-fold', 'legs-up'] },
  { id: 'upper', name: 'Upper Body Release', note: 'Chest, shoulders, back and arms', poses: ['chest-opener', 'triceps-stretch', 'cat-cow', 'childs-pose', 'cobra', 'easy-seat'] },
  { id: 'gentle', name: 'Gentle Yoga', note: 'A slow, full body flow', poses: ['easy-seat', 'cat-cow', 'down-dog', 'low-lunge', 'cobra', 'childs-pose', 'bridge', 'rest'] },
  { id: 'bedtime', name: 'Bedtime', note: 'Quiet poses to help you sleep', poses: ['easy-seat', 'butterfly', 'childs-pose', 'knees-to-chest', 'figure-four', 'legs-up', 'rest'] },
]

/** One step for each hold; two-sided poses get one for each side. */
export const stepsOf = (ids) =>
  ids.flatMap((id) => (poseById[id].sides ? [{ id, side: 'Left side' }, { id, side: 'Right side' }] : [{ id }]))
export const minutesOf = (ids) =>
  Math.max(1, Math.round(stepsOf(ids).reduce((t, s) => t + poseById[s.id].hold + READY, 0) / 60))

/** Suggest a session from what was trained today, or by time of day. */
export function suggestFlow(groups, hour) {
  const legs = groups.includes('Legs') || groups.includes('Cardio'), upper = groups.some((g) => ['Chest', 'Back', 'Shoulders', 'Arms'].includes(g))
  const id = legs && upper ? 'cooldown' : legs ? 'legs' : upper ? 'upper' : groups.length ? 'cooldown' : hour >= 20 || hour < 4 ? 'bedtime' : 'gentle'
  return FLOWS.find((f) => f.id === id)
}

/* Breathing: in for 4, hold for 4, out for 6. */
export const BREATH = [['Breathe in', 4], ['Hold', 4], ['Breathe out', 6]]
export function breathAt(sec) {
  let s = sec % 14
  for (const [label, n] of BREATH) {
    if (s < n) {
      const f = s / n, e = f * f * (3 - 2 * f)
      return { label, left: Math.ceil(n - s), size: label === 'Hold' ? 1 : label === 'Breathe in' ? e : 1 - e }
    }
    s -= n
  }
}
