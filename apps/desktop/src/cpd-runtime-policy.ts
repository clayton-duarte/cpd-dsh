/** Fork-owned feature admission shared by main and the sandboxed preload. */

/**
 * Whether CPD admits in-app updates, including mandatory policy and authentication.
 * @returns False; CPD releases are managed outside the application.
 */
export function desktopUpdatesEnabled(): boolean {
  return false
}

/**
 * Whether the CPD shell removes external transports and confines its Host sockets.
 * @returns True; no setting, environment variable, or manifest field overrides this.
 */
export function desktopNetworkRestricted(): boolean {
  return true
}
