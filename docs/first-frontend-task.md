# First frontend task · Daybreak

Use [Daybreak](https://github.com/reydi-dev/spectiller-demo) at [7498ec5](https://github.com/reydi-dev/spectiller-demo/commit/7498ec5e9912bd152e4a3872b50686f95aa4563f). Each run starts in a fresh checkout. The sample data is fixed.

## Browser task

**Title** · Convert all forecast temperatures when the unit changes

**Description** · In Daybreak, switching to °F converts the current temperature but the three forecast values only change their labels. Apply the same conversion and rounding to the forecast. Tehran should show 75°F, 64°F and 59°F. Keep city switching and the return to °C working.

## Required checks

Use Node 24 and Google Chrome. Run `npm ci` in the target checkout, then `npm run dev -- --port 3139 --webpack`. In another terminal run `npm run typecheck` and `npm run check:forecast`. Use the original test from the pinned revision.

The baseline passed TypeScript and failed the forecast check. Tehran showed 24°F, 18°F and 15°F instead of 75°F, 64°F and 59°F. The test also checks Montreal, negative temperatures and the return to Celsius.

## Final walkthrough

1. Register the target repository in SpecTiller and enter the task above. Record the task ID and pinned commit.
2. Select Start once. Capture the run ID, model, usage and changed files.
3. Confirm both checks passed. Open the linked draft PR and record its URL, branch, diff and check results. Verify the default branch was untouched.
