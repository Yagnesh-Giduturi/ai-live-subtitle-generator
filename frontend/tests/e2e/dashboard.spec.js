import { expect, test } from '@playwright/test'

test('dashboard loads and caption settings are interactive', async ({ page }) => {
  await page.goto('/', { waitUntil: 'domcontentloaded' })
  await expect(page.getByRole('heading', { name: 'Make every word understood.' })).toBeVisible()
  await expect(page.getByText('Your transcript will appear here')).toBeVisible()
  await page.getByRole('button', { name: /settings/i }).click()
  const dialog = page.getByRole('dialog', { name: 'Settings' })
  await expect(dialog).toBeVisible()
  await expect(dialog.getByLabel('Live partial captions')).toBeChecked()
  await dialog.getByLabel('Live partial captions').uncheck()
  await expect(dialog.getByLabel('Live partial captions')).not.toBeChecked()
})
