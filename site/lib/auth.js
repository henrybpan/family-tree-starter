// The shared family password check, used by the gate and by the comments API.
export const COOKIE = 'family';
export const clean = text => String(text ?? '').trim().toLowerCase();
export const digest = async text => [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text)))]
  .map(b => b.toString(16).padStart(2, '0')).join('');
export const tokenFor = password => digest(`family-tree:${clean(password)}`);
export async function signedIn(request) {
  const secret = clean(process.env.FAMILY_PASSWORD);
  if (!secret) return false;
  return (request.headers.get('cookie') ?? '').split(/;\s*/).includes(`${COOKIE}=${await tokenFor(secret)}`);
}
