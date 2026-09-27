const { test } = require('node:test');
const assert = require('node:assert/strict');
const sharp = require('sharp');
const { loader } = require('./load-ts.cjs');

test('valid image upload uses the Cloudinary adapter contract and returns its URL without a real upload', async () => {
  let uploads = 0;
  const route = loader({
    '@/lib/auth': { authOptions: {} },
    'next-auth': { getServerSession: async () => ({ user: { id: 'synthetic' } }) },
    '@/lib/rateLimit': { rateLimit: async () => ({ ok: true }) },
    cloudinary: { v2: { config() {}, uploader: { upload: async (uri, options) => {
      uploads++;
      assert.match(uri, /^data:image\/png;base64,/);
      assert.equal(options.folder, 'profile_pics');
      return { secure_url: 'https://res.cloudinary.com/synthetic/image.png' };
    } } } },
  })('src/app/api/upload/route.tsx');
  const image = await sharp({ create: { width: 2, height: 2, channels: 3, background: 'blue' } }).png().toBuffer();
  const body = new FormData(); body.set('file', new File([image], 'synthetic.png', { type: 'image/png' }));
  const response = await route.POST(new Request('http://127.0.0.1/api/upload', { method: 'POST', body }));
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), { url: 'https://res.cloudinary.com/synthetic/image.png' });
  assert.equal(uploads, 1);
});

test('Resend adapter detects both returned errors and thrown failures without real delivery', async () => {
  const before = process.env.VERCEL_ENV;
  let mode = 'success';
  const sent = [];
  const email = loader({ resend: { Resend: class { constructor() { this.emails = { send: async message => {
    sent.push(message);
    if (mode === 'throw') throw new Error('Synthetic network failure');
    return mode === 'error' ? { error: { message: 'Synthetic provider error' } } : { data: { id: 'synthetic' }, error: null };
  } }; } } } })('src/lib/email.ts');
  try {
    process.env.VERCEL_ENV = 'production';
    const message = { to: 'fixture@movievault.test', subject: 'Synthetic reset', html: '<p>Fixture</p>' };
    await email.sendEmail(message);
    assert.equal(sent[0].to, message.to);
    assert.equal(sent[0].from, 'notifications@mail.mldnq.com');
    mode = 'error'; await assert.rejects(email.sendEmail(message), /Email delivery failed/);
    mode = 'throw'; await assert.rejects(email.sendEmail(message), /Synthetic network failure/);
  } finally { if (before === undefined) delete process.env.VERCEL_ENV; else process.env.VERCEL_ENV = before; }
});
