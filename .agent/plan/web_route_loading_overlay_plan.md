# Web route loading overlay

Current behavior: auth shells and client mounting already show SpinnerOverlay, but the Web router has no default pending component.

1. Configure the Web router pending fallback with `<SpinnerOverlay visible delay={300} />`. Set router pending delay and minimum duration to zero so the overlay owns the 300ms delay and loading completion is not artificially delayed.
2. Verify Web types and focused lint, inspect installed router pending behavior and review the diff. Stage only these task-owned files.

## Follow-up: first-load blank screen

Evidence: signin/signup return null before hydration. SpinnerOverlay also returns null until useEffect, so existing loading fallbacks produce empty SSR HTML. Router pending does not cover JavaScript startup.

1. Reproduce signin with browser JavaScript disabled against the running Web service.
2. Make the existing shared SpinnerOverlay SSR-visible with CSS-owned delay and fade. Preserve props, 300ms delay, hidden state and immediate removal on completion; verify H5 types because it shares the primitive.
3. Replace Web signin/signup empty mount and Suspense fallbacks with the existing SpinnerOverlay. Keep controller execution and auth behavior unchanged. Keep an overlay during the protected-route redirect gap.
4. Verify focused component SSR/visibility tests, Web/H5/UI types, lint, and browser first-load behavior with JavaScript blocked/delayed plus normal hydration. Review and stage task-owned changes only.

Browser regression exposed hydration mismatch after adding router pending: root Suspense wraps the HTML document. Move RootDocument to the existing TanStack shellComponent mechanism so pending replaces body content only, then rerun the regression.

## Verified follow-up results

- Before fix: JS-disabled Chromium `/signin` returned HTTP 200, empty body text and zero spinner icons.
- After fix: JS-disabled Chromium at 1440x900 on `/signin`, `/signup`, `/signup/email`, `/upms/users` rendered one visible, fixed full-screen overlay with a 0.3s CSS delay.
- Browser regression on `http://127.0.0.1:8606`: scripts blocked, CSS animation checked before and after delay, scripts released, signin password field visible, overlay removed, no page errors. Protected-route redirect regression also passed (2/2).
- Shared overlay SSR/hidden/completion tests passed (3/3). UI, Web and H5 types passed; focused lint passed.
- Development domain DNS failed during this run; browser validation used the already-running local Web service. No authenticated data writes or deployment performed.
