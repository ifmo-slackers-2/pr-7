import { join } from 'node:path'
import { expect } from '@playwright/test'
import { accountItem, test } from './shop'

test.describe('Профиль', () => {
  test('ACC-12 · Профиль открывается из меню и сохраняет имя', async ({ page, signedInCustomer }) => {
    await accountItem(page, 'Go to user profile')
    await expect(page).toHaveURL(/\/profile$/)
    await expect(page.getByRole('heading', { name: 'User Profile' })).toBeVisible()
    await expect(page.getByLabel('Disabled - Text field for the email')).toHaveValue(signedInCustomer)
    const username = page.getByLabel('Text field for the username')
    await username.fill('Juice Tester')
    await page.getByRole('button', { name: 'Button to save/set the username' }).click()
    await expect(page.getByText('Juice Tester', { exact: true })).toBeVisible()
    await page.reload()
    await expect(username).toHaveValue('Juice Tester')
  })

  test('ACC-13 · Загруженный аватар отображается после обновления', async ({ page, signedInCustomer }) => {
    const avatarFixtureWidth = 160 // Ширина исходного fixtures/avatar.jpg в пикселях.
    await accountItem(page, 'Go to user profile')
    await expect(page.getByLabel('Disabled - Text field for the email')).toHaveValue(signedInCustomer)
    const picture = page.getByRole('img', { name: 'profile picture' })
    await expect(picture).toHaveAttribute('src', /.+/)
    const original = await picture.getAttribute('src')
    const file = join(__dirname, 'fixtures', 'avatar.jpg')
    await page.getByLabel('Input for selecting the profile picture').setInputFiles(file)
    await page.getByRole('button', { name: 'Button to upload the profile picture' }).click()
    await expect(picture).not.toHaveAttribute('src', original!)
    const uploaded = await picture.getAttribute('src')
    await page.reload()
    await expect(picture).toHaveAttribute('src', uploaded!)
    await expect.poll(() => picture.evaluate((img: HTMLImageElement) => img.naturalWidth)).toBe(avatarFixtureWidth)
  })
})
