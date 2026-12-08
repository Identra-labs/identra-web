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
      results: [{ xdr: name === 'status' ? observed.status : observed.credential, auth: [] }],
    }
    await route.fulfill({ json: { jsonrpc: '2.0', id, result } })
  })
  await page.goto('./')
  await page.getByRole('button', { name: 'Load demo' }).click()
  await expect(page.getByRole('heading', { name: 'Accepted', exact: true })).toBeVisible()
  await expect(page.getByText(/Valid proof/)).toHaveCount(2)
  expect(calls).toEqual(['getNetwork', 'status', 'get_credential'])
  await page.getByRole('link', { name: 'Build presentation' }).click()
  await page.getByLabel('Claims JSON', { exact: true }).fill(JSON.stringify(claims.claims))
  await page.getByRole('button', { name: 'Read claims' }).click()
  await page.getByLabel('Credential ID').fill('1')
  await page.getByRole('checkbox', { name: /country/ }).check()
  await page.getByRole('button', { name: 'Generate presentation' }).click()
  const output = page.getByLabel('Generated presentation JSON')
  await expect(output).toBeVisible()
  expect(JSON.parse(await output.inputValue()).revealed_claims).toEqual({ country: 'FAKE-NG-ONLY' })
  expect(calls).toHaveLength(3)
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320)
  expect(errors).toEqual([])
})
