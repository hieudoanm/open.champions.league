import { expect, test } from '@playwright/test';

test('start tournament, generate round 1, simulate it', async ({ page }) => {
  await page.goto('/simulation/swiss/full');
  // A default Opta-32 tournament is created automatically on load.
  await expect(
    page.getByRole('button', { name: 'Generate Round 1' })
  ).toBeVisible({
    timeout: 30_000
  });

  await page.getByRole('button', { name: 'Generate Round 1' }).click();
  await page.getByRole('button', { name: 'Fixtures', exact: true }).click();
  await expect(
    page.getByText('enter scores or simulate each match')
  ).toBeVisible({
    timeout: 30_000
  });

  // All 16 fixtures render with Sim buttons.
  await expect(
    page.getByRole('button', { name: 'Sim', exact: true })
  ).toHaveCount(16);

  await page.getByRole('button', { name: 'Simulate Round 1' }).click();
  await expect(page.getByText('16/16 played').first()).toBeVisible({
    timeout: 30_000
  });

  // Round 2 can now be generated.
  await expect(
    page.getByRole('button', { name: 'Generate Round 2' })
  ).toBeEnabled();

  // Simulate the whole remaining tournament in one click.
  await page.getByRole('button', { name: 'Simulate tournament' }).click();
  await expect(page.getByText(/Champion:/)).toBeVisible({
    timeout: 60_000
  });
});

test('swiss + knockout: 10 rounds then top-8 bracket', async ({ page }) => {
  await page.goto('/simulation/swiss/knockout');
  await expect(
    page.getByRole('button', { name: 'Generate Round 1' })
  ).toBeVisible({
    timeout: 30_000
  });

  // Simulate all 10 Swiss rounds, then advance to the bracket.
  await page.getByRole('button', { name: 'Simulate tournament' }).click();
  await page.getByRole('button', { name: 'Knockout', exact: true }).click();
  await page
    .getByRole('button', { name: 'Advance top 8 to knockout' })
    .click();

  // QF/SF/F bracket renders; simulate each knockout round.
  await expect(page.getByText('QF', { exact: true }).first()).toBeVisible();
  await page.getByRole('button', { name: 'Sim QF' }).first().click();
  await page.getByRole('button', { name: 'Sim SF' }).first().click();
  await page.getByRole('button', { name: 'Sim F' }).click();
  await expect(page.getByText(/are champions/)).toBeVisible({
    timeout: 30_000
  });
});
