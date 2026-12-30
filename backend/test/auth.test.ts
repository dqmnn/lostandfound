import bcrypt from 'bcryptjs'
import jwt from 'jsonwebtoken'
import request from 'supertest'
import { describe, expect, it, vi } from 'vitest'
import { auth, rateLimits } from '../src/config/rules.ts'
import { User } from '../src/models/User.ts'
import { seedDemoData } from '../src/seed.ts'
import { secret, testApp } from './app.ts'
import { useTestDatabase } from './db.ts'
import { person } from './world.ts'

const password = 'p'.repeat(auth.passwordMin)
const app = testApp()

const register = (body: object) => request(app).post('/api/auth/register').send(body)

useTestDatabase()

describe('register and login', () => {
  it('creates a plain user, whatever the request says', async () => {
    const res = await register({
      name: 'Asha',
      email: 'Asha@People.test',
      password,
      role: 'admin',
      desk: '0'.repeat(24),
      banned: false,
      demo: true,
    })

    expect(res.status).toBe(201)
    expect(res.body).toMatchObject({ user: { role: 'user', desk: null, email: 'asha@people.test' } })
    const stored = await User.findOne({ email: 'asha@people.test' })
    expect(stored).toMatchObject({ role: 'user', demo: false })
    expect(res.text).not.toContain(stored!.passwordHash)
    expect(res.text).not.toContain(password)
  })

  it('refuses a short or over-long password and a taken email', async () => {
    const details = { name: 'Ben', email: 'ben@people.test' }
    const short = await register({ ...details, password: 'p'.repeat(auth.passwordMin - 1) })
    const long = await register({ ...details, password: 'é'.repeat(auth.passwordMaxBytes) })
    expect([short.status, long.status]).toEqual([400, 400])

    expect((await register({ ...details, password })).status).toBe(201)
    const again = await register({ ...details, password })
    expect(again.body).toEqual({ error: { code: 'EMAIL_TAKEN', fields: {} } })
  })

  it('answers a wrong password and an unknown email alike, hashing for both', async () => {
    await register({ name: 'Cy', email: 'cy@people.test', password })
    const login = (email: string, secretWord: string) =>
      request(app).post('/api/auth/login').send({ email, password: secretWord })
    const compare = vi.spyOn(bcrypt, 'compare')

    const right = await login('CY@people.test', password)
    const wrong = await login('cy@people.test', `${password}x`)
    const unknown = await login('nobody@people.test', password)

    expect(right.status).toBe(200)
    expect([wrong.status, wrong.body]).toEqual([401, unknown.body])
    expect(unknown.status).toBe(401)
    expect(compare).toHaveBeenCalledTimes(3)
    compare.mockRestore()
  })

  it('does not take an object in place of an email', async () => {
    const res = await request(app)
      .post('/api/auth/login')
      .send({ email: { $ne: null }, password })

    expect(res.status).toBe(400)
  })
})

describe('tokens', () => {
  const me = (header: string) => request(app).get('/api/auth/me').set('Authorization', header)

  it('refuses a missing, broken, expired or foreign token', async () => {
    const { id } = await person()
    const expired = jwt.sign({ exp: Math.floor(Date.now() / 1000) - 1 }, secret, { subject: id })
    const foreign = jwt.sign({}, `${secret}-other`, { subject: id })

    expect((await request(app).get('/api/auth/me')).status).toBe(401)
    for (const header of ['Bearer nonsense', `Bearer ${expired}`, `Bearer ${foreign}`, 'Basic abc']) {
      expect((await me(header)).status).toBe(401)
    }
  })

  it('issues tokens that last the set number of days', async () => {
    const res = await register({ name: 'Di', email: 'di@people.test', password })
    const { iat, exp } = jwt.decode((res.body as { token: string }).token) as { iat: number; exp: number }

    expect(exp - iat).toBe(auth.tokenDays * 24 * 60 * 60)
  })

  it('stops a banned person and applies a new role at once', async () => {
    const user = await person()
    const queue = () => request(app).get('/api/desk/queue').set(user.auth)
    expect((await queue()).status).toBe(403)

    await User.updateOne({ _id: user.id }, { role: 'admin' })
    expect((await queue()).status).toBe(200)

    await User.updateOne({ _id: user.id }, { banned: true })
    for (const path of ['/api/desk/queue', '/api/auth/me', '/api/items']) {
      const res = await request(app).get(path).set(user.auth)
      expect(res.body).toEqual({ error: { code: 'BANNED', fields: {} } })
    }
  })
})

