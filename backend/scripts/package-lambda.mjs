import { execSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const zipPath = path.join(rootDir, 'lambda-deploy.zip');

if (fs.existsSync(zipPath)) {
  fs.rmSync(zipPath, { force: true });
}

console.log(
  '[FrostOps Package] Creating lambda-deploy.zip (dist/ + node_modules/ + package.json)...'
);

if (process.platform === 'win32') {
  // Windows 10/11 ships bsdtar (tar.exe) which creates POSIX forward-slash zip entries
  // compatible with AWS Lambda (Linux) and avoids PowerShell Compress-Archive progress issues.
  execSync('tar.exe -a -cf lambda-deploy.zip dist node_modules package.json', {
    cwd: rootDir,
    stdio: 'inherit',
  });
} else {
  execSync('zip -r -q lambda-deploy.zip dist node_modules package.json', {
    cwd: rootDir,
    stdio: 'inherit',
  });
}

const stats = fs.statSync(zipPath);
const sizeMb = (stats.size / (1024 * 1024)).toFixed(2);
console.log(`[FrostOps Package] Ready: ${zipPath} (${sizeMb} MB)`);

if (stats.size > 50 * 1024 * 1024) {
  console.warn(
    '[FrostOps Package] Note: Zip exceeds 50 MB direct upload limit — upload via Amazon S3 in Lambda Console.'
  );
}
