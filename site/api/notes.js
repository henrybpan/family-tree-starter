// Family comments. Each one is a small private JSON file, with an optional photo beside it.
import { get, list, put } from '@vercel/blob';
import { signedIn } from '../lib/auth.js';

const ABOUT = /^[pa]\.[\w-]{1,40}$/, PHOTO = /^photos\/[\w.-]{1,90}\.jpg$/;
const MAX = { who: 60, text: 6000, name: 120 }, MAX_PHOTO = 3_000_000, RECENT = 40;
const reply = (body, status = 200) => Response.json(body, { status, headers: { 'cache-control': 'no-store' } });
const tidy = (value, max) => String(value ?? '').replace(/[\u0000-\u0008\u000b-\u001f]/g, '').trim().slice(0, max);
const readJson = async pathname => {
  const found = await get(pathname, { access: 'private' });
  return found?.stream ? new Response(found.stream).json() : null;
};

async function allBlobs(prefix) {
  const out = []; let cursor;
  do { const page = await list({ prefix, cursor, limit: 1000 }); out.push(...page.blobs); cursor = page.hasMore ? page.cursor : undefined; } while (cursor);
  return out;
}

export async function GET(request) {
  if (!await signedIn(request)) return reply({ error: 'Not signed in.' }, 401);
  const query = new URL(request.url).searchParams, photo = query.get('photo'), about = query.get('about');
  try {
    if (photo) {
      if (!PHOTO.test(photo)) return reply({ error: 'Unknown photo.' }, 400);
      const found = await get(photo, { access: 'private' });
      if (!found?.stream) return reply({ error: 'Unknown photo.' }, 404);
      return new Response(found.stream, { headers: { 'content-type': 'image/jpeg', 'cache-control': 'private, max-age=86400', 'x-content-type-options': 'nosniff' } });
    }
    if (about && !ABOUT.test(about)) return reply({ error: 'Unknown page.' }, 400);
    const blobs = (await allBlobs(about ? `notes/${about}/` : 'notes/')).sort((a, b) => new Date(b.uploadedAt) - new Date(a.uploadedAt));
    const notes = await Promise.all(blobs.slice(0, about ? 200 : RECENT).map(b => readJson(b.pathname).catch(() => null)));
    return reply({ notes: notes.filter(Boolean), total: blobs.length });
  } catch (error) { console.error('notes: read failed', error); return reply({ error: 'Comments could not be loaded.' }, 502); }
}

export async function POST(request) {
  if (!await signedIn(request)) return reply({ error: 'Not signed in.' }, 401);
  let body; try { body = await request.json(); } catch { return reply({ error: 'That could not be read. Please try again.' }, 400); }
  const about = String(body?.about ?? ''), who = tidy(body?.who, MAX.who), text = tidy(body?.text, MAX.text), name = tidy(body?.name, MAX.name);
  const face = Number.isInteger(body?.face) && body.face > 0 && body.face < 100 ? body.face : null;
  if (!ABOUT.test(about)) return reply({ error: 'Unknown page.' }, 400);
  if (!who) return reply({ error: 'Please add your name.' }, 400);
  if (!text && !body.photo && !(face && name)) return reply({ error: 'Please write something first.' }, 400);
  const at = new Date().toISOString(), id = `${at.replace(/[:.]/g, '-')}-${crypto.randomUUID().slice(0, 8)}`;
  try {
    let photo = null;
    if (body.photo) {
      const bytes = Buffer.from(String(body.photo).replace(/^data:image\/jpeg;base64,/, ''), 'base64');
      if (bytes.length > MAX_PHOTO || bytes[0] !== 0xff || bytes[1] !== 0xd8) return reply({ error: 'That photo could not be used. Please try a smaller JPG.' }, 400);
      photo = `photos/${about}-${id}.jpg`;
      await put(photo, bytes, { access: 'private', contentType: 'image/jpeg', addRandomSuffix: false });
    }
    const note = { id, about, who, text, at, ...(face ? { face, name } : {}), ...(photo ? { photo } : {}) };
    await put(`notes/${about}/${id}.json`, JSON.stringify(note), { access: 'private', contentType: 'application/json', addRandomSuffix: false });
    return reply({ note }, 201);
  } catch (error) { console.error('notes: write failed', error); return reply({ error: 'It did not save. Please try again in a minute.' }, 502); }
}
