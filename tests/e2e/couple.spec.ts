import { type Browser, type Page, expect, test } from '@playwright/test'
import { invite, log, openAs, signIn, signUp, tab } from './helpers'

const unique = () => Math.random().toString(36).slice(2, 8)

async function couple(browser: Browser) {
  const id = unique()
  const ton = await openAs(browser, `ton${id}`)
  await signUp(ton, 'ต้น', 'โมจิ')
  const code = await invite(ton)
  const fon = await openAs(browser, `fon${id}`, `/?join=${code}&openExternalBrowser=1`)
  await expect(fon.getByRole('heading')).toContainText('ต้นชวนคุณมาช่วยเลี้ยง')
  await fon.getByLabel('ชื่อของคุณ').fill('ฝน')
  await fon.getByRole('button', { name: 'เข้าร่วม' }).click()
  await expect(fon.locator('#myname')).toHaveText('ฝน')
  await expect(ton.locator('.today')).toContainText('ฝน')
  return { ton, fon, code, id }
}

test('starting alone, inviting, and keeping old spending private', async ({ browser }) => {
  const id = unique()
  const ton = await openAs(browser, `ton${id}`)
  await signUp(ton, 'ต้น', 'โมจิ')
  await log(ton, '90', 'ของต้นก่อนชวน')
  await expect(ton.locator('#recent')).toContainText('ของต้นก่อนชวน')
  const code = await invite(ton)

  const fon = await openAs(browser, `fon${id}`, `/?join=${code}`)
  await fon.getByRole('button', { name: 'เข้าร่วม' }).click()
  await expect(fon.locator('.today')).toContainText('ต้น')
  await expect(fon.locator('.today')).toContainText('จดแล้ว')
  await tab(fon, 'รายการ')
  await expect(fon.locator('#rows')).toHaveText('ไม่พบรายการในช่วงนี้')

  await ton.locator('#recent button').first().click()
  await ton.getByLabel('เพิ่ม').check()
  await ton.getByRole('button', { name: 'บันทึกการแก้ไข' }).click()
  await expect(fon.locator('#rows')).toContainText('ของต้นก่อนชวน')

  const eve = await openAs(browser, `eve${id}`, `/?join=${code}`)
  await expect(eve.getByRole('heading')).toHaveText('คำชวนนี้ใช้ไม่ได้แล้ว')
})

test('splitting, offsetting and paying back stay in step on both phones', async ({ browser }) => {
  const { ton, fon } = await couple(browser)
  await log(ton, '1177', 'ร้านสเต๊ก', async () => {
    await ton.getByLabel('เพิ่มฝน').check()
    await ton.getByRole('button', { name: 'แยกตามรายการ' }).click()
    await ton.getByLabel('ชื่อรายการที่ 1').fill('สเต๊ก')
    await ton.getByLabel('ราคารายการที่ 1').fill('600')
    await ton.getByLabel('ชื่อรายการที่ 2').fill('สลัด')
    await ton.getByLabel('ราคารายการที่ 2').fill('200')
    await ton.getByRole('button', { name: 'เพิ่มอีกรายการ' }).click()
    await ton.getByLabel('ชื่อรายการที่ 3').fill('พิซซ่า')
    await ton.getByLabel('ราคารายการที่ 3').fill('200')
    await expect(ton.locator('#pre')).toContainText('ฝนต้องคืนต้น ฿353.10')
  })
  await expect(fon.locator('#net')).toContainText('คุณต้องคืนต้น')
  await expect(fon.locator('#net')).toContainText('฿353.10')

  await log(fon, '60', 'ค่าที่จอดรถ', async () => {
    await fon.getByLabel('เพิ่มต้น').check()
    await fon.getByRole('button', { name: 'ออกให้ต้นก่อน' }).click()
  })
  await expect(ton.locator('#net')).toContainText('฿293.10')

  await tab(ton, 'เคลียร์เงิน')
  await tab(fon, 'เคลียร์เงิน')
  await ton.getByRole('button', { name: 'เลือกบางรายการ' }).click()
  await ton.getByLabel('ร้านสเต๊ก').check()
  await ton.getByLabel('ค่าที่จอดรถ').check()
  await expect(ton.locator('#opre')).toContainText('หักกัน ฿60')
  await ton.getByRole('button', { name: 'หักล้างกัน', exact: true }).click()
  await expect(fon.locator('#owe')).toContainText('หักแล้ว ฿60')
  await expect(fon.locator('#owe h1')).toContainText('฿293.10')

  await fon.getByRole('button', { name: 'คืนแล้ว', exact: true }).click()
  await expect(ton.locator('#owe h1')).toHaveText('ไม่มีใครค้างใคร')

  await ton.getByRole('button', { name: 'ยกเลิก' }).click()
  await expect(fon.locator('#owe')).toContainText('ค่าที่จอดรถ')
  await expect(fon.locator('#owe h1')).toContainText('หักลบกันพอดี ไม่ต้องโอน')
})

