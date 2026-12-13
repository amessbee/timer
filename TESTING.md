# Exam Timer release checks

On macOS, run `VerifyTimer.command` to test a temporary copy with dependencies from the lockfile. It downloads browser binaries when needed. It leaves the current checkout and live site untouched.

For a clean checkout with Node 22, run these commands.

```sh
npm ci
npx playwright install chromium firefox webkit
CI=true TZ=Asia/Karachi npm run verify
CI=true TZ=America/New_York npm test -- --watchAll=false --watchman=false --runInBand
```

For Linux CI, use `npx playwright install --with-deps chromium firefox webkit`. The GitHub workflow runs on pull requests and pushes to main. Configure the verify job as a required status check in GitHub to enforce it for merges. The npm deploy command runs verification before publishing. Direct pushes to gh-pages and old standalone publishing scripts bypass that npm check.

## What the tests cover

- `npm run test:ci` runs the regression suite and enforces per-file coverage thresholds for the timer hook, main component and wake lock.
- `src/TimerSafety.test.js` compares the app with a separate elapsed-time calculation over 10 deterministic seeds and 500 actions each. It checks balance, phase, duration, group offsets, progress and timer cleanup. To reproduce a failure, run `npm test -- --watchAll=false --watchman=false --runInBand -t "seed 17"` with the failing seed.
- `src/App.test.js` and `src/ExamFlows.test.js` exercise the React UI, saved sessions, blocked storage, keyboard controls, late confirmations and expiry. `src/WakeLock.test.js` simulates rejected, late and released locks.
- `npm run test:offline` runs the compiled worker in an in-memory cache with network access disabled after installation. Run `npm run build` first.
- `npm run test:browser` serves the build on loopback. Chromium, Firefox and WebKit check the layout, invalid input, paused reload, extensions and controls. Chromium also reloads offline. No production timer or live visitor data is needed.

## Before a large exam

Use the actual projector and power settings. Open one timer tab, confirm the visibility of all digits from the back of the room, then run a short practice countdown with a group. Check screen wakefulness, fullscreen exit, expiry and reloading without a connection. Verify a separate clock is available and leave automatic system time enabled. A running deadline uses the device clock. Manual clock changes during an exam can change the remaining time. A browser may revoke a wake lock, evict its cache or block storage.
