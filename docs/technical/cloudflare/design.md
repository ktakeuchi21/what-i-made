# Moving What I Made to Cloudflare

## 1. Goal

Keep hosting within the free allowance for a small invited group and preserve access to every existing archive. The account billing review found minimal Amplify charges. Moving hosting alone is unlikely to materially reduce the AWS bill. Use the chosen stable workers.dev address without a paid upgrade or DNS change. Keep the existing invitation, voice, recipe and analytics services in AWS.

## 2. Rollout

Keep the [current app](../../../ARCHITECTURE.md) running. Reserve a stable workers.dev address by deploying the allowlisted PWA there first. In preview, the read-only sample runs locally and private access opens the existing app. Never forward a query string, fragment, token or archive to the other site.

Add the exact new root and admin callback and logout URLs to the existing Cognito client. Allow the new origin in HTTP API CORS alongside Amplify. Keep the same account subjects, invite-only policy and admin group. Verify both origins before enabling sign-in on the new site. Leave alternate deployment URLs out of the trusted set.

Use a separate release switch for each replacement of a metered API. The static site can run with the existing AWS APIs until a replacement passes real account tests. Preserve the established recipe fetch safeguards and analytics history. Check the bill again after a full month.

## 3. Private data and recovery

Browser storage belongs to one origin and browser profile. A cook who is moving saves a v2 file from the installed old app, installs the new app, signs in with the same email, and reviews the backup on that installation before recording anything. Only an empty destination accepts it. Compare counts, an image, an Idea and a repeated dish before switching. Drafts, credentials and pending analytics stay behind. Keep the original app installed. For rollback use the old install until the new one accepts writes. After that, keep both and back up both. There is no merge.

## 4. Checks

- INV-1. The demo never opens a private archive or calls assistance. No credential or backup enters the deploy bundle or response cache.
- INV-2. Third-party sign-in and every private route retain audience, scope and account restrictions. No wildcard return URLs.
- AC-1. The public app, sample, privacy and admin routes work from the packaged site with security headers and offline shell recovery. Preview sign-in goes only to the existing site.
- AC-2. Verify email code, sign-out, owner access and invitee denial on the new address before cutover. Verify old links in parallel.
- AC-3. Exercise export and restore on separate origins with synthetic photos and Ideas. Refuse a second restore. Check the installed iPhone before removing any installation.
- AC-4. For replacement services, check authorization, bounded use, timeouts, failure recovery, and output accuracy with synthetic inputs first. At quota, keep typed capture and saved records available.
