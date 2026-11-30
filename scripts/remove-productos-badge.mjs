import { readdir, readFile, writeFile, rm } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = process.cwd();
const badgeAsset = 'public/productos-badge.js';
const badgeScriptPattern = /<script\b(?=[^>]*\bsrc\s*=\s*(?:"[^"]*(?:productos-badge\.js|productos\.dev)[^"]*"|'[^']*(?:productos-badge\.js|productos\.dev)[^']*'))[^>]*>\s*<\/script\s*>/gi;

export function removeProductOsBadge(html) {
  return String(html).replace(badgeScriptPattern, '');
}

async function collectHtml(directory) {
  const files = [];
  if (!existsSync(directory)) return files;
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    const path = join(directory, entry.name);
    if (entry.isDirectory()) files.push(...await collectHtml(path));
    else if (entry.isFile() && path.toLowerCase().endsWith('.html')) files.push(path);
  }
  return files;
}

async function run() {
  const checkOnly = process.argv.includes('--check');
  const stage = process.argv.includes('--stage');
  const files = ['index.html', ...await collectHtml(join(root, 'public'))];
  const changed = [];
  for (const absolute of files) {
    const relative = absolute.slice(root.length + 1);
    const original = await readFile(absolute, 'utf8');
    const cleaned = removeProductOsBadge(original);
    if (cleaned !== original) {
      changed.push(relative);
      if (!checkOnly) await writeFile(absolute, cleaned, 'utf8');
    }
  }

  const assetPath = join(root, badgeAsset);
  const assetExists = existsSync(assetPath);
  if (assetExists) {
    changed.push(badgeAsset);
    if (!checkOnly) await rm(assetPath, { force: true });
  }

  if (checkOnly && changed.length) {
    throw new Error(`ProductOS badge injection detected in: ${[...new Set(changed)].join(', ')}`);
  }
  if (stage && changed.length) {
    const stageable = [...new Set(changed)].filter(path => path !== badgeAsset);
    if (stageable.length) execFileSync('git', ['add', '--', ...stageable], { cwd: root, stdio: 'inherit' });
    // Stage the removal too when the ignored badge file was ever tracked.
    try {
      execFileSync('git', ['ls-files', '--error-unmatch', badgeAsset], { cwd: root, stdio: 'ignore' });
      execFileSync('git', ['add', '-u', '--', badgeAsset], { cwd: root, stdio: 'inherit' });
    } catch { /* The generated badge asset is normally ignored and untracked. */ }
  }
  if (changed.length && !checkOnly) console.log(`Removed ProductOS badge injection from ${[...new Set(changed)].length} item(s).`);
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  run().catch(error => { console.error(error.message); process.exitCode = 1; });
}
