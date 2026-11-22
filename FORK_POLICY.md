# CPD fork policy

Keep CPD close to DeepSeek Harness. Prefer bundle configuration and existing plugin extension points. Keep upstream implementations when disabling them in CPD is enough. Keep the `dsh` command, package identities, on-disk data, attribution, and product localization unless a change explicitly calls for breaking compatibility.

Write fork-maintained documentation, contributor guidance, comments, templates, and PR prose in English. Keep upstream translations and their pairing checks intact until a separate documentation migration changes them.

## Intentional differences

| Keep out of CPD | Preserve | Verify on upstream updates |
|---|---|---|
| Default telemetry and analytics rows: `session-telemetry-otel`, `desktop-product-telemetry`, and `product-analytics` | Local crash reports. This row is not a network-egress guarantee. | Run the base, SDK-minimal, and Web no-product-telemetry specs listed in [CPD CI](.github/workflows/cpd-ci.yml). |
| In-app update checks, downloads, installation, mandatory policy, policy sign-in, and all associated native or renderer actions | About and version display, local recovery, and explicit GitHub release management outside the app. | Run [native startup](apps/desktop/tests/main-startup.spec.ts), [preload](apps/desktop/tests/preload-app.spec.ts), and the [preview packaging check](apps/desktop/scripts/verify-cpd-macos-preview.sh). |
| Desktop vendor account, onboarded credentials, model providers, remote web and browser, feedback, network-dependent plugin and runtime UI, external-link handoff, and importing upstream state | Credential-free local workspace startup, Settings and its shortcut, and separate untouched upstream data. | Run the keyless [built Host composition test](apps/desktop/tests/welcome-flow.e2e.ts) and [runtime network tests](apps/desktop/tests/cpd-runtime-policy.spec.ts). |
| DeepSeek product identity in the CPD Desktop preview, including the elapsed Chat status | CPD φ artwork, a neutral elapsed-time clock, native menu roles and shortcuts, the build version, and MIT and third-party notices. | Run the [brand slot tests](packages/client/ui-brand-official/tests/browser-plugin.client.spec.tsx), [running status tests](packages/client/ui-chat/tests/running-status.client.spec.tsx), [packaging tests](apps/desktop/tests/macos-signature.spec.ts), and the [DMG verification script](apps/desktop/scripts/verify-cpd-macos-preview.sh). |
| Upstream release and publication workflows running by default in the fork | The archived upstream workflow definitions and the fork’s CI. Packaging and preview publication run after merges to `main`. | Review the active [.github/workflows](.github/workflows) directory and confirm that `CPD checks` is the required PR check on `main`. |
| Non-English authored PR prose, including template placeholders and AI Usage labels | Verbatim localized product or test evidence as needed for review. The broader prose cleanup is separate; product locale dictionaries, localization data, and legal or vendored text are not cleanup targets. | Run the focused template check below. |

## Desktop privacy and release qualification

CPD Desktop must neither send data to nor receive data from DeepSeek. Do not approve or deploy a preview for work use until company IT verifies end-to-end denial for that exact runtime and its descendants. The preview predating these controls is not qualified. Do not enable a provider, use real credentials, or change managed network policy to perform qualification.

The shell uses `userData/cpd-local` for a fresh Host home, Harness state, agent state and Chromium session data. It does not migrate previous sessions, settings, cookies, plugins or credentials. It does not source the user's login shell or pass its credentials, proxy variables or runtime overrides to the Host. Local crash diagnostics remain on disk; do not submit them to a vendor. Old roots are left untouched. This separation does not prevent code running under the same user from reading files it can access.

The macOS Desktop shell launches its private Host through the system Seatbelt tool with direct network sockets denied except local listener activity. The restriction applies to the Host and processes it directly spawns by inheritance; an unsupported platform or failed sandbox launch does not fall back to an unconfined Host. Electron main uses direct, non-redirecting HTTP to the verified numeric loopback Host. Chromium's default-session request filter admits packaged application content and WebSocket requests from the owned window to that Host only. Browser guests, native vendor views, outgoing system-browser handoffs, and the main-process remote clipboard fetch are disabled. These controls do not constitute OS confinement for Electron.

Company IT must qualify inbound and outbound traffic for the packaged Electron main process, Chromium and native helpers from first process launch, including DNS, WebRTC, process delegation to already-running services, localhost relays and file-sync or URL-handler handoffs. Verify with independent deny-by-default enforcement and monitoring plus positive loopback and negative synthetic TCP, UDP, DNS, redirect, subprocess and startup cases. Do not infer coverage from a domain blocklist, disabled UI, or the absence of a feed manifest. Also verify installed-package ancestry and behavior of embedded first- and third-party native artifacts. Build-time dependency downloads, the directly invoked bundled `dsh` CLI, other profiles, browsers and processes that run outside the desktop Host sandbox, and GitHub release retrieval by an operator are not governed by the Desktop application controls.

For offline builds, pre-stage approved build inputs. Desktop runtime preparation verifies the cached Electron archive against the SHA-256 checksums shipped with the locked Electron package. For unsigned packaging, set `DSH_DESKTOP_OFFLINE_PNPM_CACHE` to an absolute path to the staged pnpm metadata cache; the package store must already contain the resolved tarballs. An incomplete cache still prevents packaging under outbound denial.

## Updating from upstream

1. Integrate the upstream release on a dedicated branch. Review changes to the composition rows, shell startup, branding slots, and active workflows against the table above.
2. Run the required `CPD checks` and the affected checks in the table. For Desktop startup or model composition changes, also verify the macOS preview with a disposable profile under the qualified network controls.
3. Record any deliberately added or changed fork difference in this file with its owner and a regression check. Prefer a new configuration override or test to a permanent removal of upstream implementation.

Run the focused template check with:

```sh
node --test --test-name-pattern="pull request template aligned" .github/issue-management/policy.test.mjs
```
