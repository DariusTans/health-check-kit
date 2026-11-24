// Items #7, #16, #19, #20, #21, #22, #24: project files and config.
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { finding, result, matches, isIgnored, isEnvFile } from '../util.mjs';
import { readPackage } from '../profile.mjs';

const LOCKFILES = ['package-lock.json', 'pnpm-lock.yaml', 'yarn.lock', 'bun.lockb', 'bun.lock'];
const MONITORING = /^(@sentry\/|posthog|@highlight-run\/|@bugsnag\/|logrocket|@datadog\/|@axiomhq\/|@logtail\/|@vercel\/otel)/;

function listEnvFiles(root) {
  try {
    return fs.readdirSync(root).filter((n) => isEnvFile(n));
  } catch { return []; }
}

function isTracked(root, rel) {
  try {
    return execFileSync('git', ['-C', root, 'ls-files', '--', rel], { stdio: 'pipe' }).toString().trim() !== '';
  } catch { return false; }
}

export function run(ctx) {
  const { root, files, profile } = ctx;
  const exists = (p) => fs.existsSync(path.join(root, p));
  const pkg = readPackage(root) ?? {};
  const deps = { ...(pkg.dependencies ?? {}), ...(pkg.devDependencies ?? {}) };
  const out = [];

  // #7
  const f7 = [];
  for (const rel of listEnvFiles(root)) {
    const exposed = profile.isGit ? isTracked(root, rel) || !isIgnored(root, rel, true) : !isIgnored(root, rel, false);
    if (exposed) f7.push(finding(rel, 0, rel, profile.isGit && isTracked(root, rel) ? 'ไฟล์ env ถูก commit เข้า git แล้ว' : 'ไฟล์ env ไม่อยู่ใน .gitignore อาจถูก commit'));
  }
  if (f7.length) out.push({ id: 7, status: 'fail', findings: f7 });
  else if (!isIgnored(root, '.env', profile.isGit) || !isIgnored(root, '.env.local', profile.isGit)) {
    out.push({ id: 7, status: 'warn', findings: [finding('.gitignore', 0, '.gitignore', 'ยังไม่มี .env ใน .gitignore ถ้าสร้างไฟล์ env ภายหลังอาจหลุดเข้า git')] });
  } else out.push({ id: 7, status: 'pass', findings: [] });

  // #16
  const hasPrivacy = files.some((f) => /privacy|นโยบาย/i.test(f.rel) || /นโยบายความเป็นส่วนตัว|privacy policy/i.test(f.text));
  out.push(result(16, hasPrivacy ? [] : [finding(null, 0, '-', 'ไม่พบหน้า privacy policy (PDPA กำหนดให้แจ้งการเก็บข้อมูล)')]));

  // #19
  const hasBackup = files.some((f) => /^\.github\/workflows\/.+\.ya?ml$/.test(f.rel) && /pg_dump|supabase\s+db\s+dump|backup/i.test(f.text));
  out.push(result(19, hasBackup ? [] : [finding(null, 0, '-', 'ไม่พบ backup อัตโนมัติในโค้ด (Supabase Free ไม่มี backup ให้ ต้องตั้งเองหรือใช้ Pro)')], 'warn'));

  // #20
  const f20 = [];
  const locks = LOCKFILES.filter(exists);
  if (locks.length > 1) f20.push(finding(locks.join(', '), 0, locks.join(', '), 'มี lockfile หลายตัว เครื่องอื่น build แล้วได้ dependency ไม่ตรงกัน'));
  if (!pkg.engines?.node && !exists('.nvmrc') && !exists('.node-version')) f20.push(finding('package.json', 0, 'engines', 'ไม่ได้ระบุเวอร์ชัน Node (engines/.nvmrc)'));
  out.push(result(20, f20, 'warn'));

  // #21
  const f21 = [];
  for (const f of files) {
    if (isEnvFile(f.rel) || /\.(md|mdx|txt|sql)$/.test(f.rel)) continue;
    for (const { m, line } of matches(f, /https:\/\/[a-z0-9]{15,25}\.supabase\.co/g)) {
      f21.push(finding(f.rel, line, m[0].slice(0, 12) + '****', 'hardcode Supabase URL ในโค้ด ทำให้แยก dev/prod ไม่ได้'));
      break;
    }
  }
  const hardcoded = f21.length > 0;
  if (!exists('.env.example') && !exists('.env.sample')) f21.push(finding(null, 0, '-', 'ไม่มี .env.example บอกว่าต้องตั้งค่าอะไรบ้างตอน deploy'));
  out.push({ id: 21, status: hardcoded ? 'fail' : f21.length ? 'warn' : 'pass', findings: f21 });

  // #22
  const f22 = [];
  if (profile.framework.startsWith('next')) {
    const appDir = exists('src/app') ? 'src/app' : 'app';
    const hasFile = (name) => files.some((f) => new RegExp(`^(${appDir}/${name}|pages/(_error|${name === 'not-found' ? '404' : '500'}))\\.[jt]sx?$`).test(f.rel));
    if (!hasFile('error')) f22.push(finding(null, 0, '-', 'ไม่มีหน้า error.tsx ผู้ใช้จะเห็นหน้าพังเมื่อเกิดข้อผิดพลาด'));
    if (!hasFile('not-found')) f22.push(finding(null, 0, '-', 'ไม่มีหน้า not-found.tsx'));
  }
  const headerConfig = files.some((f) => (/^next\.config\./.test(f.rel) && /headers\s*\(/.test(f.text)) || (/^(vercel\.json|netlify\.toml|public\/_headers|middleware\.[jt]s|src\/middleware\.[jt]s)$/.test(f.rel) && /headers|Content-Security-Policy|X-Frame-Options/i.test(f.text)));
  if (!headerConfig) f22.push(finding(null, 0, '-', 'ไม่ได้ตั้ง security headers (CSP, X-Frame-Options ฯลฯ)'));
  out.push(result(22, f22, 'warn'));

  // #24
  const hasMonitoring = Object.keys(deps).some((d) => MONITORING.test(d));
  out.push(result(24, hasMonitoring ? [] : [finding('package.json', 0, '-', 'ไม่มี error tracking/monitoring ระบบพังแล้วจะไม่รู้ตัว')], 'warn'));

  return out;
}