test('someone already raising a cat alone can join with a typed code, keeping their own spending', async ({
  browser,
}) => {
  const id = unique()
  const ton = await openAs(browser, `ton${id}`)
  await signUp(ton, 'ต้น', 'โมจิ')
  const code = await invite(ton)
  const fon = await openAs(browser, `fon${id}`)
  await signUp(fon, 'ฝน', 'ถั่วแดง')
  await log(fon, '55', 'ของฝนเอง')
  await fon.getByRole('button', { name: 'บัญชี' }).click()
  await fon.getByLabel('มีรหัสชวน').fill(` ${code.toLowerCase()} `)
  await fon.getByRole('button', { name: 'ใช้รหัส' }).click()
  await fon.getByRole('button', { name: 'เข้าร่วม' }).click()
  await expect(fon.locator('.lv')).toContainText('โมจิ')
  await expect(fon.locator('#recent')).toContainText('ของฝนเอง')

  await fon.getByRole('button', { name: 'บัญชี' }).click()
  await fon.getByRole('button', { name: 'เลิกเลี้ยงกับต้น' }).click()
  await fon.getByRole('button', { name: 'ยืนยันเลิกเลี้ยงด้วยกัน' }).click()
  await expect(fon.locator('.lv')).toContainText('ถั่วแดง')
})

test('undo takes back the entry and the meal', async ({ browser }) => {
  const { ton, fon } = await couple(browser)
  await log(ton, '300', 'กดผิด', () => ton.getByLabel('เพิ่มฝน').check())
  await expect(fon.locator('#net')).toContainText('฿150')
  await ton.getByRole('button', { name: 'เลิกทำ' }).click()
  await expect(fon.locator('#net')).toHaveText('ไม่มีใครค้างใคร')
  await expect(ton.locator('.today')).not.toContainText('จดแล้ว')
  await expect(ton.locator('#recent')).toContainText('ยังไม่มีรายการ')
})

test('signing out clears this device, and signing back in restores everything', async ({ browser }) => {
  const id = unique()
  const page = await openAs(browser, `ton${id}`)
  await signUp(page, 'ต้น', 'โมจิ')
  await log(page, '45', 'กาแฟเช้า')
  await page.getByRole('button', { name: 'บัญชี' }).click()
  await page.getByRole('button', { name: 'ออกจากระบบ' }).click()
  await expect(page.getByRole('button', { name: 'เข้าสู่ระบบด้วย Google' })).toBeVisible()
  await expect(page.locator('body')).not.toContainText('กาแฟเช้า')
  await signIn(page, `ton${id}`)
  await expect(page.locator('#recent')).toContainText('กาแฟเช้า')
})

test('what is logged offline arrives once back online', async ({ browser }) => {
  const { ton, fon } = await couple(browser)
  await ton.context().setOffline(true)
  await log(ton, '80', 'ตลาดนัด', () => ton.getByLabel('เพิ่มฝน').check())
  await expect(ton.locator('#net')).toContainText('฿40')
  await expect(fon.locator('#net')).toHaveText('ไม่มีใครค้างใคร')
  await ton.context().setOffline(false)
  await expect(fon.locator('#net')).toContainText('฿40', { timeout: 20_000 })
})

test('leaving keeps old bills readable and gives each their own pet', async ({ browser }) => {
  const { ton, fon } = await couple(browser)
  await log(ton, '200', 'มื้อสุดท้าย', () => ton.getByLabel('เพิ่มฝน').check())
  await expect(fon.locator('#net')).toContainText('฿100')
  await fon.getByRole('button', { name: 'บัญชี' }).click()
  await fon.getByRole('button', { name: 'เลิกเลี้ยงกับต้น' }).click()
  await expect(fon.locator('dialog')).toContainText('ยังค้างกันอยู่ ฿100')
  await fon.getByRole('button', { name: 'ยืนยันเลิกเลี้ยงด้วยกัน' }).click()
  for (const page of [ton, fon]) {
    await expect(page.locator('#net')).toContainText('ชวนแฟนมาช่วยเลี้ยงโมจิ')
    await tab(page, 'เคลียร์เงิน')
    await page.getByRole('button', { name: 'เปิดดูบิลเก่า' }).click()
    await expect(page.locator('#owe')).toContainText('มื้อสุดท้าย')
  }
})

