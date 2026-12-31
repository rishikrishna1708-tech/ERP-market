import { expect, test } from '@playwright/test';

test('sign-in page presents role-specific workspace portals', async ({ page }) => {
  await page.goto('/');

  await expect(page.getByRole('heading', { name: 'Sign in to your store' })).toBeVisible();
  const workspaceGroup = page.getByRole('group', { name: 'Choose workspace' });
  const portals = workspaceGroup.getByRole('button');
  await expect(portals).toHaveCount(5);
  const dimensions = await portals.evaluateAll((buttons) => buttons.map((button) => {
    const bounds = button.getBoundingClientRect();
    return { width: bounds.width, height: bounds.height };
  }));
  expect(new Set(dimensions.map(({ width }) => width)).size).toBe(1);
  expect(new Set(dimensions.map(({ height }) => height)).size).toBe(1);

  const administratorPortal = workspaceGroup.getByRole('button', { name: 'Administrator', exact: true });
  const managerPortal = workspaceGroup.getByRole('button', { name: 'Manager', exact: true });
  await expect(administratorPortal).toHaveAttribute('aria-pressed', 'true');
  await administratorPortal.focus();
  await page.keyboard.press('Tab');
  await expect(managerPortal).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(managerPortal).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByRole('alert')).toHaveCount(0);
  await expect(page.getByLabel('Work email')).toBeVisible();
  await expect(page.getByRole('textbox', { name: 'Password' })).toBeVisible();
  await expect(page.getByRole('button', { name: /sign in/i })).toBeVisible();
});
