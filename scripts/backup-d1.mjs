import { mkdir, writeFile } from 'node:fs/promises';
import { exportState } from '../src/lib/backup.js';
const accountId = process.env.CLOUDFLARE_ACCOUNT_ID;
const databaseId = process.env.CLOUDFLARE_D1_DATABASE_ID || 'e51af4c7-be9a-4ba2-a0e6-9c8c278615ba';
const apiToken = process.env.CLOUDFLARE_API_TOKEN;
if (!accountId || !apiToken) throw new Error('Set CLOUDFLARE_ACCOUNT_ID and CLOUDFLARE_API_TOKEN.');
const endpoint = `https://api.cloudflare.com/client/v4/accounts/${accountId}/d1/database/${databaseId}/export`;
async function api(body) {
  const response = await fetch(endpoint, { method: 'POST', headers: { Authorization: `Bearer ${apiToken}`, 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  const payload = await response.json();
  if (!response.ok || !payload.success) throw new Error(`D1 export API failed (${response.status}): ${(payload.errors || []).map(e => e.message).join('; ')}`);
  return payload;
}
let state = exportState(await api({ output_format: 'polling', dump_options: { compatibility: 'd1' } }));
for (let attempt = 0; !state.done && attempt < 40; attempt++) {
  await new Promise(resolve => setTimeout(resolve, Math.min(15000, 1500 * (attempt + 1))));
  state = exportState(await api({ output_format: 'polling', current_bookmark: state.bookmark }));
}
if (!state.done) throw new Error('D1 export did not finish within the allowed polling window.');
const download = await fetch(state.signedUrl);
if (!download.ok) throw new Error(`Could not download the D1 export (${download.status}).`);
const sql = new Uint8Array(await download.arrayBuffer());
if (!sql.length) throw new Error('D1 export was empty.');
await mkdir('backup', { recursive: true });
const date = new Date().toISOString().replaceAll(':', '-').replaceAll('.', '-');
const path = `backup/winnie-store-${date}.sql`;
await writeFile(path, sql, { mode: 0o600 });
console.log(`Created D1 backup: ${path} (${sql.length} bytes).`);