import { test, expect } from '@playwright/test';

test('POS cash checkout end-to-end flow', async ({ page }) => {
  // 1. Log in
  await page.goto('/login');
  await page.getByPlaceholder('Enter username').fill('owner');
  await page.getByPlaceholder('Enter password').fill('Owner@2024');
  await page.getByRole('button', { name: /Sign In to Store ERP/i }).click();
  await expect(page).toHaveURL(/\/$/);

  // 2. Navigate to POS
  await page.goto('/pos');
  await expect(page.getByText(/Current Bill|தற்போதைய பில்|वर्तमान बिल/i)).toBeVisible();

  // 3. Select first available in-stock product
  const firstProduct = page.locator('div.grid button:not([disabled])').first();
  await expect(firstProduct).toBeVisible();
  await firstProduct.click();

  // 4. Checkout with Cash
  await page.locator('main select').nth(1).selectOption('CASH');
  const completeBtn = page.getByRole('button', { name: /Complete Sale|விற்பனையை முடி|बिक्री पूरी करें/i });
  await expect(completeBtn).toBeEnabled();
  await completeBtn.click();

  // 5. Verify Success state ("Bill Saved: INV-...")
  await expect(page.getByText(/Bill Saved:\s*INV-/i)).toBeVisible({ timeout: 15000 });
});
