import { chromium } from 'playwright-core'
export const url = 'http://127.0.0.1:43179/'
export async function openDemo() {
  const browser = await chromium.launch({channel:'chrome',headless:true})
  const context = await browser.newContext({ viewport: {width:1366, height:900}, acceptDownloads:true })
  const errors = []
  const page = await context.newPage()
  page.setDefaultTimeout(12000)
  page.on('pageerror', err => {errors.push(String(err)); console.error(err)})
  page.on('console', m => { if(m.type()==='error'){errors.push(m.text());console.error(m.text())} })
  await context.route('**/*', route => {
    const u = route.request().url()
    if(u.startsWith(url) || u.startsWith('blob:') || u.startsWith('data:')) return route.continue()
    errors.push(u)
    return route.abort()
  })
  await page.goto(url)
  await page.evaluate(() => document.fonts.ready)
  return {page, browser, errors}
}