const joint = (page: Page, partner: string) => () => page.getByLabel(`เพิ่ม${partner}`).check()

test('editing or deleting a bill the partner just offset keeps the debt right', async ({ browser }) => {
  const { ton, fon } = await couple(browser)
  await log(ton, '200', 'สเต๊ก', joint(ton, 'ฝน'))
  await log(fon, '60', 'จอดรถ', async () => {
    await joint(fon, 'ต้น')()
    await fon.getByRole('button', { name: 'ออกให้ต้นก่อน' }).click()
  })
  await expect(ton.locator('#net')).toContainText('฿40')
  const offset = async () => {
    await tab(fon, 'เคลียร์เงิน')
    await fon.getByRole('button', { name: 'เลือกบางรายการ' }).click()
    await fon.getByLabel('สเต๊ก').check()
    await fon.getByLabel('จอดรถ').check()
    await fon.getByRole('button', { name: 'หักล้างกัน', exact: true }).click()
    await expect(fon.locator('#owe')).toContainText('หักล้างไปแล้ว')
  }

  await ton.locator('#recent button', { hasText: 'สเต๊ก' }).click()
  await offset()
  await ton.getByLabel('จำนวนเงิน').fill('220')
  await ton.getByRole('button', { name: 'บันทึกการแก้ไข' }).click()
  await expect(fon.locator('#owe h1')).toContainText('฿50')
  await expect(fon.locator('#owe')).not.toContainText('หักล้างไปแล้ว')

  await ton.locator('#recent button', { hasText: 'สเต๊ก' }).click()
  await offset()
  await ton.getByRole('button', { name: 'ลบรายการ' }).click()
  await expect(fon.locator('#owe h1')).toContainText('ต้นต้องคืนคุณ ฿60')
})

test('the partner can read and settle a bill but not edit it', async ({ browser }) => {
  const { ton, fon } = await couple(browser)
  await log(ton, '200', 'สเต๊ก', joint(ton, 'ฝน'))
  await fon.locator('#recent button', { hasText: 'สเต๊ก' }).click()
  const sheet = fon.locator('dialog')
  await expect(sheet).toContainText('ต้นเป็นคนจด แก้ไขได้แค่คนจด')
  await expect(sheet).toContainText('฿200')
  await expect(sheet.locator('input')).toHaveCount(0)
  await expect(sheet.getByRole('button', { name: 'ลบรายการ' })).toHaveCount(0)
  await expect(sheet.getByRole('button', { name: 'บันทึกการแก้ไข' })).toHaveCount(0)
  await sheet.getByRole('button', { name: 'คืนแล้ว' }).click()
  await expect(ton.locator('#net')).toHaveText('ไม่มีใครค้างใคร')

  await ton.locator('#recent button', { hasText: 'สเต๊ก' }).click()
  await expect(ton.getByRole('button', { name: 'บันทึกการแก้ไข' })).toBeVisible()
})

