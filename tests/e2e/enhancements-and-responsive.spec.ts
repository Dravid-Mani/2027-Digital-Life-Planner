import { expect, test, type Page } from '@playwright/test';

const TEST_EMAIL = process.env.E2E_TEST_EMAIL;
const TEST_PASSWORD = process.env.E2E_TEST_PASSWORD;
const HAS_TEST_CREDENTIALS = Boolean(TEST_EMAIL && TEST_PASSWORD);

async function signIn(page: Page): Promise<void> {
  if (!TEST_EMAIL || !TEST_PASSWORD) {
    throw new Error('E2E_TEST_EMAIL and E2E_TEST_PASSWORD must be set');
  }
  await page.goto('/login');
  await page.getByLabel('Email address').fill(TEST_EMAIL);
  await page.getByLabel('Password', { exact: true }).fill(TEST_PASSWORD);
  await page.getByRole('button', { name: 'Sign In' }).click();
  await expect(page).toHaveURL(/\/$/);
}

test.describe('Auth Password Visibility & No Hover Blur', () => {
  test('login and register password visibility toggles work and cards have no backdrop blur', async ({
    page,
  }) => {
    await page.goto('/login');
    const loginPassword = page.locator('#password');
    await expect(loginPassword).toHaveAttribute('type', 'password');

    await page.getByRole('button', { name: 'Show password' }).click();
    await expect(loginPassword).toHaveAttribute('type', 'text');

    await page.getByRole('button', { name: 'Hide password' }).click();
    await expect(loginPassword).toHaveAttribute('type', 'password');

    const cardBackdrop = await page
      .locator('.luxe-card')
      .first()
      .evaluate((el) => getComputedStyle(el).backdropFilter);
    expect(cardBackdrop).toBe('none');

    await page.goto('/register');
    const regPassword = page.locator('#reg-password');
    const regConfirm = page.locator('#reg-confirm-password');
    await expect(regPassword).toHaveAttribute('type', 'password');
    await expect(regConfirm).toHaveAttribute('type', 'password');

    const showButtons = page.getByRole('button', { name: 'Show password' });
    await expect(showButtons).toHaveCount(2);
    await showButtons.first().click();
    await expect(regPassword).toHaveAttribute('type', 'text');
    await expect(regConfirm).toHaveAttribute('type', 'password');
  });
});

