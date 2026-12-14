import { randomUUID } from 'node:crypto'
import { expect, test as base, type Page, type TestInfo } from '@playwright/test'

export const initialPassword = 'Pr7!JuiceShop-2026'
export const newPassword = 'Pr7!NewPassword-2026'
export const securityQuestion = 'Name of your favorite pet?'
export const securityAnswer = 'Blueberry'
export const loginError = /Invalid email or password/i

export function newEmail() {
  return `pr7-${randomUUID()}@example.test`
}

export async function openShop(page: Page, path = '/#/search') {
  await page.goto(path)
  await expect(page.getByRole('button', { name: 'Show/hide account menu' })).toBeVisible()
}

export async function openAccount(page: Page) {
  await page.getByRole('button', { name: 'Show/hide account menu' }).click()
}

export async function accountItem(page: Page, item: string | RegExp, submenu?: string) {
  await openAccount(page)
  if (submenu) await page.getByRole('menuitem', { name: submenu }).click()
  await page.getByRole('menuitem', { name: item }).click()
}

export async function register(page: Page, email: string) {
  await openShop(page, '/#/register')
  await fillRegistration(page, email)
  await registrationButton(page).click()
  await expect(page).toHaveURL(/#\/login$/)
  await expect(page.getByText('Registration completed successfully.', { exact: false })).toBeVisible()
  await page.getByRole('button', { name: 'X', exact: true }).click()
}

export async function fillRegistration(
  page: Page,
  email: string,
  password = initialPassword,
  repeat = password,
  answer = securityAnswer
) {
  await page.getByRole('textbox', { name: 'Email address field' }).fill(email)
  await page.getByLabel('Field for the password', { exact: true }).fill(password)
  await page.getByLabel('Field to confirm the password').fill(repeat)
  const questionList = page.getByRole('combobox', { name: 'Selection list for the security question' })
  const question = page.getByRole('option', { name: securityQuestion })
  // Пока вопросы загружаются, Angular не раскрывает пустой список.
  await expect(async () => {
    if (await questionList.getAttribute('aria-expanded') === 'false') await questionList.click()
    await expect(question).toBeVisible({ timeout: 500 })
  }).toPass({ timeout: 7000 })
  await question.click()
  const answerField = page.getByRole('textbox', { name: 'Field for the answer to the security question' })
  await answerField.fill(answer)
  await answerField.blur()
}

export function registrationButton(page: Page) {
  return page.getByRole('button', { name: 'Button to complete the registration' })
}

export async function submitLogin(page: Page, email: string, password = initialPassword) {
  await page.getByRole('textbox', { name: 'Text field for the login email' }).fill(email)
  await page.getByLabel('Text field for the login password').fill(password)
  await page.getByRole('button', { name: 'Login', exact: true }).click()
}

export async function expectSignedIn(page: Page, email: string) {
  await expect(page).toHaveURL(/#\/search$/)
  await openAccount(page)
  await expect(page.getByRole('menuitem', { name: 'Go to user profile' })
    .getByText(email, { exact: true })).toBeVisible()
  await expect(page.getByRole('menuitem', { name: 'Logout' })).toBeVisible()
}

export async function signIn(page: Page, email: string, password = initialPassword) {
  await openShop(page, '/#/login')
  await submitLogin(page, email, password)
  await expectSignedIn(page, email)
  await page.keyboard.press('Escape')
}

export async function logout(page: Page) {
  await accountItem(page, 'Logout')
  await expect(page.getByText('All Products', { exact: true })).toBeVisible()
}

export async function attachScreenshot(page: Page, info: TestInfo, name: string) {
  await info.attach(name, {
    body: await page.screenshot({
      animations: 'disabled',
      mask: [page.locator('input[type="password"], #totpToken, #initialToken, qrcode')]
    }),
    contentType: 'image/png'
  })
}

export const test = base.extend<{ preparedPage: void, customer: string, signedInCustomer: string }>({
  preparedPage: [async ({ page }, use, info) => {
    await page.addInitScript(() => {
      document.cookie = 'welcomebanner_status=dismiss; path=/'
      document.cookie = 'cookieconsent_status=dismiss; path=/'
      document.cookie = 'language=en; path=/'
    })
    const welcome = page.getByRole('button', { name: 'Close Welcome Banner' })
    await page.addLocatorHandler(welcome, button => button.click())

    await use()

    if (!page.isClosed() && page.url() !== 'about:blank') {
      await attachScreenshot(page, info, info.status === 'passed' ? 'Итоговый экран' : 'Экран при ошибке')
    }
  }, { auto: true }],
  customer: async ({ page }, use) => {
    const email = newEmail()
    await register(page, email)
    await use(email)
  },
  signedInCustomer: async ({ page, customer }, use) => {
    await signIn(page, customer)
    await use(customer)
  }
})
