import { expect, test } from '@playwright/test'
import observed from './testnet-results.json' with { type: 'json' }
import claims from './demo-claims.json' with { type: 'json' }

test('verifies the demo through simulated RPC and builds a disclosure at 320px', async ({ page }) => {
  const calls: string[] = []
  const errors: string[] = []
  page.on('pageerror', error => errors.push(error.message))
  page.on('console', event => {
    if (event.type() === 'error') errors.push(event.text())
  })
  await page.route('https://soroban-testnet.stellar.org/', async route => {
    const { method, params, id } = route.request().postDataJSON()
    const transaction = params.transaction ? Buffer.from(params.transaction, 'base64') : null
    const name = transaction?.includes(Buffer.from('get_credential')) ? 'get_credential' : 'status'
    calls.push(method === 'getNetwork' ? method : name)
    const result = method === 'getNetwork' ? observed.network : {
      latestLedger: 6144643,
      results: [{ xdr: name === 'status' ? observed.status : observed.credential, auth: [] }],
    }
    await route.fulfill({ json: { jsonrpc: '2.0', id, result } })
  })
  await page.goto('./')
  await page.getByRole('button', { name: 'Try the demo' }).click()
  await expect(page.getByRole('heading', { name: 'Accepted', exact: true })).toBeVisible()
  await expect(page.getByText(/Claim matches/)).toHaveCount(2)
  await expect(page.getByText(/roots match/)).toHaveCount(2)
  expect(calls).toEqual(['getNetwork', 'status', 'get_credential'])
  await page.getByRole('button', { name: 'Clear presentation' }).click()
  await expect(page.getByLabel('Presentation JSON')).toBeFocused()
  await expect(page.getByLabel('Presentation JSON')).toBeEmpty()
  await page.getByRole('link', { name: 'Build presentation' }).click()
  await page.getByLabel('Claims JSON', { exact: true }).fill(JSON.stringify(claims.claims))
  await page.getByRole('button', { name: 'Read claims' }).click()
  await page.getByLabel('Credential ID').fill('1')
  await page.getByRole('checkbox', { name: /country/ }).check()
  const draft = page.getByLabel('Draft presentation JSON')
  await expect(draft).toBeVisible()
  expect(JSON.parse(await draft.inputValue()).revealed_claims).toEqual({ country: 'FAKE-NG-ONLY' })
  await page.getByRole('button', { name: 'Create presentation' }).click()
  const output = page.getByLabel('Generated presentation JSON')
  await expect(output).toBeVisible()
  expect(JSON.parse(await output.inputValue()).revealed_claims).toEqual({ country: 'FAKE-NG-ONLY' })
  const downloadPromise = page.waitForEvent('download')
  await page.getByRole('link', { name: 'Download presentation' }).click()
  expect((await downloadPromise).suggestedFilename()).toBe('identra-presentation.json')
  await page.getByRole('button', { name: 'Clear claims' }).click()
  await expect(page.getByLabel('Claims JSON', { exact: true })).toBeFocused()
  await expect(output).toHaveCount(0)
  expect(calls).toHaveLength(3)
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320)
  expect(errors).toEqual([])
})

test('uses keyboard navigation and the two-column verifier at desktop width', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto('./')
  await page.keyboard.press('Tab')
  await expect(page.getByRole('link', { name: 'Skip to content' })).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(page.getByRole('main')).toBeFocused()
  const input = await page.getByLabel('Presentation JSON').boundingBox()
  const results = await page.getByRole('region', { name: 'Verification results' }).boundingBox()
  expect(input!.x + input!.width).toBeLessThan(results!.x)
  const explainer = page.getByRole('link', { name: 'How it works' })
  await explainer.focus()
  await page.keyboard.press('Enter')
  await expect(page.getByRole('heading', { name: 'How it works' })).toBeVisible()
  await expect(page.getByText(/Anyone with a copy can replay it/)).toBeVisible()
})
