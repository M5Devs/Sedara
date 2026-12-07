import type { RequestHandler } from '@sveltejs/kit';
import directory from '#lib/data/affiliates.json';
import { jsonResponse } from '#lib/server/http';

const CORS_HEADERS = {
  'access-control-allow-origin': '*',
  'access-control-allow-methods': 'GET, HEAD, OPTIONS'
};

export const GET: RequestHandler = async () =>
  jsonResponse(directory, {
    cacheSeconds: 3600,
    headers: CORS_HEADERS
  });

export const HEAD: RequestHandler = GET;

export const OPTIONS: RequestHandler = async () =>
  new Response(null, {
    status: 204,
    headers: CORS_HEADERS
  });
