# AGENTS.md

Bunker: password manager monorepo (pnpm workspace). Vault encryption and secret handling are the highest-risk code: review them first and never weaken them.

## Commands

```bash
pnpm install --frozen-lockfile
pnpm run build && pnpm run test                 # every app; build first, extension tests import the emitted .js
pnpm --filter ./apps/extension run test         # node tests/*.mjs
pnpm --filter ./apps/extension run typecheck
pnpm --filter ./apps/extension run e2e          # real Chromium; rewrites docs/screenshots. Also: e2e:security, e2e:firefox
pnpm --filter ./apps/extension run build:firefox   # also: build:edge
pnpm --filter ./apps/desktop run test           # tsc + encrypted Drive sync tests
pnpm --filter ./apps/mobile run test            # tsc --noEmit only
pnpm --filter ./apps/2fac exec jest --ci        # also: run lint, run test:scripts, run build (includes tsc)
python3 verification/verify_popup_layout.py     # required for every change; repo root, needs Playwright for Python
```

To see a change: load `apps/extension` unpacked in Chrome, or `pnpm --filter ./apps/{2fac,desktop} start` after `build`.

## Where things live

- `apps/extension/src/`: MV3. `background.ts` (alarms, messages), `content*.ts` (autofill in pages), `services/` (vault, sync, Drive, PIN, recovery, passkeys), `ui/` (popup views), `utils/` (crypto, TOTP, CSV).
- `apps/2fac/src/`: `main/` (IPC, `store.ts`, `crypto.ts`), `preload/`, `renderer/` (React + `@juninmd/sonido`), `shared/`. Own README, own vault format, no link to the Bunker vault.
- `apps/desktop/src/`: `main.ts`, `drive-sync.ts`, `renderer/`. The renderer is classic scripts sharing `namespace Bunker`: no `import`/`export` there.
- `apps/mobile/`: Expo. `src/core/`, `plugins/` (native autofill).
- `docs/SECURITY.md`: threat model. Update it when a control changes.

## Rules

- Do not lower KDF cost, change an envelope format, log a secret, or send anything but `vault.enc` to Drive. A vault that fails to open must never be overwritten.
- A page is hostile: it may learn only its own usernames, and a password leaves the service worker only after a trusted click.
- Max 150 lines per file. No `any`. No dependency between apps unless documented (`apps/mobile` imports the extension's `utils/csv-utils.js`).
- UI text in pt-BR.
- Version bumps only through Release Please; do not edit versions or `CHANGELOG.md`.
- GitHub Actions: <!-- base-actions-main-policy -->
  - Reference internal actions by branch, never by SHA: `uses: juninmd/base-actions/<action>@main` and `uses: juninmd/base-actions/.github/workflows/<file>.yml@main`.
  - Do not pin `@<sha>` for `juninmd/base-actions`; updates are centralized on `main`.
  - PRs whose checks do not start because of billing or spending limits are auto-merged by `juninmd/base-actions/.github/workflows/auto-merge-billing-blocked.yml`. Apply the `do-not-merge` label to block that.

## Gotchas

- The default branch is `master`.
- `apps/extension/src/**/*.js` is git-ignored build output. Edit the `.ts`.
- Electron has no `window.prompt()`: it throws. In 2FAC, ask for passwords with a dialog.
- 2FAC jest runs in jsdom with `window.electron` mocked, so a green suite does not prove IPC, the vault file or `prompt`-like APIs. Open the app too.
- The desktop lock screen accepts any non-empty password (issue 159). It is not a security boundary.
- Tray, auto-update and Google sign-in cannot be exercised without a packaged app or a real OAuth client. Say so in the PR.
- `results.json`, `security-results.json` and `firefox-results.json` under `docs/screenshots/` are ignored. Do not commit them.
- Root `build` and `test` use `--if-present`: a missing script is skipped silently.
