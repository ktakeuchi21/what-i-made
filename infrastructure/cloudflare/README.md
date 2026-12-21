# What I Made on Cloudflare

The [app](https://what-i-made.kai-takeuchi21.workers.dev/), [sample](https://what-i-made.kai-takeuchi21.workers.dev/?demo=1), [privacy page](https://what-i-made.kai-takeuchi21.workers.dev/privacy/) and [owner dashboard](https://what-i-made.kai-takeuchi21.workers.dev/admin/) use Workers Static Assets. The original Amplify site remains available. Both use the same invitation list and protected AWS services.

## Moving an iPhone archive

1. Keep the old Home Screen icon. Open the installation that already shows your photos. Finish any Idea drafts you want to keep. In **Year → Backup & storage**, note the totals, tap **Create backup**, choose **Save to Files** and check that the JSON file exists. It contains personal photos and notes. Keep it private.
2. Open [the Cloudflare address](https://what-i-made.kai-takeuchi21.workers.dev/) in Safari. Use **Share → Add to Home Screen**. Give this icon a distinct name while both are installed.
3. Launch the new icon and use the same invited email. An empty archive here is expected. Select **Restore from Files → Choose backup file**, choose the backup, check the date and totals, then tap **Restore backup** and **View restored archive**. Use that installation for the restore even if you tested the website in Safari.
4. Compare the counts in Backup & storage. Open a photo, a repeated dish and a saved Idea. Launch offline once before relying on the new installation. Keep the old installation and file until everything checks out.

Each person does this separately. Sign-in identifies an account but never retrieves its archive. Credentials, preferences, unfinished drafts and pending activity are excluded from exports. If you already saved something at the new address, stop and back up both copies. There is no merge. Never erase either copy to troubleshoot a login or a missing photo.

## Release procedure

Run from the repository root using Node 22 or newer and Wrangler 4. The stable Worker is `what-i-made`. No DNS, paid plan or new pool is needed. Only publish an allowlisted package. Keep AWS configuration values in the existing stack. The variables below are its public outputs.

1. Confirm the signed-in Cloudflare account and existing Worker with `wrangler whoami` and `wrangler deployments list --name what-i-made`. Check the [stack](../invitation-access/README.md) in us-east-2. Preserve its original parameters, including `WorkersOrigin=https://what-i-made.kai-takeuchi21.workers.dev`. Removing that value disables Cloudflare callbacks and API access. Review any changes using a change set. Never replace the user pool or client.
2. Check that login and logout permit the root and `/admin/` paths on both HTTPS origins. Verify the HTTP API returns the exact requesting origin on an authorized preflight, no origin for unrelated hosts and 401 for unauthenticated service calls. Check the processed API CORS object. Keep the conditional inside the allowed-origin list.
3. Build in a new directory. The packager intentionally refuses to overwrite a release. Use the same output path for the dry run and deployment.

```sh
node --test infrastructure/cloudflare/*.test.mjs infrastructure/invitation-access/*.test.mjs
mkdir -p output
site="output/wim-$(date +%Y%m%d-%H%M%S)"
node infrastructure/cloudflare/package.mjs --mode account --output "$site" \
  --auth-domain "$ManagedLoginDomain" --client-id "$WebClientId" \
  --api-base-url "$ApiBaseUrl" --aws-region "$AwsRegion"
wrangler deploy --config infrastructure/cloudflare/wrangler.jsonc --assets "$site" --dry-run
wrangler dev --config infrastructure/cloudflare/wrangler.jsonc --assets "$site" --local
```

4. With Chrome installed and the `playwright` package available to Node, run `node infrastructure/cloudflare/browser-check.cjs 8787` in another terminal. Substitute the port printed by Wrangler. The check uses temporary profiles and two local origins to exercise the sample, offline reload, privacy, admin return address, the restore shortcut during capture, corrupt-file rejection, exact restore, account isolation and duplicate prevention. It never needs a real login.
5. Stop the local server, then deploy with `wrangler deploy --config infrastructure/cloudflare/wrangler.jsonc --assets "$site"`. Verify the stable URL, security headers, root and admin login redirects, a real invited session and sign-out. Use synthetic archives for restore testing. Confirm the old app still opens.
6. Record the version ID. Roll back to an account-enabled version on this same Worker if needed. An earlier preview built with `--mode preview` routes private access back to the old site. A hosting rollback cannot move local data between addresses. Keep both releases accessible while anyone still relies on the original installation.
