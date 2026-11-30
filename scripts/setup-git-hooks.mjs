import { existsSync } from 'node:fs';
import { execFileSync } from 'node:child_process';

if (existsSync('.git')) {
  try {
    execFileSync('git', ['config', 'core.hooksPath', '.githooks'], { stdio: 'ignore' });
  } catch {
    // Builds in exported source archives may not have a Git repository.
  }
}