test('a payment left over from a cancelled offset is shown and can be taken back', async ({ browser }) => {
  const { ton, fon } = await couple(browser)
  await log(fon, '718', 'เนื้อย่าง', joint(fon, 'ต้น'))
  await log(ton, '453', 'พิซซ่า', joint(ton, 'ฝน'))
  await tab(ton, 'เคลียร์เงิน')
  await tab(fon, 'เคลียร์เงิน')
  const owe = ton.locator('#owe')
  await expect(owe.locator('.sum')).toContainText(/ส่วนของคุณที่ฝนออกให้฿359ส่วนของฝนที่คุณออกให้−฿226.50คุณโอนให้ฝน฿132.50/)
  await expect(owe.getByRole('button', { name: 'โอน ฿132.50 แล้ว เคลียร์ทั้งหมด' })).toBeVisible()
  await expect(fon.locator('.sum')).toContainText('คุณ฿132.50')
  await expect(fon.getByRole('button', { name: 'ได้รับ ฿132.50 แล้ว เคลียร์ทั้งหมด' })).toBeVisible()

  await ton.getByRole('button', { name: 'เลือกบางรายการ' }).click()
  await ton.getByLabel('เนื้อย่าง').check()
  await ton.getByLabel('พิซซ่า').check()
  await ton.getByRole('button', { name: 'หักล้างกัน', exact: true }).click()
  await expect(owe).toContainText('หักล้างไปแล้ว')
  await expect(owe.locator('.sum')).toHaveCount(0)
  await owe.getByRole('button', { name: 'คืนแล้ว', exact: true }).click()
  await expect(owe.locator('h1')).toHaveText('ไม่มีใครค้างใคร')
  await owe.getByRole('button', { name: 'ยกเลิก', exact: true }).click()
  await expect(ton.locator('#toast')).toContainText('ยกเลิกการหักล้างแล้ว แต่ยังนับว่าคืนไป ฿132.50')
  await expect(owe.locator('h1')).toContainText('หักลบกันพอดี ไม่ต้องโอน')
  await expect(fon.locator('#owe')).toContainText('ส่วนของต้น ฿359 − คืนไปแล้ว ฿132.50')

  await owe.getByRole('button', { name: 'เปลี่ยนเป็นยังไม่คืน' }).click()
  await expect(owe.locator('h1')).toContainText('คุณต้องคืนฝน ฿132.50')
  await expect(owe).not.toContainText('คืนไปแล้ว')
  await ton.getByRole('button', { name: 'เลิกทำ' }).click()
  await expect(owe).toContainText('คืนไปแล้ว ฿132.50')
})

test('a treat is logged for both but owed by nobody, and can replace a split', async ({ browser }) => {
  const { ton, fon } = await couple(browser)
  await log(ton, '500', 'ข้าววันเกิด', async () => {
    await joint(ton, 'ฝน')()
    await ton.getByRole('button', { name: 'คุณเลี้ยง', exact: true }).click()
    await expect(ton.locator('#pre')).toHaveText('คุณเลี้ยง ฝนไม่ต้องคืน')
  })
  const row = fon.locator('#recent button', { hasText: 'ข้าววันเกิด' })
  await expect(row).toContainText('ต้นเลี้ยง')
  await expect(row).not.toContainText('ค้าง')
  await expect(fon.locator('#net')).toHaveText('ไม่มีใครค้างใคร')
  await row.click()
  await expect(fon.locator('dialog')).toContainText('ส่วนของฝน฿0')
  await expect(fon.locator('dialog')).not.toContainText('ยังค้าง')
  await expect(fon.locator('dialog').getByRole('button', { name: 'คืนแล้ว' })).toHaveCount(0)
  await fon.getByRole('button', { name: 'ปิด', exact: true }).click()

  await log(ton, '200', 'กาแฟ', joint(ton, 'ฝน'))
  await log(fon, '60', 'จอดรถ', async () => {
    await joint(fon, 'ต้น')()
    await fon.getByRole('button', { name: 'ออกให้ต้นก่อน' }).click()
  })
  await tab(fon, 'เคลียร์เงิน')
  await expect(fon.locator('#owe h1')).toContainText('คุณต้องคืนต้น ฿40')
  await expect(fon.locator('#owe')).not.toContainText('ข้าววันเกิด')
  await fon.getByRole('button', { name: 'เลือกบางรายการ' }).click()
  await fon.getByLabel('กาแฟ').check()
  await fon.getByLabel('จอดรถ').check()
  await fon.getByRole('button', { name: 'หักล้างกัน', exact: true }).click()
  await expect(fon.locator('#owe')).toContainText('หักล้างไปแล้ว')
  await ton.locator('#recent button', { hasText: 'กาแฟ' }).click()
  await ton.getByRole('button', { name: 'คุณเลี้ยง', exact: true }).click()
  await ton.getByRole('button', { name: 'บันทึกการแก้ไข' }).click()
  await expect(fon.locator('#owe h1')).toContainText('ต้นต้องคืนคุณ ฿60')
  await expect(fon.locator('#owe')).not.toContainText('กาแฟ')
})