test.describe('Authenticated Enhancements & Responsive Checks', () => {
  test.skip(
    !HAS_TEST_CREDENTIALS,
    'Set E2E_TEST_EMAIL and E2E_TEST_PASSWORD to run authenticated E2E tests.',
  );

  test('tasks start date, goal-milestone-dashboard sync, quick add, settings theme, and responsive viewports', async ({
    page,
  }) => {
    await signIn(page);

    await test.step('new task automatically populates local start date', async () => {
      await page.goto('/tasks');
      await page.getByRole('button', { name: 'New Task' }).click();
      const startVal = await page.getByLabel('Start Date').inputValue();
      expect(startVal).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      await page.getByRole('button', { name: 'Cancel' }).click();
    });

    await test.step('goal creation syncs to dashboard and milestone completion updates progress', async () => {
      const uniqueGoal = `E2E Goal ${Date.now()}`;
      await page.goto('/goals');

      await page.getByRole('button', { name: 'New Goal' }).click();
      await page.getByPlaceholder('Read 24 Books in 2027').fill(uniqueGoal);
      await page.getByRole('button', { name: 'Create Goal' }).click();
      await expect(page.getByText(uniqueGoal)).toBeVisible();

      const goalCard = page.locator('.luxe-card', { hasText: uniqueGoal });
      await goalCard.getByPlaceholder('Add milestone…').fill('Milestone 1');
      await goalCard.getByRole('button', { name: 'Add', exact: true }).click();
      await expect(goalCard.getByText('Milestone 1')).toBeVisible();

      await goalCard.getByRole('button', { name: 'Milestone 1' }).click();
      await expect(goalCard.getByText('100%')).toBeVisible();

      await page.goto('/');
      await expect(page.getByText(uniqueGoal)).toBeVisible();

      await page.goto('/goals');
      await page.getByRole('button', { name: `Delete ${uniqueGoal}` }).click();
      await page.getByRole('button', { name: 'Delete', exact: true }).click();
    });

    await test.step('quick add exposes journal mood/gratitude and local event time', async () => {
      await page.getByRole('button', { name: 'Quick Add' }).first().click();
      await page.getByRole('tab', { name: 'Journal Entry' }).click();
      await expect(page.getByText('Mood')).toBeVisible();
      await expect(page.getByPlaceholder('What are you grateful for today?')).toBeVisible();

      await page.getByRole('tab', { name: 'Event' }).click();
      await expect(page.getByText('Start Time (Local)')).toBeVisible();
      await expect(page.getByText('End Time (Local)')).toBeVisible();
      await page.getByRole('button', { name: 'Cancel' }).click();
    });

    await test.step('settings theme toggle persists and header maintains high contrast in light and dark modes', async () => {
      await page.goto('/settings');

      // Verify Light Mode header contrast
      await page.getByRole('button', { name: 'light Mode' }).click();
      await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
      const lightHeader = await page.locator('header').evaluate((el) => {
        const headerBg = getComputedStyle(el).backgroundColor;
        const greetingColor = getComputedStyle(el.querySelector('p')!).color;
        const searchEl = el.querySelector('input[type="search"]')!;
        const searchBg = getComputedStyle(searchEl).backgroundColor;
        const searchColor = getComputedStyle(searchEl).color;
        return { headerBg, greetingColor, searchBg, searchColor };
      });
      expect(lightHeader.greetingColor).toBe('rgb(23, 32, 51)');
      expect(lightHeader.searchBg).toBe('rgb(255, 255, 255)');
      expect(lightHeader.searchColor).toBe('rgb(23, 32, 51)');

      // Switch to Dark Mode and verify persistence across reload & navigation
      await page.getByRole('button', { name: 'dark Mode' }).click();
      await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');

      await page.reload();
      await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');

      await page.goto('/tasks');
      const darkHeader = await page.locator('header').evaluate((el) => {
        const headerBg = getComputedStyle(el).backgroundColor;
        const greetingColor = getComputedStyle(el.querySelector('p')!).color;
        const dateColor = getComputedStyle(el.querySelectorAll('p')[1]!).color;
        const searchEl = el.querySelector('input[type="search"]')!;
        const searchBg = getComputedStyle(searchEl).backgroundColor;
        const searchColor = getComputedStyle(searchEl).color;
        const notifBtn = el.querySelector('button[aria-label="Notifications"]')!;
        const notifBg = getComputedStyle(notifBtn).backgroundColor;
        const notifColor = getComputedStyle(notifBtn).color;
        return {
          headerBg,
          greetingColor,
          dateColor,
          searchBg,
          searchColor,
          notifBg,
          notifColor,
        };
      });
      expect(darkHeader.headerBg).toContain('11, 17, 32');
      expect(darkHeader.greetingColor).toBe('rgb(241, 245, 249)');
      expect(darkHeader.dateColor).toBe('rgb(148, 163, 184)');
      expect(darkHeader.searchBg).toBe('rgb(19, 28, 49)');
      expect(darkHeader.searchColor).toBe('rgb(241, 245, 249)');
      expect(darkHeader.notifBg).toBe('rgb(19, 28, 49)');
      expect(darkHeader.notifColor).toBe('rgb(241, 245, 249)');

      // Restore light mode
      await page.goto('/settings');
      await page.getByRole('button', { name: 'light Mode' }).click();
      await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
    });

    await test.step('no horizontal overflow across desktop, tablet, and mobile viewports', async () => {
      const viewports = [
        { width: 1440, height: 900 },
        { width: 768, height: 1024 },
        { width: 390, height: 844 },
        { width: 360, height: 780 },
      ];

      for (const vp of viewports) {
        await page.setViewportSize(vp);
        for (const route of ['/', '/tasks', '/goals', '/planner/monthly', '/settings']) {
          await page.goto(route);
          const overflow = await page.evaluate(
            () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
          );
          expect(overflow, `Horizontal overflow at ${vp.width}px on ${route}`).toBe(false);
        }
      }
    });
  });
});
