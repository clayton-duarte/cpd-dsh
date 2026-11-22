---
kind: upgrade-guide
description: CPD Desktop uses separate local state and does not expose in-app updates or model providers.
---

# CPD Desktop local workspace

English | [中文](guide.zh.md)

## Change

CPD Desktop opens directly to the workspace. It does not expose in-app updates, account sign-in, or model provider configuration. Its new roots under `userData/cpd-local` do not import the previous Harness or browser state; those files remain on disk.

## Migration

1. Keep prior settings, credentials, and browser files in place. Do not copy them into `userData/cpd-local`.
2. After your administrator approves the build, open CPD and confirm that **About CPD** shows its version and that the application menu and **Settings → General** have no update actions.
3. Use the external GitHub release process only as authorized by your administrator. Follow the [CPD runtime qualification policy](../../../../FORK_POLICY.md#desktop-privacy-and-release-qualification) before use on a company machine.
