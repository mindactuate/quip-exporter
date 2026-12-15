const config = {
  // Quip does not allow CORS requests from the browser, so all requests go
  // through the Cloudflare worker in cloudflare_cors-proxy-2.js.
  proxyUrl: "https://old-rain-a483.mindactuate.workers.dev/?apiurl=",
  apiBase: "https://platform.quip.com/",
};

/** "1/users/current" -> proxied URL. The target URL is encoded so that its own query string survives. */
export function buildApiUrl(path) {
  return config.proxyUrl + encodeURIComponent(config.apiBase + path);
}

export default config;
