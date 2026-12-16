import { expect, test, type Page } from '@playwright/test';

const TEST_EMAIL = process.env.E2E_TEST_EMAIL;
const TEST_PASSWORD = process.env.E2E_TEST_PASSWORD;
const HAS_TEST_CREDENTIALS = Boolean(TEST_EMAIL && TEST_PASSWORD);

const SIDEBAR_MODULES: Array<{
  label: string;
  path: string;
  heading: string | RegExp;
}> = [
  { label: 'Home', path: '/', heading: 'Plan it. Live it. Achieve it.' },
  { label: 'Calendar', path: '/calendar', heading: 'Calendar & Events' },
  { label: 'Yearly Planner', path: '/planner/yearly', heading: /Yearly Planner/ },
  { label: 'Monthly Planner', path: '/planner/monthly', heading: /Monthly Planner/ },
  { label: 'Weekly Planner', path: '/planner/weekly', heading: /Weekly Planner/ },
  { label: 'Daily Planner', path: '/planner/daily', heading: 'Daily Planner' },
  { label: 'To-Do List', path: '/tasks', heading: 'To-Do & Task Management' },
  { label: 'Goals', path: '/goals', heading: 'Goals & Milestones' },
  { label: 'Habits', path: '/habits', heading: 'Habit Tracker' },
  { label: 'Financial Planner', path: '/finance', heading: 'Financial Planner' },
  { label: 'Notes & Journal', path: '/notes', heading: 'Notes & Private Journal' },
  { label: 'Analytics', path: '/analytics', heading: 'Life Analytics' },
  { label: 'Settings', path: '/settings', heading: 'Settings & Security' },
];

async function signInWithEnvCredentials(page: Page): Promise<void> {
  if (!TEST_EMAIL || !TEST_PASSWORD) {
    throw new Error('E2E_TEST_EMAIL and E2E_TEST_PASSWORD must be set');
  }

  await page.goto('/login');
  await page.getByLabel('Email address').fill(TEST_EMAIL);
  await page.getByLabel('Password', { exact: true }).fill(TEST_PASSWORD);
  await page.getByRole('button', { name: 'Sign In' }).click();
  await expect(page).toHaveURL(/\/$/);
  await expect(
    page.getByRole('heading', { name: 'Plan it. Live it. Achieve it.' }),
  ).toBeVisible();
}

test.describe('Public & Authentication Flows', () => {
  test('application loads and redirects unauthenticated user to /login', async ({
    page,
  }) => {
    const pageErrors: Error[] = [];
    page.on('pageerror', (err) => pageErrors.push(err));

    await page.goto('/');
    await expect(page).toHaveURL(/\/login$/);
    await expect(
      page.getByRole('heading', { name: 'Welcome Back' }),
    ).toBeVisible();
    expect(pageErrors).toHaveLength(0);
  });

  test('login page displays expected form fields and controls', async ({
    page,
  }) => {
    await page.goto('/login');
    await expect(
      page.getByRole('heading', { name: 'Welcome Back' }),
    ).toBeVisible();
    await expect(page.getByLabel('Email address')).toBeVisible();
    await expect(page.getByLabel('Password', { exact: true })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Sign In' })).toBeVisible();
    await expect(
      page.getByRole('link', { name: 'Create an account' }),
    ).toBeVisible();
  });

  test('registration page displays expected form fields and validation', async ({
    page,
  }) => {
    await page.goto('/register');
    await expect(
      page.getByRole('heading', { name: 'Begin Your 2027' }),
    ).toBeVisible();
    await expect(page.getByLabel('Full Name')).toBeVisible();
    await expect(page.getByLabel('Email')).toBeVisible();
    await expect(
      page.getByLabel('Password (minimum 10 characters)'),
    ).toBeVisible();
    await expect(page.getByLabel('Currency')).toBeVisible();
    await expect(page.getByLabel('Timezone')).toBeVisible();
    await expect(
      page.getByRole('button', { name: 'Create Account' }),
    ).toBeVisible();

    // Verify client-side Zod validation without submitting to backend
    await page.getByLabel('Full Name').fill('A');
    await page.getByLabel('Email').fill('e2e.validation@example.com');
    await page.getByLabel('Password (minimum 10 characters)').fill('short');
    await page.getByRole('button', { name: 'Create Account' }).click();

    await expect(
      page.getByText('Full name must be at least 2 characters'),
    ).toBeVisible();
    await expect(
      page.getByText('Password must be at least 10 characters'),
    ).toBeVisible();
  });

  test('login with invalid credentials shows error alert and stays on /login', async ({
    page,
  }) => {
    await page.goto('/login');
    await page.getByLabel('Email address').fill('nonexistent.e2e@example.com');
    await page.getByLabel('Password', { exact: true }).fill('InvalidPass#2027!');
    await page.getByRole('button', { name: 'Sign In' }).click();

    await expect(page.getByRole('alert')).toBeVisible();
    await expect(page).toHaveURL(/\/login$/);
  });

  test('login with valid credentials loads authenticated dashboard', async ({
    page,
  }) => {
    test.skip(
      !HAS_TEST_CREDENTIALS,
      'Set E2E_TEST_EMAIL and E2E_TEST_PASSWORD to run authenticated E2E tests.',
    );

    await signInWithEnvCredentials(page);
    await expect(page.getByText("Today's Priorities")).toBeVisible();
    await expect(page.getByText('Upcoming Events')).toBeVisible();
    await expect(page.getByText('Financial Snapshot')).toBeVisible();
    await expect(page.getByText('Goals Progress')).toBeVisible();
  });

  test('sidebar navigation opens each of the 13 modules', async ({ page }) => {
    test.skip(
      !HAS_TEST_CREDENTIALS,
      'Set E2E_TEST_EMAIL and E2E_TEST_PASSWORD to run authenticated E2E tests.',
    );

    await page.setViewportSize({ width: 1280, height: 800 });
    await signInWithEnvCredentials(page);

    const sidebar = page.getByRole('complementary', {
      name: 'Primary navigation',
    });

    for (const mod of SIDEBAR_MODULES) {
      await sidebar.getByRole('link', { name: mod.label, exact: true }).click();
      await expect(page).toHaveURL(
        new RegExp(`${mod.path.replace(/\//g, '\\/')}$`),
      );
      await expect(
        page.getByRole('heading', { level: 1, name: mod.heading }),
      ).toBeVisible();
    }
  });
});
