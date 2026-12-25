import { del, get, list } from '@vercel/blob';
import { access, mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';

const OUT = join(import.meta.dirname, '..', 'notes'), token = process.env.BLOB_READ_WRITE_TOKEN;
const exists = path => access(path).then(() => true, () => false);
if (!token) throw new Error('No storage key. Run: npx vercel login');
if (process.argv[2] === '--delete') { // sh pull-notes.sh --delete <comment id>
  const id = process.argv[3]; if (!id) throw new Error('Which comment id?');
  const hits = (await list({ token, limit: 1000 })).blobs.filter(b => b.pathname.includes(id));
  if (hits.length) await del(hits.map(b => b.url), { token });
  console.log(`Removed ${hits.length} file(s) from the site.`); process.exit(0);
}
let cursor, fresh = [];
do {
  const page = await list({ token, cursor, limit: 1000 });
  for (const blob of page.blobs) {
    const path = join(OUT, blob.pathname); if (await exists(path)) continue;
    const found = await get(blob.pathname, { access: 'private', token }); await mkdir(dirname(path), { recursive: true });
    await writeFile(path, Buffer.from(await new Response(found.stream).arrayBuffer())); fresh = [...fresh, path];
  }
  cursor = page.hasMore ? page.cursor : undefined;
} while (cursor);
const notes = await Promise.all(fresh.filter(p => p.endsWith('.json')).map(async p => JSON.parse(await readFile(p, 'utf8'))));
notes.sort((a, b) => a.at.localeCompare(b.at));
for (const n of notes) console.log(`\n${n.at.slice(0, 10)}  ${n.who}  on ${n.about}${n.face ? `, face ${n.face} = ${n.name}` : ''}${n.photo ? `  [photo: notes/${n.photo}]` : ''}\n  ${n.text}\n  id ${n.id}`);
console.log(`\n${notes.length} new comment(s). Everything is in ${OUT}`);
