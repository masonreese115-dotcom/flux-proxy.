# FLUX

FLUX is a browser-style web interface with a small Cloudflare Worker backend. GitHub Pages hosts the static interface; the Worker fetches pages from domains you explicitly allow.

## Included files

- `index.html` — FLUX interface
- `config.js` — Worker URL setting
- `.github/workflows/pages.yml` — automatic GitHub Pages deployment workflow
- `worker/index.js` — allowlisted fetch Worker
- `worker/wrangler.toml` — Worker deployment settings

## 1. Turn on GitHub Pages

The Pages deployment workflow is already in the repository.

1. Open this repository's **Settings → Pages**.
2. Under **Build and deployment**, set **Source** to **GitHub Actions**.
3. Open the **Actions** tab and select **Publish FLUX to GitHub Pages**.
4. Choose **Run workflow** on branch `main` if it did not run successfully after Pages was enabled.

The workflow publishes `index.html` and `config.js` automatically whenever you push to `main`. GitHub Pages is available for public repositories on GitHub Free.

## 2. Deploy the Worker with Cloudflare

You can connect the repository to Cloudflare so future pushes deploy the Worker automatically.

1. Sign in to Cloudflare and open **Workers & Pages**.
2. Choose **Create application → GitHub** and authorize Cloudflare's GitHub access when asked.
3. Select this repository and branch `main`.
4. Set the Worker name to `flux-proxy-worker` (it must match `name` in `worker/wrangler.toml`).
5. Set the **Root directory** to `worker`.
6. Leave **Build command** blank. Use the default deploy command `npx wrangler deploy`.
7. Select **Save and Deploy**.

Cloudflare should create a `workers.dev` URL after the first deployment. The Worker only serves domains listed in `ALLOWED_HOSTS`.

### Allowed domains

The initial list in `worker/wrangler.toml` is:

`example.com,wikipedia.org,developer.mozilla.org,google.com`

To add a public domain, edit `ALLOWED_HOSTS` in `worker/wrangler.toml` and commit the change. A rule for `example.com` also permits its subdomains. Keep this allowlist enabled. Never add private, local-network, or sensitive internal domains.

## 3. Connect the site to the Worker

1. Open `config.js`.
2. Replace the empty `workerUrl` value with your Cloudflare Worker HTTPS URL. For example:

```js
window.FLUX_CONFIG = {
  workerUrl: "https://flux-proxy-worker.your-subdomain.workers.dev"
};
```

3. Commit the change. GitHub Pages will publish the update automatically.

You can alternatively paste the Worker URL into the **Worker Endpoint** field on the FLUX home page for the current browser session.

## Important limitations and safety

This is a basic browser-style project, not a full replacement for Chrome. Some websites will not load or may appear incomplete because they require logins, cookies, POST forms, complex JavaScript/browser APIs, WebSockets, or resources that the proxy does not rewrite. The Worker supports GET requests only and deliberately enforces a domain allowlist; it is not an unrestricted public proxy. Use it only for sites you are allowed to access, and follow the websites' terms and your network's rules.