test('a blank bill total follows the items, and a typed one spreads the difference', async ({ browser }) => {
  const { ton, fon } = await couple(browser)
  const total = ton.getByLabel('จำนวนเงิน')
  const hint = ton.getByText('รวมให้อัตโนมัติ')
  await log(ton, '', 'ข้าวเย็น', async () => {
    await joint(ton, 'ฝน')()
    await expect(total).toHaveAttribute('placeholder', '0')
    await expect(hint).toHaveCount(0)
    await ton.getByRole('button', { name: 'แยกตามรายการ' }).click()
    await expect(hint).toBeVisible()
    await ton.getByLabel('ราคารายการที่ 1').fill('300')
    await ton.getByLabel('ราคารายการที่ 2').fill('200')
    await expect(total).toHaveAttribute('placeholder', '500')
    await expect(total).toHaveValue('')
    await total.fill('535')
    await expect(ton.locator('#pre')).toContainText('ฝนต้องคืนต้น ฿214')
    await expect(ton.locator('#pre')).toContainText('บิลมากกว่ารายการรวมอยู่ ฿35')
    await total.fill('')
    await expect(ton.locator('#pre')).toHaveText('ฝนต้องคืนต้น ฿200')
  })
  const row = fon.locator('#recent button', { hasText: 'ข้าวเย็น' })
  await expect(row).toContainText('฿500')
  await expect(row).toContainText('ค้าง ฿200')
})

test('a memo reaches the partner, and changing it keeps the bill paid', async ({ browser }) => {
  const { ton, fon } = await couple(browser)
  await log(ton, '473', 'ชาบู', async () => {
    await ton.getByRole('button', { name: 'เพิ่มหมายเหตุ' }).click()
    await ton.locator('textarea').fill('หารแค่ 400\nเพราะกินเยอะกว่า')
    await joint(ton, 'ฝน')()
    await expect(ton.locator('dialog')).toContainText('ฝนจะเห็นหมายเหตุนี้ด้วย')
    await ton.getByRole('button', { name: 'ใส่ยอดเอง' }).click()
    await ton.getByLabel('ยอดที่ฝนต้องคืน').fill('200')
  })
  const row = fon.locator('#recent button', { hasText: 'ชาบู' })
  await expect(row.getByRole('img', { name: 'มีหมายเหตุ' })).toBeVisible()
  await expect(row).not.toContainText('กินเยอะกว่า')
  await row.click()
  await expect(fon.locator('dialog .memo')).toContainText('กินเยอะกว่า')
  await fon.locator('dialog').getByRole('button', { name: 'คืนแล้ว' }).click()
  await expect(ton.locator('#net')).toHaveText('ไม่มีใครค้างใคร')

  await ton.locator('#recent button', { hasText: 'ชาบู' }).click()
  await ton.locator('textarea').fill('แก้แล้ว')
  await ton.getByRole('button', { name: 'บันทึกการแก้ไข' }).click()
  await fon.locator('#recent button', { hasText: 'ชาบู' }).click()
  await expect(fon.locator('dialog .memo')).toContainText('แก้แล้ว')
  await expect(fon.locator('#net')).toHaveText('ไม่มีใครค้างใคร')
})

test('on a small phone, amounts line up and the form only scrolls down', async ({ browser }) => {
  const { ton } = await couple(browser)
  await ton.setViewportSize({ width: 320, height: 640 })
  await log(ton, '453', 'พิซซ่า', joint(ton, 'ฝน'))
  await log(ton, '718', 'เนื้อย่าง', joint(ton, 'ฝน'))
  await expect(ton.locator('#recent .num')).toHaveCount(2)
  const rightEdges = await ton
    .locator('#recent .num, #recent .st')
    .evaluateAll((all) =>
      all.map((e) => {
        const text = document.createRange()
        text.selectNodeContents(e)
        return Math.round(text.getBoundingClientRect().right)
      }),
    )
  expect(new Set(rightEdges).size).toBe(1)

  await ton.locator('#add').click()
  await joint(ton, 'ฝน')()
  await ton.getByRole('button', { name: 'เพิ่มหมายเหตุ' }).click()
  for (const split of ['หารครึ่ง', 'ออกให้ฝนก่อน', 'คุณเลี้ยง', 'ใส่ยอดเอง', 'แยกตามรายการ']) {
    await ton.locator('dialog').getByRole('button', { name: split }).click()
    const form = await ton.locator('dialog').evaluate((d) => ({
      overflow: d.scrollWidth - d.clientWidth,
      smallest: Math.min(
        ...[...d.querySelectorAll('input:not([type=checkbox]), textarea')].map((i) => parseFloat(getComputedStyle(i).fontSize)),
      ),
    }))
    expect(form.overflow).toBe(0)
    expect(form.smallest).toBeGreaterThanOrEqual(16)
  }

  const bottom = await ton.locator('dialog').evaluate((d) => {
    Object.defineProperty(visualViewport, 'height', { value: 340, configurable: true })
    visualViewport!.dispatchEvent(new Event('resize'))
    return d.getBoundingClientRect().bottom
  })
  expect(bottom).toBeLessThanOrEqual(340)
  await expect(ton.locator('dialog').getByRole('button', { name: 'ปิด' })).toBeInViewport()
})

