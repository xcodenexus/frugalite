# Local browser testing

Start the app yourself with `npm run dev`, or let Playwright start it automatically.

- `npm run test:e2e` runs the Chromium tests headlessly.
- `npm run test:e2e:headed` opens Chromium so you can watch the tests.
- `npm run test:e2e:ui` opens Playwright's interactive test runner.
- `npx playwright test --debug` opens the step debugger.

The initial browser suite checks the sign-in and sign-up forms and verifies that a signed-out visitor is redirected away from transactions. It does not create an account or write financial data. Test reports and failure artifacts are ignored by Git.
