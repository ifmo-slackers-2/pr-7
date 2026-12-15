import { expect } from '@playwright/test'
import { TOTP } from 'otpauth'
import {
  accountItem, attachScreenshot, expectSignedIn, initialPassword, logout, openShop, submitLogin, test
} from './shop'

const privacy = 'Show Privacy and Security Menu'

test.describe('Приватность и безопасность', () => {
  test('ACC-18 · Политика конфиденциальности открывается из меню', async ({ page, signedInCustomer }) => {
    await accountItem(page, 'Go to privacy policy page', privacy)
    await expect(page).toHaveURL(/#\/privacy-security\/privacy-policy$/)
    await expect(page.getByRole('heading', { name: 'Privacy Policy', exact: true })).toBeVisible()
  })

  test('ACC-19 · В JSON-экспорте есть email текущего аккаунта', async ({ page, signedInCustomer }, info) => {
    await accountItem(page, 'Go to data export page', privacy)
    await page.getByText('JSON', { exact: true }).click()
    const [popup] = await Promise.all([
      page.waitForEvent('popup'),
      page.getByRole('button', { name: 'Button to send the request' }).click()
    ])
    await expect(popup.locator('body')).not.toBeEmpty()
    const exported: { email?: unknown } = JSON.parse(await popup.locator('body').innerText())
    expect(exported.email).toBe(signedInCustomer)
    await attachScreenshot(popup, info, 'JSON-экспорт')
  })

  test('ACC-20 · Форма запроса на удаление данных открывается', async ({ page, signedInCustomer }) => {
    await accountItem(page, 'Go to data subject page', privacy)
    await expect(page).toHaveURL(/\/dataerasure$/)
    await expect(page.getByRole('heading', { name: /Data Erasure Request/ })).toBeVisible()
    await expect(page.getByRole('button', { name: /Delete User Data/i })).toBeVisible()
  })

  test('ACC-21 · При включённой 2FA вход завершается после ввода TOTP', async ({ page, signedInCustomer }, info) => {
    // Используем секрет, который получает страница настройки собственного тестового аккаунта.
    const status = page.waitForResponse(response => new URL(response.url()).pathname === '/rest/2fa/status')
    await accountItem(page, 'Go to two factor authentication page', privacy)
    const response = await status
    expect(response.ok(), 'Запрос настройки 2FA должен завершиться успешно').toBe(true)
    const { secret } = await response.json()
    expect(secret, 'Ответ настройки 2FA должен содержать непустой строковый secret')
      .toEqual(expect.stringMatching(/\S/))
    const authenticator = new TOTP({ secret })
    await page.getByLabel('Field to enter the current password').fill(initialPassword)
    await page.getByLabel('Field to enter the initial token.', { exact: false }).fill(authenticator.generate())
    await page.getByRole('button', { name: 'Button to complete the two-factor configuration' }).click()
    await expect(page.getByRole('heading', { name: 'Remove 2FA from your account' })).toBeVisible()

    await logout(page)
    await openShop(page, '/#/login')
    await submitLogin(page, signedInCustomer)
    await expect(page).toHaveURL(/#\/2fa\/enter$/)
    const token = page.getByLabel('Field for entering the Two Factor token')
    await expect(token).toBeVisible()
    await attachScreenshot(page, info, 'Запрос второго фактора')
    await token.fill(authenticator.generate())
    await page.getByRole('button', { name: 'Button to confirm the input' }).click()
    await expectSignedIn(page, signedInCustomer)
  })
})
