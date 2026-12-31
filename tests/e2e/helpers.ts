import { type Browser, type Page, expect } from '@playwright/test'

export async function openAs(browser: Browser, person: string, path = '/'): Promise<Page> {
  const context = await browser.newContext()
  const page = await context.newPage()
  page.on('pageerror', (e) => {
    throw e
  })
  await page.goto(path)
  await signIn(page, person)
  return page
}

/** Google's own popup needs the real service, so tests hand the emulator a Google credential instead. */
export async function signIn(page: Page, person: string) {
  await expect(page.getByRole('button', { name: 'เข้าสู่ระบบด้วย Google' })).toBeEnabled()
  await page.evaluate(
    (who) =>
      (window as unknown as { signInAs: (p: string) => Promise<unknown> }).signInAs(who).then(() => {}),
    person,
  )
}

export async function signUp(page: Page, name: string, pet: string) {
  await page.getByLabel('ชื่อของคุณ').fill(name)
  await page.getByLabel('ตั้งชื่อแมว').fill(pet)
  await page.getByRole('button', { name: 'เริ่มเลี้ยงเลย' }).click()
  await expect(page.locator('#myname')).toHaveText(name)
}

export async function invite(page: Page): Promise<string> {
  await page.getByRole('button', { name: 'ชวนเลย' }).click()
  const code = await page.locator('.code').innerText()
  await page.getByRole('button', { name: 'ปิด' }).click()
  return code
}

export const tab = (page: Page, name: string) =>
  page.getByRole('navigation').getByRole('button', { name }).click()

export async function log(page: Page, amount: string, note: string, more?: () => Promise<void>) {
  await page.locator('#add').click()
  await page.getByLabel('จำนวนเงิน').fill(amount)
  await page.getByLabel('จดว่า').fill(note)
  await more?.()
  await page.getByRole('button', { name: /^บันทึก แล้วให้ข้าว/ }).click()
}
