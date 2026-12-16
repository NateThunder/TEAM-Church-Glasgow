import assert from 'node:assert/strict'
import { before, after, test } from 'node:test'
import { chromium } from 'playwright'
import { createServer } from 'vite'

let browser, server, origin
const team = {
  id: '00000000-0000-4000-8000-000000000001', team_key: 'worship',
  name: 'Worship Team', group_name: 'Creative & Technical', description: 'Fixture team',
}

before(async () => {
  server = await createServer({
    define: {
      'import.meta.env.VITE_SUPABASE_URL': JSON.stringify('https://fixture.supabase.test'),
      'import.meta.env.VITE_SUPABASE_ANON_KEY': JSON.stringify('test-public-key'),
    },
    server: { host: '127.0.0.1', port: 0 },
  })
  await server.listen()
  origin = 'http://127.0.0.1:' + server.httpServer.address().port
  browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH })
})
after(async () => { await browser?.close(); await server?.close() })

for (const width of [390, 1280]) {
  test('public volunteer submission at width ' + width, async () => {
    const page = await browser.newPage({ viewport: { width, height: 900 } })
    const submissions = []
    try {
      await page.route('https://fixture.supabase.test/**', route => {
        assert.equal(route.request().method(), 'GET')
        return route.fulfill({ json: route.request().url().includes('/serving_teams') ? [team] : [] })
      })
      await page.route(origin + '/', route => {
        submissions.push(new URLSearchParams(route.request().postData()))
        return route.fulfill({ status: 200, body: '' })
      })
      await page.goto(origin + '/serve')
      await page.getByRole('button', { name: /yes, i/i }).click()
      await page.getByRole('button', { name: /join this team/i }).click()
      const form = page.locator('#root form[name="serve-team-interest-worship"]')
      await form.locator('[name=name]').fill('Fixture Volunteer')
      await form.locator('[name=email]').fill('volunteer@example.test')
      await form.getByRole('button', { name: 'Submit interest' }).click()
      await page.getByText("Thanks! We'll be in touch soon.").waitFor()
      assert.equal(submissions.length, 1)
      assert.equal(submissions[0].get('form-name'), 'serve-team-interest-worship')
      assert.equal(submissions[0].get('teamKey'), 'worship')
    } finally { await page.close() }
  })
}

test('admin creates a linked signup, opens its snapshot, marks contacted and deletes', async () => {
  const page = await browser.newPage()
  let saved = null
  const writes = []
  try {
    await page.addInitScript(() => {
      localStorage.setItem('sb-fixture-auth-token', JSON.stringify({
        access_token: 'fixture-token', refresh_token: 'fixture-refresh', token_type: 'bearer',
        expires_at: Math.floor(Date.now()/1000) + 3600, user: { id: 'fixture-admin', user_metadata: {} },
      }))
    })
    await page.route('https://fixture.supabase.test/**', async route => {
      const req = route.request()
      if (!req.url().includes('/serve_signups')) {
        return route.fulfill({ json: req.url().includes('/serving_teams') ? [team] : [] })
      }
      if (req.method() === 'GET') return route.fulfill({ json: saved ? [saved] : [] })
      const payload = req.postDataJSON()
      writes.push([req.method(), payload])
      if (req.method() === 'POST') saved = { ...payload, id: '1', team_key: team.team_key,
        team_name: team.name, created_at: '2026-01-01T10:00:00Z' }
      if (req.method() === 'PATCH') Object.assign(saved, payload)
      if (req.method() === 'DELETE') saved = null
      return route.fulfill({ status: 204, body: '' })
    })
    await page.goto(origin + '/admin/serve-signups')
    await page.getByRole('button', { name: '+ Add new' }).click()
    await page.getByLabel('Team Name').fill(team.name)
    await page.getByLabel('Applicant Name').fill('Fixture Volunteer')
    await page.getByPlaceholder('jane@email.com').fill('volunteer@example.test')
    await page.getByRole('button', { name: 'Save' }).click()
    await page.getByRole('button', { name: 'Show more' }).click()
    assert.equal(await page.getByLabel('Team Name').inputValue(), team.name)
    await page.getByRole('button', { name: 'Close', exact: true }).last().click()
    await page.getByRole('button', { name: 'Not contacted' }).click()
    await page.getByRole('button', { name: 'Contacted', exact: true }).waitFor()
    await page.getByRole('button', { name: 'Delete', exact: true }).click()
    await page.getByRole('button', { name: 'Delete', exact: true }).last().click()
    await page.getByText('No signups yet.', { exact: false }).waitFor()
    assert.deepEqual(writes.map(([method]) => method), ['POST','PATCH','DELETE'])
    assert.equal(writes[0][1].team_id, team.id)
    assert.deepEqual(writes[1][1], { contacted: true })
  } finally { await page.close() }
})