describe('demo sign-in', () => {
  const signIn = (demo: boolean, role: string) =>
    request(testApp({ DEMO_MODE: demo })).post('/api/auth/demo').send({ role })

  it('exists only in demo mode, and only for the seeded accounts', async () => {
    // A person with the role is not a demo account.
    await person('admin')
    expect((await signIn(true, 'admin')).status).toBe(404)

    // The seed only runs on an empty database.
    await expect(seedDemoData()).rejects.toThrow('already has data')
    await User.db.dropDatabase()
    await Promise.all(Object.values(User.db.models).map((model) => model.syncIndexes()))
    await seedDemoData()

    for (const role of ['user', 'staff', 'admin']) {
      const res = await signIn(true, role)
      expect(res.status).toBe(200)
      expect(res.body).toMatchObject({ user: { role } })
    }
    expect((await signIn(false, 'admin')).status).toBe(404)
    expect((await User.findOne({ demo: true, role: 'staff' }))!.desk).not.toBeNull()
    await expect(seedDemoData()).rejects.toThrow('already has data')
  })
})

describe('rate limits', () => {
  const failTimes = async (limited: ReturnType<typeof testApp>, times: number, from: (n: number) => string, email?: (n: number) => string) => {
    const statuses: number[] = []
    for (let n = 0; n < times; n++) {
      const res = await request(limited)
        .post('/api/auth/login')
        .set('X-Forwarded-For', from(n))
        .send({ email: email?.(n) ?? 'nobody@people.test', password: 'wrong' })
      statuses.push(res.status)
    }
    return statuses
  }
  const { limit } = rateLimits.signIn

  it('limits failed sign-ins, and a forged address does not help', async () => {
    const statuses = await failTimes(testApp(), limit + 1, (n) => `203.0.113.${n}`)

    expect(statuses).toEqual([...Array<number>(limit).fill(401), 429])
  })

  it('keeps one account’s failures from the others at the same address, up to a higher limit', async () => {
    const shared = testApp()
    const sameAddress = () => ''
    await failTimes(shared, limit + 1, sameAddress)

    const rest = rateLimits.signInPerAddress.limit - limit
    const others = await failTimes(shared, rest + 1, sameAddress, (n) => `person-${n}@people.test`)

    expect(others.slice(0, rest - 1)).toEqual(Array(rest - 1).fill(401))
    expect(others.at(-1)).toBe(429)
  })

  it('counts visitors who share a demo account by their address', async () => {
    const proxied = testApp({ TRUST_PROXY: 1 })
    const shared = await person()
    await User.updateOne({ _id: shared.id }, { demo: true })
    const report = async (from: string) =>
      (await request(proxied).post('/api/items/lost').set(shared.auth).set('X-Forwarded-For', from).send({})).status

    for (let n = 0; n < rateLimits.report.limit; n++) expect(await report('203.0.113.1')).toBe(400)

    expect(await report('203.0.113.1')).toBe(429)
    expect(await report('203.0.113.2')).toBe(400)
  })

  it('behind one proxy, counts the address that the proxy added', async () => {
    const proxied = testApp({ TRUST_PROXY: 1 })

    // What the visitor claims comes first; the proxy appends the real address.
    const forged = await failTimes(proxied, limit + 1, (n) => `198.51.100.${n}, 203.0.113.1`)
    const another = await failTimes(proxied, 1, () => '203.0.113.2')

    expect(forged.at(-1)).toBe(429)
    expect(another).toEqual([401])
  })
})
