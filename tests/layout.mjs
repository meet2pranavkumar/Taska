import { launch } from './launch.mjs'
const { page, close, url } = await launch()
try {
  await page.goto(url)
  await page.locator('.hero').waitFor()
  await page.evaluate(() => document.fonts.ready)
  for (const [width, height] of [
    [1440, 960],
    [390, 844],
    [1024, 768],
  ]) {
    await page.setViewportSize({ width, height })
    await page.screenshot({ path: 'test-output/screen' + width + '.png', fullPage: true })
  }
} finally {
  await close()
}
