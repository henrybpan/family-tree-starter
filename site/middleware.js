import { COOKIE, clean, signedIn, tokenFor } from './lib/auth.js';

// One shared family password in front of every file, images included.
export const config = { matcher: '/(.*)' };
const YEAR = 31536000;

const page = (message, status) => new Response(`<!doctype html><html lang="en"><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow"><title>Family site</title>
<style>body{margin:0;min-height:100vh;display:grid;place-items:center;background:#f8f7f4;color:#22221c;font:17px/1.5 Georgia,serif}
form{width:min(320px,85vw)}h1{font-weight:400;font-style:italic}label{display:block;margin-bottom:6px}
input,button{box-sizing:border-box;width:100%;padding:12px;font:inherit;border-radius:10px;border:1px solid #8d8b7d}
button{margin-top:10px;background:#22221c;color:#fff;cursor:pointer}p{color:#9a3412}</style>
<form method="post"><h1>Family site</h1><label for="p">Password</label>
<input id="p" name="password" type="password" autocomplete="current-password" required autofocus>
${message ? `<p role="alert">${message}</p>` : ''}<button>Open</button></form></html>`,
  { status, headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store', 'x-robots-tag': 'noindex, nofollow' } });

export default async function middleware(request) {
  const secret = clean(process.env.FAMILY_PASSWORD);
  if (!secret) return page('The site is not set up yet.', 503);
  const token = await tokenFor(secret), api = new URL(request.url).pathname.startsWith('/api/');
  if (await signedIn(request) && (api || request.method !== 'POST')) return;
  if (api) return Response.json({ error: 'Please open the site and enter the family password first.' }, { status: 401 });
  if (request.method !== 'POST') return page('', 401);
  let given = '';
  try { given = clean((await request.formData()).get('password')); } catch { return page('Please try again.', 400); }
  if (await tokenFor(given) !== token) return page('That password is not right.', 401);
  return new Response(null, { status: 303, headers: { location: '/', 'cache-control': 'no-store',
    'set-cookie': `${COOKIE}=${token}; Path=/; Max-Age=${YEAR}; HttpOnly; Secure; SameSite=Lax` } });
}
