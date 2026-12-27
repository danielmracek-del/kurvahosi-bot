# Kurvahosi Guild Manager

Discord onboarding bot for the Kurvahosi WoW guild. The repository currently contains the local Node.js bot and a Cloudflare Workers migration entry point.

## Cloudflare Workers migration

The Worker receives Discord interactions over HTTPS, verifies their Ed25519 signatures, stores onboarding drafts and profiles in D1, and uses the Discord REST API for nicknames and roles. It does not keep a Gateway WebSocket open.

1. Create a D1 database named `kurvahosi-profiles` and put its database ID into `wrangler.jsonc`.
2. Apply the schema with `npm run worker:d1:migrate:remote`.
3. Add `DISCORD_TOKEN`, `DISCORD_PUBLIC_KEY`, and `DISCORD_APPLICATION_ID` as Worker secrets.
4. Deploy the Worker and set its URL as the Discord application's Interactions Endpoint URL.
5. Register slash commands from a machine that has the existing `.env`: `npm run deploy:commands`.

Detailed setup is in [docs/CLOUDFLARE-WORKERS.md](docs/CLOUDFLARE-WORKERS.md).

## Local bot

The existing local bot can still be started with `npm run dev`. Its `.env` and SQLite data are ignored by Git. Never commit bot tokens or paste them into chat.
