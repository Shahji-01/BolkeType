import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdir, mkdtemp, readFile, readdir, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import test from 'node:test';
import { publishedInstaller } from './published-installer.mjs';
import { cloudflareSupport } from './public-support.mjs';
const { Response } = globalThis;

test('Shahji payment pages match the verified INR amounts', () => {
  const env = {
    PAYMENT_ENV: 'production',
    SITE_PAYMENTS_CONFIRMED: 'true',
    SITE_SUPPORT_EMAIL: 'bolketype@shahji.dev',
  };
  assert.equal(cloudflareSupport({ ...env, SITE_PAYMENTS_CONFIRMED: 'false' }).razorpay, undefined);
  assert.equal(cloudflareSupport({ ...env, SITE_URL: 'https://example.org/' }).razorpay, undefined);
  assert.equal(cloudflareSupport({ ...env, PAYMENT_ENV: 'preview' }).razorpay, undefined);
  assert.equal(cloudflareSupport({ ...env, CF_PAGES_BRANCH: 'preview' }).razorpay, undefined);
  assert.deepEqual(cloudflareSupport(env).razorpay, {
    custom: 'https://rzp.io/rzp/dKaqphwZ',
    fixed: {
      71: 'https://rzp.io/rzp/y0dHZk3B',
      299: 'https://rzp.io/rzp/rIQraf2',
      499: 'https://rzp.io/rzp/PjEza86',
      1111: 'https://rzp.io/rzp/iMXx8hu',
    },
  });
});

test('Hosted contributions require explicit production approval and only expose public fields', () => {
  const env = {
    PAYMENT_ENV: 'production',
    SITE_SUPPORT_EMAIL: 'support@example.org',
    SITE_RAZORPAY_PAGE: 'https://rzp.io/rzp/custom',
    SITE_PAYMENTS_CONFIRMED: 'true',
    RAZORPAY_KEY_SECRET: 'fixture',
  };
  for (const amount of [71, 299, 499, 1111]) env['SITE_RAZORPAY_' + amount] = 'https://rzp.io/l/' + amount;
  assert.equal(cloudflareSupport({ ...env, PAYMENT_ENV: 'preview' }).razorpay, undefined);
  assert.equal(cloudflareSupport({ ...env, SITE_PAYMENTS_CONFIRMED: '' }).razorpay, undefined);
  assert.throws(() => cloudflareSupport({ ...env, SITE_RAZORPAY_PAGE: '' }));
  assert.throws(() => cloudflareSupport({ ...env, SITE_SUPPORT_EMAIL: '' }));
  assert.throws(() => cloudflareSupport({ ...env, SITE_RAZORPAY_71: env.SITE_RAZORPAY_PAGE }));
  assert.throws(() => cloudflareSupport({ ...env, SITE_RAZORPAY_PAGE: 'https://example.org' }));
  assert.deepEqual(cloudflareSupport(env), {
    sponsorApi: true,
    email: env.SITE_SUPPORT_EMAIL,
    razorpay: {
      custom: env.SITE_RAZORPAY_PAGE,
      fixed: {
        71: 'https://rzp.io/l/71',
        299: 'https://rzp.io/l/299',
        499: 'https://rzp.io/l/499',
        1111: 'https://rzp.io/l/1111',
      },
    },
  });
});

test('Cloudflare enables download only for a matching public installer and checksum', async () => {
  const version = '1.0.0';
  const name = 'BolKe-Type-Setup-1.0.0.exe';
  const digest = 'a'.repeat(64);
  const missing = () => new Response(null, { status: 404 });
  assert.equal(await publishedInstaller(version, missing), null);
  await assert.rejects(publishedInstaller(version, () => new Response(digest + '  other.exe')));
  const checksum = () => new Response(digest + '  ' + name + '\n');
  await assert.rejects(
    publishedInstaller(version, (_, options) => (options.method ? missing() : checksum())),
  );
  const result = await publishedInstaller(version, (url, options) => {
    if (url.endsWith('.sha256')) return checksum();
    assert.equal(options.method, 'HEAD');
    return new Response(null, { headers: { 'content-length': '1024' } });
  });
  assert.equal(result.digest, digest);
  assert.equal(result.bytes, 1024);
  assert.ok(result.url.endsWith('/v1.0.0/' + name));
});

test('Pages rejects previews, keeps the last good build and replaces obsolete files', async () => {
  await mkdir('.local', { recursive: true });
  const cwd = await mkdtemp(resolve('.local/pages-test-'));
  const site = join(cwd, 'release/website');
  const pages = join(cwd, 'release/pages');
  await mkdir(site, { recursive: true });
  await mkdir(pages);
  const previous = join(pages, 'old.vsix');
  await writeFile(previous, 'previous');
  await writeFile(join(cwd, 'package.json'), '{"version":"1.0.0"}');
  const env = { ...process.env, BOLKE_LOCAL_CHECKOUT: '', SITE_PAYMENTS_CONFIRMED: '', SITE_SIGNED: '' };
  const run = () =>
    spawnSync(process.execPath, [resolve('scripts/prepare-pages.mjs')], {
      cwd,
      env,
      encoding: 'utf8',
      windowsHide: true,
    });
  const setBuild = (options) =>
    writeFile(join(site, 'build.json'), JSON.stringify({ version: '1.0.0', preview: false, ...options }));
  await setBuild({ preview: true });
  assert.match(run().stderr, /without local preview/);
  await setBuild({ payments: true });
  assert.match(run().stderr, /live payment destination/);
  await setBuild({});
  const files = ['index.html', 'download.html', '404.html'];
  await writeFile(join(site, 'publish.json'), JSON.stringify(files));
  assert.notEqual(run().status, 0);
  assert.equal(await readFile(previous, 'utf8'), 'previous');
  for (const file of files)
    await writeFile(
      join(site, file),
      '<link rel="canonical" href="https://example.org/app/"><a href="BolKe-Type-Setup-1.0.0.exe">Unsigned preview</a>',
    );
  const result = run();
  assert.equal(result.status, 0, result.stderr);
  assert.deepEqual((await readdir(pages)).sort(), files.sort());
  const home = await readFile(join(pages, 'index.html'), 'utf8');
  assert.match(home, /releases\/download\/v1\.0\.0\/BolKe-Type-Setup-1\.0\.0\.exe/);
  assert.match(home, /Unsigned preview/);
});
