import { expect, type Page } from '@playwright/test'
import { accountItem, attachScreenshot, test } from './shop'

const orders = 'Show Orders and Payment Menu'
const addressName = 'Juice Tester'
const originalAddress = '101 Fictional Street'
const editedAddress = '202 Fictional Street'
const cardName = 'Juice Test Card'
const cardNumber = '4242424242424242'

async function addAddress(page: Page) {
  await page.getByRole('button', { name: 'Add New Address' }).click()
  await page.getByLabel('Country', { exact: true }).fill('United States')
  await page.getByLabel('Name', { exact: true }).fill(addressName)
  await page.getByLabel('Mobile Number', { exact: true }).fill('2025550142')
  await page.getByLabel('ZIP Code', { exact: true }).fill('20001')
  await page.getByLabel('Address', { exact: true }).fill(originalAddress)
  await page.getByLabel('City', { exact: true }).fill('Washington')
  await page.getByRole('button', { name: 'Submit' }).click()
  const savedRow = page.getByRole('row').filter({ hasText: originalAddress })
  await expect(savedRow).toContainText(addressName)
  return savedRow
}

async function addCard(page: Page) {
  await page.getByRole('button', { name: /Add new card/i }).click()
  await page.getByLabel('Name', { exact: true }).fill(cardName)
  await page.getByLabel('Card Number').fill(cardNumber)
  await page.getByLabel('Expiry Month').selectOption('12')
  await page.getByLabel('Expiry Year').selectOption({ index: 0 })
  await page.getByRole('button', { name: 'Submit' }).click()
  const row = page.getByRole('row').filter({ hasText: cardName })
  await expect(row).toContainText(cardNumber.slice(-4))
  return row
}

async function waitForEmptyList(page: Page, path: string) {
  // Пока список загружается, строк в таблице ещё нет.
  const origin = new URL(page.url()).origin
  const response = await page.waitForResponse(response => {
    const url = new URL(response.url())
    return response.request().method() === 'GET' && url.origin === origin && url.pathname === path
  })
  expect(response.ok()).toBe(true)
  expect((await response.json()).data).toEqual([])
}

test.describe('Заказы и оплата', () => {
  test('ACC-14 · Адрес можно добавить, изменить и удалить', async ({ page, signedInCustomer }, info) => {
    await accountItem(page, 'Go to saved address page', orders)
    const heading = page.getByRole('heading', { name: 'My saved addresses' })
    await expect(heading).toBeVisible()
    const address = await addAddress(page)
    await attachScreenshot(page, info, 'Добавленный адрес')
    await address.getByRole('button').filter({ has: page.locator('.fa-edit') }).click()
    await expect(page.getByLabel('Address', { exact: true })).toHaveValue(originalAddress)
    await page.getByLabel('Address', { exact: true }).fill(editedAddress)
    await page.getByRole('button', { name: 'Submit' }).click()
    const updated = page.getByRole('row').filter({ hasText: editedAddress })
    await expect(updated).toContainText(addressName)
    await expect(address).toHaveCount(0)
    await page.reload()
    await expect(updated).toContainText(addressName)
    await expect(address).toHaveCount(0)
    await attachScreenshot(page, info, 'Изменённый адрес')
    await updated.getByRole('button').filter({ has: page.locator('.fa-trash-alt') }).click()
    await expect(updated).toHaveCount(0)
    await Promise.all([waitForEmptyList(page, '/api/Addresss'), page.reload()])
    await expect(heading).toBeVisible()
    await expect(updated).toHaveCount(0)
  })

  test('ACC-15 · Тестовую карту можно добавить и удалить', async ({ page, signedInCustomer }, info) => {
    await accountItem(page, 'Go to saved payment methods page', orders)
    const heading = page.getByRole('heading', { name: 'My Payment Options' })
    await expect(heading).toBeVisible()
    const card = await addCard(page)
    await page.reload()
    await expect(card.getByText(new RegExp(`${cardNumber.slice(-4)}$`))).toBeVisible()
    await attachScreenshot(page, info, 'Добавленная тестовая карта')
    await card.getByRole('button').click()
    await expect(card).toHaveCount(0)
    await Promise.all([waitForEmptyList(page, '/api/Cards'), page.reload()])
    await expect(heading).toBeVisible()
    await expect(card).toHaveCount(0)
  })

  test('ACC-16 · У нового пользователя история заказов пуста', async ({ page, signedInCustomer }) => {
    await Promise.all([
      waitForEmptyList(page, '/rest/order-history'),
      accountItem(page, 'Go to order history page', orders)
    ])
    await expect(page.locator('app-order-history').getByText('Order History', { exact: true })).toBeVisible()
    await expect(page.getByText('You have not placed any orders yet.')).toBeVisible()
  })

  test('ACC-17 · Оформленный заказ появляется в истории', async ({ page, signedInCustomer }, info) => {
    const product = 'Apple Juice (1000ml)'
    const productCard = page.locator('mat-card').filter({ hasText: product })
    await productCard.getByRole('button', { name: 'Add to Basket' }).click()
    await expect(page.getByText(`Placed ${product} into basket.`, { exact: true })).toBeVisible()
    await page.getByRole('button', { name: 'Show the shopping cart' }).click()
    await page.getByRole('button', { name: 'Checkout' }).click()
    const address = await addAddress(page)
    await address.getByRole('radio').click()
    await page.getByRole('button', { name: 'Continue', exact: true }).click()

    await expect(page.getByRole('heading', { name: 'Choose a delivery speed' })).toBeVisible()
    await page.getByRole('row').filter({ hasText: 'Standard Delivery' }).getByRole('radio').click()
    await page.getByRole('button', { name: 'Proceed to delivery method selection' }).click()

    const card = await addCard(page)
    await card.getByRole('radio').click()
    await page.getByRole('button', { name: 'Proceed to review' }).click()
    await page.getByRole('button', { name: 'Complete your purchase' }).click()
    await expect(page).toHaveURL(/#\/order-completion\/[^/]+$/)
    const orderId = new URL(page.url()).hash.split('/').at(-1)!
    await attachScreenshot(page, info, 'Подтверждение заказа')
    await accountItem(page, 'Go to order history page', orders)
    const order = page.locator('.table-container').filter({
      has: page.getByText(`#${orderId}`, { exact: true })
    })
    await expect(order.getByText(product, { exact: true })).toBeVisible()
  })
})
