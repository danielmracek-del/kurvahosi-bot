# Cloudflare Workers setup

This migration uses Discord's Interactions Endpoint instead of a persistent Discord Gateway connection. Existing slash commands remain registered by `npm run deploy:commands`; the public key is used to validate incoming requests.

## 1. Create the D1 database

From the project directory, sign in to Wrangler and create the database:

```powershell
npx wrangler login
npm run worker:d1:create
```

Copy the `database_id` from Wrangler's output into `wrangler.jsonc`, replacing `REPLACE_WITH_D1_DATABASE_ID`. The ID is not a secret. Do not copy any bot token into this file.

## 2. Add Worker secrets

Use the Discord bot token, application's public key, and application ID:

```powershell
npx wrangler secret put DISCORD_TOKEN
npx wrangler secret put DISCORD_PUBLIC_KEY
npx wrangler secret put DISCORD_APPLICATION_ID
```

Wrangler prompts for each value without adding it to Git. The public key is in Discord Developer Portal → General Information. The bot token is in the Bot page; regenerate it if it was ever exposed.

## 3. Initialize D1 and deploy

```powershell
npm run worker:d1:migrate:remote
```

If you already have profiles, role links, or custom emoji links in the local SQLite database, export them before switching:

```powershell
npm run worker:export-sqlite
npx wrangler d1 execute kurvahosi-profiles --remote --file=data/d1-import.sql
```

The generated SQL stays under the ignored `data/` directory and is not committed to Git.

Then deploy the Worker:

```powershell
npm run worker:deploy
```

The resulting `workers.dev` URL becomes the Discord Developer Portal → General Information → Interactions Endpoint URL. Discord validates the URL with a signed PING request. Do not switch to the Worker until deployment succeeds and Discord accepts the endpoint.

## 4. Connect Cloudflare Builds to GitHub

In Cloudflare Workers & Pages, connect the `danielmracek-del/kurvahosi-bot` repository. The project name must match `kurvahosi-bot` in `wrangler.jsonc`. Build command can be `npm run build`; deploy command can be `npx wrangler deploy`. Cloudflare must have the three Worker secrets above and the D1 binding/database ID before production deployment.

## Existing local profiles

Local profiles are stored in the ignored `data/profiles.sqlite` file. The Worker does not read that file. Export existing profiles with `/exportprofiles` and keep that CSV as a backup before switching. Importing the existing profiles and role/icon mappings into D1 is a separate migration step.
