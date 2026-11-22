/** CPD's loopback transport, child process policy, and isolated state roots. */
import { join } from 'node:path'

/**
 * Resolve new application-owned state without importing the upstream Harness home.
 * @param userData - Electron application data directory.
 * @returns Separate Chromium, Harness, and user-agent roots.
 */
export function cpdDataPaths(userData: string) {
  const home = join(userData, 'cpd-local')
  return { home, harness: join(home, 'harness'), agents: join(home, 'agents'), session: join(home, 'chromium') }
}

/**
 * Give the Host a fresh home without importing shell startup, credentials, or proxy settings.
 * @param paths - CPD-owned roots.
 * @param inherited - Desktop environment; only locale and temporary directory are copied.
 * @returns Environment for the private macOS Node child.
 */
export function cpdHostEnvironment(paths: ReturnType<typeof cpdDataPaths>, inherited: NodeJS.ProcessEnv): NodeJS.ProcessEnv {
  return {
    HOME: paths.home,
    DSH_HOME: paths.harness,
    DSH_AGENTS_HOME: paths.agents,
    PATH: '/usr/bin:/bin:/usr/sbin:/sbin',
    TMPDIR: inherited.TMPDIR,
    LANG: inherited.LANG,
    LC_ALL: inherited.LC_ALL,
    DSH_CPD_OFFLINE: '1',
    DSH_TELEMETRY_DISABLED: '1',
  }
}

/**
 * Confine direct network sockets of the macOS Host and inherited child processes.
 * @param platform - Actual operating system.
 * @param node - Bundled Electron executable for the private Node process.
 * @returns Absolute system executable and fixed arguments before the Node argv.
 * @throws If the platform has no implemented Host socket policy.
 */
export function cpdHostLaunch(platform: NodeJS.Platform, node: string): { executable: string; prefix: string[] } {
  if (platform !== 'darwin') throw new Error('CPD Desktop: Host network confinement is unavailable on this platform')
  // Keep inherited IPC, allow the loopback listener, and deny new outbound sockets.
  return { executable: '/usr/bin/sandbox-exec', prefix: ['-p', [
    '(version 1)',
    '(allow default)',
    '(deny network*)',
    '(allow network-bind (local ip "localhost:*"))',
    '(allow network-inbound (local ip "localhost:*"))',
  ].join(' '), '--', node] }
}

/**
 * Check the numeric loopback authority before main exchanges Host credentials.
 * @param value - Ready URL received from the private child.
 * @returns Whether the URL names the local HTTP Host on an explicit port.
 */
export function isCpdHostUrl(value: string): boolean {
  const url = URL.parse(value)
  return url !== null && url.protocol === 'http:' && url.hostname === '127.0.0.1'
    && url.port !== '' && url.port !== '0' && url.username === '' && url.password === '' && url.hash === ''
}

/**
 * Limit Chromium web requests to bundled documents, in-document data, and the owned Host socket.
 * @param value - Chromium request URL.
 * @param ownedHost - Ready URL of the private Host, when running.
 * @param isPrimaryWindow - Whether the request belongs to the application window.
 * @returns Whether the request is admitted before Chromium sends it.
 */
export function isCpdRendererRequestAllowed(value: string, ownedHost: string | undefined, isPrimaryWindow: boolean): boolean {
  const url = URL.parse(value)
  if (url === null || url.username !== '' || url.password !== '') return false
  if (url.protocol === 'dsh-app:') return url.port === '' && url.hostname === 'app'
  if (['about:', 'blob:', 'data:'].includes(url.protocol)) return true
  return url.protocol === 'ws:' && isPrimaryWindow && ownedHost !== undefined && isCpdHostUrl(ownedHost)
    && url.host === new URL(ownedHost).host
}
