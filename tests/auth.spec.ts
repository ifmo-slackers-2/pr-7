import { expect, type Page } from '@playwright/test'
import {
  accountItem, attachScreenshot, expectSignedIn, fillRegistration, initialPassword,
  loginError, logout, newEmail, newPassword, openAccount, openShop, registrationButton,
  securityAnswer, securityQuestion, signIn, submitLogin, test
} from './shop'

test.describe('Регистрация', () => {
  test('ACC-01 · Новый аккаунт можно зарегистрировать через меню Account', async ({ page }, info) => {
    const email = newEmail()
    await openShop(page)
    await accountItem(page, 'Go to login page')
    await page.getByRole('link', { name: 'Not yet a customer?' }).click()
    await expect(page.getByRole('heading', { name: 'User Registration' })).toBeVisible()
    await fillRegistration(page, email)
    await registrationButton(page).click()
    await expect(page).toHaveURL(/#\/login$/)
    await expect(page.getByText('Registration completed successfully.', { exact: false })).toBeVisible()
    await attachScreenshot(page, info, 'Подтверждение регистрации')
    await submitLogin(page, email)
    await expectSignedIn(page, email)
  })

  test('ACC-02 · Занятый email отклоняется', async ({ page, customer }) => {
    await openShop(page, '/#/register')
    await fillRegistration(page, customer)
    await registrationButton(page).click()
    await expect(page.getByRole('alert')).toContainText(/email must be unique/i)
    await expect(page).toHaveURL(/#\/register$/)
  })

  for (const { id, title, email, repeat, answer, error } of [
    { id: '03', title: 'Неверный формат email', email: 'not-an-email', error: /Email address is not valid/ },
    { id: '04', title: 'Пароли не совпадают', repeat: newPassword, error: /Passwords do not match/ },
    { id: '05', title: 'Ответ на контрольный вопрос пуст', answer: '', error: /Please provide an answer/ }
  ]) {
    test(`ACC-${id} · ${title}`, async ({ page }) => {
      await openShop(page, '/#/register')
      await fillRegistration(page, email ?? newEmail(), initialPassword, repeat, answer)
      if (answer === '') {
        const answerField = page.getByLabel('Field for the answer to the security question')
        await answerField.focus()
        await answerField.blur()
      }
      await expect(page.getByText(error)).toBeVisible()
      await expect(registrationButton(page)).toBeDisabled()
    })
  }
})

test.describe('Вход и выход', () => {
  test('ACC-06 · После входа меню показывает email пользователя', async ({ page, customer }) => {
    await submitLogin(page, customer)
    await expectSignedIn(page, customer)
  })

  test('ACC-07 · Неверный пароль не даёт войти', async ({ page, customer }) => {
    await submitLogin(page, customer, newPassword)
    await expect(page.getByText(loginError)).toBeVisible()
    await expect(page).toHaveURL(/#\/login$/)
    await openAccount(page)
    await expect(page.getByRole('menuitem', { name: 'Go to login page' })).toBeVisible()
    await page.keyboard.press('Escape')
  })

  test('ACC-08 · После выхода и обновления страницы доступен Login', async ({ page, signedInCustomer }) => {
    await logout(page)
    await openAccount(page)
    await expect(page.getByRole('menuitem', { name: 'Go to login page' })).toBeVisible()
    await expect(page.getByRole('menuitem', { name: 'Logout' })).toHaveCount(0)
    await page.keyboard.press('Escape')
    await page.reload()
    await openAccount(page)
    await expect(page.getByRole('menuitem', { name: 'Go to login page' })).toBeVisible()
    await expect(page.getByText(signedInCustomer, { exact: true })).toHaveCount(0)
    await expect(page.getByRole('menuitem', { name: 'Logout' })).toHaveCount(0)
  })
})

async function submitReset(page: Page, email: string, answer: string) {
  await openShop(page, '/#/login')
  await page.getByRole('link', { name: 'Forgot your password?' }).click()
  await page.getByRole('textbox', { name: 'Email address field' }).fill(email)
  const answerField = page.getByLabel('Field for the answer to the security question')
  await expect(answerField).toHaveAttribute('placeholder', securityQuestion)
  await answerField.fill(answer)
  await page.getByLabel('Field for New Password', { exact: true }).fill(newPassword)
  await page.getByLabel('Field to confirm the new password').fill(newPassword)
  await page.getByRole('button', { name: 'Button to confirm the changes' }).click()
}

async function expectPasswordReplaced(page: Page, email: string) {
  await openShop(page, '/#/login')
  await submitLogin(page, email, initialPassword)
  await expect(page.getByText(loginError)).toBeVisible()
  await submitLogin(page, email, newPassword)
  await expectSignedIn(page, email)
}

test.describe('Восстановление и смена пароля', () => {
  test('ACC-09 · Пароль можно восстановить с верным ответом', async ({ page, customer }, info) => {
    await submitReset(page, customer, securityAnswer)
    await expect(page.getByText('Your password was successfully changed.')).toBeVisible()
    await attachScreenshot(page, info, 'Подтверждение восстановления пароля')
    await expectPasswordReplaced(page, customer)
  })

  test('ACC-10 · Неверный ответ не меняет пароль', async ({ page, customer }, info) => {
    await submitReset(page, customer, 'Raspberry')
    await expect(page.getByText(/wrong answer|incorrect.*answer|invalid.*answer/i)).toBeVisible()
    await attachScreenshot(page, info, 'Ошибка ответа на контрольный вопрос')
    await signIn(page, customer)
  })

  test('ACC-11 · После смены пароля старый пароль отклоняется', async ({ page, signedInCustomer }, info) => {
    await accountItem(page, 'Go to change password page', 'Show Privacy and Security Menu')
    await page.getByLabel('Field to enter the current password').fill(initialPassword)
    await page.getByLabel('Field for the new password', { exact: true }).fill(newPassword)
    await page.getByLabel('Field to repeat the new password').fill(newPassword)
    await page.locator('#password-form button[type=submit]').click()
    await expect(page.getByText('Your password was successfully changed.')).toBeVisible()
    await attachScreenshot(page, info, 'Подтверждение смены пароля')
    await logout(page)
    await expectPasswordReplaced(page, signedInCustomer)
  })
})
