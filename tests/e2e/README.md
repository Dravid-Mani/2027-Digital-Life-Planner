# Playwright End-to-End Tests — Digital Life Planner 2027

## Prerequisites
- Local API server running on `http://localhost:3001` (`npm run dev --workspace=apps/api`)
- Local Web server running on `http://localhost:5173` (`npm run dev --workspace=apps/web`)
- Playwright reuses existing servers when already running (`reuseExistingServer: true` in `playwright.config.ts`).

## Environment Variables for Authenticated Tests
Never commit real credentials. Pass a dedicated test account via environment variables:

```powershell
$env:E2E_TEST_EMAIL="your-test-account@example.com"
$env:E2E_TEST_PASSWORD="YourTestPassword"
```

When `E2E_TEST_EMAIL` and `E2E_TEST_PASSWORD` are not set, public/validation tests run and authenticated tests are skipped cleanly.

## Commands
- Run all E2E tests:
  ```powershell
  npm run test:e2e
  ```
- Run a single spec file:
  ```powershell
  npx playwright test tests/e2e/auth-and-navigation.spec.ts
  ```
- Run in headed browser mode:
  ```powershell
  npx playwright test --headed
  ```
- Open the HTML test report:
  ```powershell
  npx playwright show-report
  ```
