# Reps

A personal gym tracker for iPhone, built around the machines and free weights found at Planet Fitness, with treadmill cardio, guided stretching and yoga.

    npm install
    npm run dev      # also prints a Network address your phone can open on the same Wi-Fi
    npm test         # checks the suggestion logic
    npm run build    # writes dist/

## Put it on your home screen
1. Run `npm run deploy`. It tests and builds the app, then updates the live site on GitHub Pages.
2. Open the site in Safari on your iPhone, tap Share, then Add to Home Screen. It opens full screen and works offline.

## Where things are
- `src/exercises.js`: exercises, muscles and workouts. Edit this to match your club.
- `src/poses.js`: stretches, yoga poses and guided sessions.
- `src/coach.js`: when to suggest another rep, more weight, or a lighter week.
- `src/Figure.jsx`: animated demonstrations.
- `src/store.js`: saving, sync, backup.

To get your log as a spreadsheet, tap the menu at the top of Today, then Download CSV.

`npm run build` also writes `Reps.html`, the whole app in one file. Double-click it to use the app on a computer.
The build supports Safari 14 (2020) and later, so avoid newer features such as `light-dark()` or `Array.at()`.

Body outlines come from react-native-body-highlighter (MIT, licence in `src/body.js`).
