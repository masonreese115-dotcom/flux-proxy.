const REDIRECTS = new Set([301, 302, 303, 307, 308]);
const MAX_REDIRECTS = 5;

function cors() {
  return {
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Methods": "GET, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type"
  };
}

function blockedHost(hostname) {
  const host = hostname.toLowerCase().replace(/^\[|\]$/g, "");
  return host === "localhost" || host.endsWith(".localhost") || host.endsWith(".local") ||
    host === "::1" || host.startsWith("fc") || host.startsWith("fd") || host.startsWith("fe80:") ||
    host === "0.0.0.0" || host === "127.0.0.1" || host.startsWith("10.") ||
    host.startsWith("192.168.") || host.startsWith("169.254.") ||
    /^172\.(1[6-9]|2\d|3[01])\./.test(host) ||
    /^\d{1,3}(\.\d{1,3}){3}$/.test(host);
}

function isAllowed(url, env) {
  if (!["http:", "https:"].includes(url.protocol) || url.username || url.password || blockedHost(url.hostname)) return false;
  const rules = (env.ALLOWED_HOSTS || "example.com,wikipedia.org,developer.mozilla.org,google.com")
    .split(",").map(x => x.trim().toLowerCase()).filter(Boolean);
  const host = url.hostname.toLowerCase();
  return rules.some(rule => host === rule || host.endsWith("." + rule));
}

function errorPage(title, message, status = 400) {
  const safeTitle = title.replace(/[&<>"']/g, "");
  const safeMessage = message.replace(/[&<>"']/g, "");
  const html = "<!doctype html><html><head><meta charset=\"utf-8\"><meta name=\"viewport\" content=\"width=device-width\"><title>" +
    safeTitle + "</title><style>body{font:15px system-ui;padding:40px;max-width:680px;margin:auto;color:#20243a}h1{font-size:25px}p{line-height:1.6;color:#525a70}</style></head><body><h1>" +
    safeTitle + "</h1><p>" + safeMessage + "</p></body></html>";
  return new Response(html, {status, headers:{...cors(),"Content-Type":"text/html; charset=utf-8","Cache-Control":"no-store","X-Content-Type-Options":"nosniff"}});
}

function injectedScript() {
  return "<script>\\n(() => {\\n" +
    "  document.addEventListener('click', event => {\\n" +
    "    const link = event.target && event.target.closest ? event.target.closest('a[href]') : null;\\n" +
    "    if (!link || event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;\\n" +
    "    let destination;\\n" +
    "    try { destination = new URL(link.href, document.baseURI); } catch (_) { return; }\\n" +
    "    if (!['http:', 'https:'].includes(destination.protocol)) return;\\n" +
    "    event.preventDefault();\\n" +
    "    const next = new URL(window.location.href);\\n" +
    "    next.searchParams.set('url', destination.href);\\n" +
    "    window.location.href = next.toString();\\n" +
    "  }, true);\\n" +
    "  document.addEventListener('submit', event => {\\n" +
    "    const form = event.target;\\n" +
    "    if (!(form instanceof HTMLFormElement) || (form.method || 'get').toLowerCase() !== 'get') return;\\n" +
    "    event.preventDefault();\\n" +
    "    const destination = new URL(form.action || document.baseURI, document.baseURI);\\n" +
    "    for (const [key, value] of new FormData(form).entries()) { if (typeof value === 'string') destination.searchParams.append(key, value); }\\n" +
    "    const next = new URL(window.location.href);\\n" +
    "    next.searchParams.set('url', destination.href);\\n" +
    "    window.location.href = next.toString();\\n" +
    "  }, true);\\n" +
    "})();\\n</script>";
}

function rewriteHtml(html, targetUrl) {
  const escaped = targetUrl.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");
  const base = "<base href=\"" + escaped + "\">";
  const init = "<script>try{window.parent.postMessage({type:'flux:navigate',url:" +
    JSON.stringify(targetUrl).replace(/</g, "\\u003c") + "},'*')}catch(e){}</script>";
  const injected = base + init + injectedScript();
  html = html.replace(/<meta\s+[^>]*http-equiv\s*=\s*["']?content-security-policy[^>]*>/ig, "");
  if (/<head\b[^>]*>/i.test(html)) return html.replace(/<head\b[^>]*>/i, head => head + injected);
  return "<!doctype html><html><head>" + injected + "</head><body>" + html + "</body></html>";
}

async function fetchChecked(url, env) {
  let current = new URL(url);
  for (let n = 0; n <= MAX_REDIRECTS; n++) {
    if (!isAllowed(current, env)) throw new Error("That destination is not on this FLUX Worker allowlist.");
    const response = await fetch(current.toString(), {
      method: "GET",
      redirect: "manual",
      headers: {
        "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
        "User-Agent": "Mozilla/5.0 (compatible; FLUXBrowser/1.0)"
      }
    });
    if (![301,302,303,307,308].includes(response.status)) return {response, finalUrl:current};
    const location = response.headers.get("Location");
    if (!location) return {response, finalUrl:current};
    if (n === MAX_REDIRECTS) throw new Error("Too many redirects.");
    current = new URL(location, current);
  }
  throw new Error("Too many redirects.");
}

export default {
  async fetch(request, env) {
    if (request.method === "OPTIONS") return new Response(null, {headers:cors()});
    if (request.method !== "GET") return errorPage("Method not supported", "FLUX currently supports GET requests only.", 405);
    const incoming = new URL(request.url);
    const raw = incoming.searchParams.get("url");
    if (!raw) return errorPage("FLUX Worker online", "Connect this Worker in FLUX and open an allowed website.", 200);
    let target;
    try { target = new URL(raw); } catch { return errorPage("Invalid address", "Use a complete http:// or https:// address."); }
    if (!isAllowed(target, env)) return errorPage("Site not allowed", "The domain " + target.hostname + " is not on this FLUX Worker's allowlist.", 403);
    try {
      const result = await fetchChecked(target, env);
      const response = result.response;
      const finalUrl = result.finalUrl;
      const contentType = response.headers.get("Content-Type") || "application/octet-stream";
      const headers = new Headers(cors());
      headers.set("Content-Type", contentType);
      headers.set("Cache-Control", "no-store");
      headers.set("X-Content-Type-Options", "nosniff");
      headers.set("Referrer-Policy", "no-referrer");
      if (/text\/html|application\/xhtml\+xml/i.test(contentType)) {
        const html = rewriteHtml(await response.text(), finalUrl.toString());
        return new Response(html, {status:response.status, headers});
      }
      return new Response(response.body, {status:response.status, headers});
    } catch (error) {
      return errorPage("Could not load this page", String(error && error.message || "The request failed."), 502);
    }
  }
};
