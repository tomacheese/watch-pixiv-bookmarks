# AGENTS.md

## Language

- Write all deliverables in English: commit messages, PR/Issue text, review comments, code comments and JSDoc, and documentation.
- Exceptions: end-user-facing Discord notification text, localized UI strings, quotations, technical identifiers, generated files, and external text.
- Error and log messages are in English and start with an emoji matching the existing ones (`🚨` error, `📸` illust, `📚` novel).

## Overview

Monitors the pixiv bookmarks of one user (illustrations and novels, public and private) and posts new ones to Discord, either through a bot token and channel or a webhook. Runs as a Docker container (TypeScript compiled with `tsc` and run with `node` in production, `tsx` only for development, managed with pnpm).

## Commands

```bash
pnpm install   # install dependencies
pnpm build     # compile with tsc (tsconfig.build.json, tests excluded) into dist/
pnpm start     # run once (node dist/main.js; run pnpm build first)
pnpm dev       # run with tsx watch
pnpm lint      # prettier --check, eslint, tsc
pnpm fix       # prettier --write and eslint --fix
pnpm test      # jest
```

The Dockerfile is multi-stage: the builder stage runs `pnpm run build`, a prod-deps stage runs `pnpm install --prod`, and the runner stage contains only the production `node_modules` and `dist` (no pnpm, no tsx, no typescript, no `src`).

## Architecture

- `src/main.ts`: fetches bookmarks through `@book000/pixivts`, builds Discord embeds and sends them with `@book000/node-utils` (`Logger`, `Discord`). Images are downloaded with the standard `fetch` (no axios).
- `src/notified.ts`: `Notified` class that persists notified item IDs as plain JSON (`data/notified.json`, or `NOTIFIED_FILE`).
- `entrypoint.sh`: Docker entrypoint that runs `node dist/main.js` directly in a loop (not `pnpm start`). It waits 5 minutes between runs; on exit code 10 (permanent pixiv token refresh failure, HTTP 400/401) it doubles the wait up to 1 hour. The exit code is propagated unchanged and is defined in `src/main.ts`; both must stay in sync.
- `@book000/node-utils` and `@book000/pixivts` are runtime `dependencies` and must stay out of `devDependencies`, because the runner image installs production dependencies only.
- The pnpm image tag in the `Dockerfile` must equal `packageManager` in `package.json` and the pnpm version in the devcontainer; `src/dockerfile-pnpm.test.ts` enforces it.
- `data/`: token file and notified list. Git-ignored. The token file path defaults to `/data/token.json` in Docker and `data/token.json` outside Docker. `PIXIV_AUTH_FILE` configures the path; the legacy `PIXIV_TOKEN_PATH` takes precedence when both are set.
- Environment variables: `PIXIV_USER_ID`, `DISCORD_TOKEN` + `DISCORD_CHANNEL_ID` or `DISCORD_WEBHOOK_URL`, `PIXIV_AUTH_FILE`, `PIXIV_TOKEN_PATH` (legacy), `NOTIFIED_FILE`.

## Conventions

- Commits follow Conventional Commits; branches follow Conventional Branch (`feat/...`, `fix/...`). Do not add commits to Renovate PRs.
- Prettier: no semicolons, single quotes, `printWidth` 80, es5 trailing commas, always-parenthesized arrow parameters. ESLint: `@book000/eslint-config`.
- Add JSDoc to functions and interfaces.
- Naming: variables and functions camelCase; classes and interfaces PascalCase.
- Never bypass type checking with `skipLibCheck: true`.
- Keep the 1 second wait between Discord sends (rate limiting).
- Keep the first-run behavior (`Notified.isFirst()`): record items as notified without sending.
- Always go through `Notified.isNotified` / `Notified.addNotified` to avoid duplicate notifications.
- pixiv API results are `Result` values (`isErr`); check them. A failed image `fetch` (`!res.ok`) must throw, not be swallowed.

## Security

- Never commit anything under `data/` or credentials from environment variables (pixiv tokens, Discord token, webhook URL).
- Never put pixiv refresh/access tokens or Discord credentials in logs or error messages.

## Testing

- Jest with `ts-jest`; tests match `**/*.test.ts`. Existing tests are `src/main.test.ts`, `src/notified.test.ts` and `src/dockerfile-pnpm.test.ts`.
- Add tests when changing or adding important logic such as notification decisions.
- Manual check: set `data/token.json` and a Discord destination, run `pnpm build` and then `pnpm start`, and confirm the notifications.
