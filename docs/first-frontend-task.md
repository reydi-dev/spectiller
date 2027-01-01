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
2. Select **Refresh and analyze**, then **Review task**. Resolve questions and approve the criteria. Generate and approve the implementation plan. Select **Start** once and capture the run ID, plan and specification versions, model, usage and changed files.
3. Confirm both checks passed. Open the linked draft PR and record its URL, branch, diff and check results. Verify the default branch was untouched.

## First verified draft

[Daybreak PR #1](https://github.com/reydi-dev/spectiller-demo/pull/1) came from run `8d897a6b-3864-4bb3-b0bc-35eeb5a1f4d1` on branch `spectiller/run-8d897a6b-3864-4bb3-b0bc-35eeb5a1f4d1`. The model used 3,040 tokens. The [patch](https://github.com/reydi-dev/spectiller-demo/pull/1/files) changes only `app/weather.tsx`. Dependencies, TypeScript and the forecast check passed with exit code 0. The default branch stayed at `7498ec5`. Retrying returned the same draft.
