# FLUX

FLUX is a browser-style web interface with a small Cloudflare Worker backend. GitHub Pages hosts the static interface; the Worker fetches pages for display inside the embedded browser.

## Included files

- `index.html` — FLUX interface
- `config.js` — Worker URL setting
- `worker/index.js` — allowlisted fetch Worker
- `worker/wrangler.toml` — Wrangler deployment settings

## 1. Deploy the Worker

1. Create a Cloudflare account and open **Workers & Pages**.
2. Create a Worker named `flux-proxy-worker`.
3. Paste the contents of `worker/index.js` into the Worker editor, or deploy from the `worker` folder using Wrangler.
4. Make sure the Worker variable `ALLOWED_HOSTS` contains the public domains you intend to allow. The starter list is `example.com,wikipedia.org,developer.mozilla.org,google.com`. Comma-separate additional domains. A rule for `example.com` also permits its subdomains.
5. Deploy the Worker and copy its HTTPS `workers.dev` URL.

Optional CLI deployment from inside the `worker` folder:

```bash
npm install --global wrangler
npx wrangler login
npx wrangler deploy
```

## 2. Connect FLUX to the Worker

1. Open `config.js`.
2. Put your Worker HTTPS URL in the `workerUrl` value. For example:

```js
window.FLUX_CONFIG = {
  workerUrl: "https://flux-proxy-worker.your-subdomain.workers.dev"
};
```

3. Commit the change.

You can also paste the Worker URL into the **Worker Endpoint** field on the FLUX home page.

## 3. Publish with GitHub Pages

1. Open this repository's **Settings → Pages**.
2. Under **Build and deployment**, choose **Deploy from a branch**.
3. Select branch `main` and folder `/ (root)`, then save.
4. Open the Pages URL GitHub provides.

## Test

Try `https://example.com/`, `https://www.wikipedia.org/`, or `https://developer.mozilla.org/`.

## Important limitations and safety

This is a starter browser-like proxy, not a full browser. Some sites will not load or may appear incomplete because they require login cookies, POST forms, complex JavaScript/browser APIs, WebSockets, or resources that the proxy does not rewrite. Search may also be blocked by the target site. The starter Worker only supports GET and deliberately enforces a domain allowlist; it is not an unrestricted public proxy. Do not add private, local-network, or sensitive internal domains. Do not use it to evade school, workplace, or other network rules, and follow the websites' terms.
