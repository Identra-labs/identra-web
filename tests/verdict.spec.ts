import AxeBuilder from '@axe-core/playwright'
import { expect, test } from '@playwright/test'
import recorded from './testnet-results.json' with { type: 'json' }
import demo from '../src/demo.json' with { type: 'json' }

const unknown = Buffer.from('0000001000000001000000010000000f00000007556e6b6e6f776e00', 'hex').toString('base64')

for (const state of ['Accepted', 'Rejected', 'Unknown'] as const) {
  test('shows the ' + state + ' verdict with an accessible result', async ({ page }) => {
    await page.route('https://soroban-testnet.stellar.org/', async route => {
      const { method, params, id } = route.request().postDataJSON()
      const record = Buffer.from(params.transaction ?? '', 'base64').includes(Buffer.from('get_credential'))
      const value = record ? recorded.credential : state === 'Unknown' ? unknown : recorded.status
      await route.fulfill({ json: { jsonrpc: '2.0', id, result: method === 'getNetwork' ? recorded.network : {
        latestLedger: 6144643, results: [{ xdr: value, auth: [] }],
      } } })
    })
    await page.goto('./')
    if (state === 'Rejected') {
      const tampered = structuredClone(demo)
      tampered.revealed_claims.country = 'Changed'
      await page.getByLabel('Presentation JSON').fill(JSON.stringify(tampered))
      await page.getByRole('button', { name: 'Check credential' }).click()
      await expect(page.getByText(/roots differ/)).toBeVisible()
    } else {
      for (let index = 0; index < 14; index++) {
        if (await page.getByRole('button', { name: 'Try the demo' }).evaluate(element => element === document.activeElement)) break
        await page.keyboard.press('Tab')
      }
      await expect(page.getByRole('button', { name: 'Try the demo' })).toBeFocused()
      await page.keyboard.press('Enter')
    }
    const results = page.getByRole('region', { name: 'Verification results' })
    await expect(results.getByRole('heading', { name: state, exact: true })).toBeVisible()
    if (state === 'Unknown') await expect(results.getByText('Could not check')).toBeVisible()
    await expect(results.getByText('6144643')).toBeVisible()
    await expect(results.locator('time')).toHaveAttribute('datetime', /Z$/)
    await expect(results.getByText(/reported status can be stale/)).toBeVisible()
    expect((await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa']).analyze()).violations).toEqual([])
  })
}

for (const [route, heading] of [['build', 'Share selected claims'], ['how', 'How it works']]) {
  test('checks accessibility of ' + route, async ({ page }) => {
    await page.goto('./#' + route)
    await expect(page.getByRole('heading', { name: heading, exact: true })).toBeVisible()
    expect((await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa']).analyze()).violations).toEqual([])
  })
}
