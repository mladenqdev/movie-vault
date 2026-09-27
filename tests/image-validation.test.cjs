const { test } = require('node:test');
const assert = require('node:assert/strict');
const sharp = require('sharp');
const { loader } = require('./load-ts.cjs');
const { validateImage } = loader()('src/lib/validation/image.ts');
test('upload validates actual image format, compressed pixels and pixel budget', async () => {
  const png = await sharp({ create: { width: 16, height: 16, channels: 3, background: 'red' } }).png().toBuffer();
  await validateImage(png, 'image/png');
  await assert.rejects(validateImage(png, 'image/jpeg'), error => error.status === 400);
  await assert.rejects(validateImage(Buffer.from('<svg onload="alert(1)"></svg>'), 'image/png'), error => error.status === 400);
  await assert.rejects(validateImage(png.subarray(0, 40), 'image/png'), error => error.status === 400);
  const large = await sharp({ create: { width: 4001, height: 4000, channels: 3, background: 'blue' } }).png().toBuffer();
  await assert.rejects(validateImage(large, 'image/png'), error => error.status === 400);
});
