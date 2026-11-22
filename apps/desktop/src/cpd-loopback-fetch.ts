/** Direct, non-redirecting HTTP for the shell's authenticated private Host. */
import { request as httpRequest } from 'node:http'
import { Readable } from 'node:stream'
import { isCpdHostUrl } from './cpd-network.ts'

/**
 * Make a local Host request without the global fetch dispatcher or proxy configuration.
 * @param target - Numeric IPv4 loopback URL with an explicit port.
 * @param init - Request headers, body, cancellation, and manual or error redirect handling.
 * @returns The local response; never retries or follows a redirect.
 */
export async function fetchCpdHost(target: string | URL, init?: RequestInit): Promise<Response> {
  const url = new URL(target)
  if (!isCpdHostUrl(url.href)) throw new Error('CPD Desktop: refused non-loopback Host request')
  const input = new Request(url, init)
  // Bypass Node's global Agent, including its ambient proxy support.
  const headers = Object.fromEntries(input.headers)
  Reflect.deleteProperty(headers, 'accept-encoding')
  return new Promise((resolve, reject) => {
    const client = httpRequest(url, { method: input.method, headers, agent: false, signal: input.signal }, (response) => {
      const status = response.statusCode ?? 502
      if (status < 200 || status > 599) {
        response.destroy()
        reject(new Error('CPD Desktop: invalid Host response status'))
        return
      }
      if (status >= 300 && status < 400 && input.redirect === 'error' && response.headers.location !== undefined) {
        response.destroy()
        reject(new Error('CPD Desktop: refused Host redirect'))
        return
      }
      const outgoing = new Headers()
      for (const [name, values] of Object.entries(response.headersDistinct)) {
        for (const value of values ?? []) outgoing.append(name, value)
      }
      const noBody = input.method === 'HEAD' || [204, 205, 304].includes(status)
      if (noBody) response.resume()
      const reader = noBody ? undefined : Readable.toWeb(response).getReader()
      const body = reader === undefined ? null : new ReadableStream({
        async pull(controller) {
          const chunk = await reader.read()
          if (chunk.done) controller.close()
          else controller.enqueue(chunk.value)
        },
        async cancel(reason) { await reader.cancel(reason) },
      })
      resolve(new Response(body, { status, headers: outgoing }))
    })
    client.on('error', reject)
    if (input.body === null) client.end()
    else {
      const reader = input.body.getReader()
      const body = Readable.from((async function* () {
        for (;;) {
          const chunk = await reader.read()
          if (chunk.done) return
          yield chunk.value
        }
      })(), { objectMode: false })
      body.once('error', (error: Error) => { client.destroy(error) })
      client.once('close', () => {
        body.destroy()
        void reader.cancel().catch((_error: unknown) => { /* The request error is owned by the Node client. */ })
      })
      body.pipe(client)
    }
  })
}