test('own spending logged offline survives the partner leaving', async ({ browser }) => {
  const { ton, fon } = await couple(browser)
  await ton.context().setOffline(true)
  await log(ton, '80', 'ส่วนตัวตอนออฟไลน์')
  await fon.getByRole('button', { name: 'บัญชี' }).click()
  await fon.getByRole('button', { name: 'เลิกเลี้ยงกับต้น' }).click()
  await fon.getByRole('button', { name: 'ยืนยันเลิกเลี้ยงด้วยกัน' }).click()
  await expect(fon.locator('#net')).toContainText('ชวนแฟน')
  await ton.context().setOffline(false)
  await expect(ton.locator('#net')).toContainText('ชวนแฟน', { timeout: 20_000 })
  await ton.reload()
  await expect(ton.locator('#recent')).toContainText('ส่วนตัวตอนออฟไลน์')
})

test('an old invite dies once its owner joins someone else', async ({ browser }) => {
  const id = unique()
  const fon = await openAs(browser, `fon${id}`)
  await signUp(fon, 'ฝน', 'ถั่วแดง')
  const old = await invite(fon)
  const ton = await openAs(browser, `ton${id}`)
  await signUp(ton, 'ต้น', 'โมจิ')
  const code = await invite(ton)
  await fon.goto(`/?join=${code}`)
  await fon.getByRole('button', { name: 'เข้าร่วม' }).click()
  await expect(fon.locator('.lv')).toContainText('โมจิ')
  const eve = await openAs(browser, `eve${id}`, `/?join=${old}`)
  await expect(eve.getByRole('heading')).toHaveText('คำชวนนี้ใช้ไม่ได้แล้ว')

  await ton.getByRole('button', { name: 'บัญชี' }).click()
  await ton.getByRole('button', { name: 'เลิกเลี้ยงกับฝน' }).click()
  await ton.getByRole('button', { name: 'ยืนยันเลิกเลี้ยงด้วยกัน' }).click()
  await expect(fon.locator('.lv')).toContainText('ถั่วแดง')
  await expect(ton.locator('.lv')).toContainText('โมจิ')
})

test('undoing my entry leaves the meal my partner gave', async ({ browser }) => {
  const { ton, fon } = await couple(browser)
  await log(ton, '10', 'ของต้น')
  await expect(fon.locator('.today')).toContainText('จดแล้ว')
  await log(fon, '20', 'ของฝน')
  await expect(ton.locator('.today .on')).toHaveCount(2)
  await ton.getByRole('button', { name: 'เลิกทำ' }).click()
  await expect(ton.locator('.today .on')).toHaveCount(1)
  await expect(ton.locator('#say')).toContainText('อิ่มแล้ว', { timeout: 10_000 })
})

test('signing out in one tab leaves the other able to sign in, and nothing stored', async ({ browser }) => {
  const person = `ton${unique()}`
  const page = await openAs(browser, person)
  await signUp(page, 'ต้น', 'โมจิ')
  await invite(page)
  await log(page, '45', 'กาแฟเช้า')
  const other = await page.context().newPage()
  await other.goto('/')
  await expect(other.locator('#recent')).toContainText('กาแฟเช้า')
  await page.getByRole('button', { name: 'บัญชี' }).click()
  await page.getByRole('button', { name: 'ออกจากระบบ' }).click()
  await expect(page.getByRole('button', { name: 'เข้าสู่ระบบด้วย Google' })).toBeVisible()
  expect(await page.evaluate(() => JSON.stringify(localStorage))).not.toContain('โมจิ')
  await expect(other.getByRole('button', { name: 'เข้าสู่ระบบด้วย Google' })).toBeVisible()
  await signIn(other, person)
  await expect(other.locator('#recent')).toContainText('กาแฟเช้า')
})

test('an invite opened inside LINE keeps its code on the way to a real browser', async ({ browser }) => {
  const context = await browser.newContext({ userAgent: 'Mozilla/5.0 (iPhone) Safari Line/14.0' })
  const page = await context.newPage()
  await page.goto('/?join=ABCDEFGH')
  await expect(page.getByRole('link', { name: 'เปิดในเบราว์เซอร์' })).toHaveAttribute(
    'href',
    /\?join=ABCDEFGH&openExternalBrowser=1$/,
  )
})
