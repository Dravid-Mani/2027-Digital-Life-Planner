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

test.describe('Dashboard Banner & Task Edit Flows', () => {
  test.skip(
    !HAS_TEST_CREDENTIALS,
    'Set E2E_TEST_EMAIL and E2E_TEST_PASSWORD to run authenticated E2E tests.',
  );

  test('dashboard Life Edition banner renders with high-contrast readable text', async ({
    page,
  }) => {
    await signIn(page);

    const heading = page.getByRole('heading', {
      level: 1,
      name: 'Plan it. Live it. Achieve it.',
    });
    const supporting = page.getByText(
      'Your single source of truth across priorities, calendar events, goals, habits, and finances.',
    );
    const editionBadge = page.getByText('Life Edition', { exact: true });

    await expect(heading).toBeVisible();
    await expect(supporting).toBeVisible();
    await expect(editionBadge).toBeVisible();

    // Verify computed colors match #172033 and #64748B (not white-on-white)
    const headingColor = await heading.evaluate(
      (el) => getComputedStyle(el).color,
    );
    const supportingColor = await supporting.evaluate(
      (el) => getComputedStyle(el).color,
    );
    expect(headingColor).toBe('rgb(23, 32, 51)');
    expect(supportingColor).toBe('rgb(100, 116, 139)');
  });

  test('edit task workflow prepopulates fields, updates record without duplicating, and cleans up', async ({
    page,
  }) => {
    const uniqueSuffix = Date.now();
    const initialTitle = `E2E Task ${uniqueSuffix}`;
    const updatedTitle = `E2E Task Updated ${uniqueSuffix}`;
    const initialNotes = 'Initial notes for E2E edit test';
    const updatedNotes = 'Updated notes verified via Playwright';

    await signIn(page);
    await page.goto('/tasks');
    await expect(
      page.getByRole('heading', { level: 1, name: 'To-Do & Task Management' }),
    ).toBeVisible();

    // Create an isolated test task
    await page.getByRole('button', { name: 'New Task' }).click();
    await page.getByLabel('Title').fill(initialTitle);
    await page.getByLabel('Priority', { exact: true }).selectOption('HIGH');
    await page.getByLabel('Due Date').fill('2027-03-15');
    await page.getByLabel('Description / Notes').fill(initialNotes);
    await page.getByRole('button', { name: 'Create Task' }).click();

    await expect(page.getByText(initialTitle)).toBeVisible();

    try {
      const countBeforeEdit = await page.getByText(initialTitle).count();
      expect(countBeforeEdit).toBe(1);

      // Open Edit modal for the isolated task
      await page.getByRole('button', { name: `Edit ${initialTitle}` }).click();
      await expect(
        page.getByRole('heading', { name: 'Edit Task' }),
      ).toBeVisible();

      // Verify existing values are prepopulated
      await expect(page.getByLabel('Title')).toHaveValue(initialTitle);
      await expect(page.getByLabel('Priority', { exact: true })).toHaveValue('HIGH');
      await expect(page.getByLabel('Status', { exact: true })).toHaveValue('TODO');
      await expect(page.getByLabel('Due Date')).toHaveValue('2027-03-15');
      await expect(page.getByLabel('Description / Notes')).toHaveValue(
        initialNotes,
      );

      // Update fields and save
      await page.getByLabel('Title').fill(updatedTitle);
      await page.getByLabel('Priority', { exact: true }).selectOption('URGENT');
      await page.getByLabel('Status', { exact: true }).selectOption('IN_PROGRESS');
      await page.getByLabel('Due Date').fill('2027-04-20');
      await page.getByLabel('Description / Notes').fill(updatedNotes);
      await page.getByRole('button', { name: 'Save Changes' }).click();

      // Verify updated task appears and no duplicate was created
      await expect(page.getByText(updatedTitle)).toBeVisible();
      await expect(page.getByText(initialTitle)).toHaveCount(0);
      await expect(page.getByText(updatedTitle)).toHaveCount(1);
    } finally {
      // Clean up only the isolated task created by this test
      const deleteBtn = page.getByRole('button', {
        name: new RegExp(`^Delete (${updatedTitle}|${initialTitle})$`),
      });
      if ((await deleteBtn.count()) > 0) {
        await deleteBtn.first().click();
        await page.getByRole('button', { name: 'Delete', exact: true }).click();
      }
    }
  });
});
