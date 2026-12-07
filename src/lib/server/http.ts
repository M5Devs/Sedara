const JSON_HEADERS = { 'content-type': 'application/json; charset=utf-8' };

type JsonOptions = {
  status?: number;
  cacheSeconds?: number;
  headers?: HeadersInit;
};

/** Framework-free JSON response helper (works on Workers and Node alike). */
export function jsonResponse(data: unknown, options: JsonOptions = {}): Response {
  const headers = new Headers(options.headers);
  headers.set('content-type', JSON_HEADERS['content-type']);
  headers.set(
    'cache-control',
    options.cacheSeconds && options.cacheSeconds > 0
      ? `public, max-age=${options.cacheSeconds}, stale-while-revalidate=${options.cacheSeconds * 5}`
      : 'no-store'
  );

  return new Response(JSON.stringify(data), {
    status: options.status ?? 200,
    headers
  });
}

export function errorResponse(message: string, status = 400, headers?: HeadersInit): Response {
  return jsonResponse({ error: message }, { status, headers });
}

/** Uses platform IP headers when present, then falls back to the adapter value. */
export function clientKey(request: Request, fallbackAddress: string): string {
  const forwarded = request.headers.get('x-forwarded-for')?.split(',')[0]?.trim();
  const address =
    request.headers.get('cf-connecting-ip')?.trim() || forwarded || fallbackAddress || 'unknown';

  return address.slice(0, 64);
}
