import { spawnSync } from 'node:child_process'
import { createServer } from 'node:http'
import { expect, it } from 'vitest'
import { desktopNetworkRestricted, desktopUpdatesEnabled } from '../src/cpd-runtime-policy.ts'
import { cpdHostLaunch, isCpdHostUrl, isCpdRendererRequestAllowed } from '../src/cpd-network.ts'
import { fetchCpdHost } from '../src/cpd-loopback-fetch.ts'

it('admits only bundled web content and the primary window’s owned Host socket', () => {
  const host = 'http://127.0.0.1:3123/?token=fixture'
  expect(desktopNetworkRestricted()).toBe(true)
  expect(desktopUpdatesEnabled()).toBe(false)
  expect(isCpdHostUrl(host)).toBe(true)
  for (const url of [
    'not-a-url', 'http://localhost:3123/', 'http://127.0.0.1.evil.invalid:3123/',
    'http://127.0.0.1/', 'http://127.0.0.1:0/', 'http://name:password@127.0.0.1:3123/',
    'https://127.0.0.1:3123/', 'https://external.invalid:3123/',
  ]) expect(isCpdHostUrl(url), url).toBe(false)
  for (const url of [
    'dsh-app://app/', 'data:image/png;base64,fixture', 'ws://127.0.0.1:3123/stream',
  ]) expect(isCpdRendererRequestAllowed(url, host, true), url).toBe(true)
  for (const url of [
    'https://external.invalid/', 'http://127.0.0.1:3123/', 'ws://127.0.0.1:3124/stream',
    'wss://127.0.0.1:3123/stream', 'ws://external.invalid:3123/', 'file:///test', 'dsh-app://app.evil.invalid/',
    'dsh-app://shell/update-dialog.html',
  ]) expect(isCpdRendererRequestAllowed(url, host, true), url).toBe(false)
  expect(isCpdRendererRequestAllowed('ws://127.0.0.1:3123/stream', undefined, true)).toBe(false)
  expect(isCpdRendererRequestAllowed('ws://127.0.0.1:3123/stream', host, false)).toBe(false)
  expect(() => cpdHostLaunch('linux', process.execPath)).toThrow('confinement is unavailable')
  expect(() => cpdHostLaunch('win32', process.execPath)).toThrow('confinement is unavailable')
})

it('forwards body and cookie over direct loopback, but cannot follow a local redirect', async () => {
  let redirected = 0
  const server = createServer((request, response) => {
    if (request.url === '/target') { redirected++; response.end(); return }
    if (request.url === '/redirect') { response.writeHead(302, { location: '/target' }).end(); return }
    request.setEncoding('utf8')
    let body = ''
    request.on('data', (chunk: string) => { body += chunk })
    request.on('end', () => {
      response.setHeader('set-cookie', 'session=fixture')
      response.end(`${request.headers.cookie ?? ''}/${body}`)
    })
  })
  await new Promise<void>((resolve) => { server.listen(0, '127.0.0.1', resolve) })
  try {
    const address = server.address()
    if (address === null || typeof address === 'string') throw new Error('No test listener')
    const origin = `http://127.0.0.1:${String(address.port)}`
    const reply = await fetchCpdHost(origin, { method: 'POST', headers: { cookie: 'owned=fixture' }, body: 'hello' })
    expect(reply.headers.get('set-cookie')).toBe('session=fixture')
    expect(await reply.text()).toBe('owned=fixture/hello')
    const redirect = await fetchCpdHost(`${origin}/redirect`, { redirect: 'manual' })
    expect(redirect.status).toBe(302)
    await redirect.body?.cancel()
    await expect(fetchCpdHost(`${origin}/redirect`, { redirect: 'error' })).rejects.toThrow('refused Host redirect')
    expect(redirected).toBe(0)
    await expect(fetchCpdHost('https://transport-fixture.invalid/')).rejects.toThrow('refused non-loopback')
  } finally {
    await new Promise<void>((resolve, reject) => {
      server.close((error) => {
        if (error === undefined) resolve()
        else reject(error)
      })
    })
  }
})

it.skipIf(process.platform !== 'darwin')('denies new TCP and UDP traffic for the Host process and its spawned child', () => {
  const { executable, prefix } = cpdHostLaunch(process.platform, process.execPath)
  // All traffic targets the process's own disposable listener. An allowed connect must fail the test.
  const check = `
    const net = require('node:net')
    const dgram = require('node:dgram')
    const listener = net.createServer(socket => { socket.on('error', () => {}); socket.end() })
    listener.listen(0, '127.0.0.1', () => {
      const socket = net.connect(listener.address().port, '127.0.0.1')
      socket.on('connect', () => { socket.end(); listener.close(); process.exitCode = 2 })
      socket.on('error', error => { if (error.code !== 'EPERM') process.exitCode = 3; listener.close() })
    })
    const receiver = dgram.createSocket('udp4')
    const sender = dgram.createSocket('udp4')
    receiver.bind(0, '127.0.0.1', () => {
      sender.bind(0, '127.0.0.1', () => {
        sender.send('fixture', receiver.address().port, '127.0.0.1', error => {
          if (error?.code !== 'EPERM') process.exitCode = error === null ? 2 : 3
          sender.close(); receiver.close()
        })
      })
    })
  `
  const control = spawnSync(process.execPath, ['-e', check], { encoding: 'utf8', timeout: 5_000, env: {} })
  expect(control.error).toBeUndefined()
  expect(control.signal).toBeNull()
  expect(control.stderr).toBe('')
  expect(control.status).toBe(2)

  const parent = `${check}\nconst nested = require('node:child_process').spawnSync(process.execPath, ['-e', ${JSON.stringify(check)}],
    { encoding: 'utf8', timeout: 5000, env: {} });
    if (nested.error || nested.signal || nested.status !== 0) {
      console.error(nested); process.exit(4)
    }`
  const confined = spawnSync(executable, [...prefix, '-e', parent], { encoding: 'utf8', timeout: 10_000, env: {} })
  expect(confined.error).toBeUndefined()
  expect(confined.signal).toBeNull()
  expect(confined.stderr).toBe('')
  expect(confined.status).toBe(0)
}, 20_000)
