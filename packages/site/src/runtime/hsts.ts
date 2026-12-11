// HSTS: browsers that have seen the site over HTTPS use HTTPS for it from then on, so nobody on
// the way can downgrade a visit to plain HTTP. Sent by the site Worker on every HTTPS response
// (the router adds no headers, and it sees platform and custom hostnames alike). Per hostname,
// without includeSubDomains or preload: a customer's other subdomains are none of the site's
// business. Not on localhost, so local development is unaffected.
export const HSTS = 'max-age=31536000';

export function withHsts(request: Request, response: Response): Response {
  if (response.status === 101 || response.headers.has('Strict-Transport-Security')) return response;
  let url: URL;
  try {
    url = new URL(request.url);
  } catch {
    return response;
  }
  if (url.protocol !== 'https:' || url.hostname === 'localhost' || url.hostname === '127.0.0.1')
    return response;
  const headers = new Headers(response.headers);
  headers.set('Strict-Transport-Security', HSTS);
  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers,
  });
}
