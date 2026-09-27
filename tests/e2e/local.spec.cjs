const { test, expect } = require('@playwright/test');
const { randomUUID } = require('node:crypto');
const { PrismaClient } = require('@prisma/client');
const bcrypt = require('bcrypt');
const { assertLocalEnvironment } = require('../../scripts/local-env.cjs');
assertLocalEnvironment(process.env);
const db = new PrismaClient();
const password = 'LocalBrowser123!';
let users, room, list;

test.beforeEach(async () => {
  const prefix = randomUUID();
  users = await Promise.all(['owner', 'guest'].map(async name => db.user.create({ data: { email: `${prefix}-${name}@movievault.test`, username: `e2e-${name}`, hashedPassword: await bcrypt.hash(password, 10) } })));
  room = await db.watchroom.create({ data: { title: `Browser room ${prefix}`, creatorId: users[0].id, members: { create: [{ userId: users[0].id, accepted: true }, { userId: users[1].id, accepted: false }] } } });
  list = await db.watchlist.create({ data: { title: `Browser list ${prefix}`, lastUpdated: new Date(), userId: users[0].id, mediaItems: { create: [{ mediaType: 'movie', tmdbId: '123', title: 'Synthetic movie', posterPath: '' }, { mediaType: 'tv', tmdbId: '123', title: 'Synthetic series', posterPath: '' }] } } });
});
test.afterEach(async () => {
  if (!users) return;
  const ids = users.map(user => user.id);
  await db.discussionMessage.deleteMany({ where: { userId: { in: ids } } });
  await db.watchroom.deleteMany({ where: { id: room.id } });
  await db.watchlist.deleteMany({ where: { id: list.id } });
  await db.user.deleteMany({ where: { id: { in: ids } } });
});
test.afterAll(() => db.$disconnect());

async function prepare(context) {
  await context.route('**/*', route => {
    const url = new URL(route.request().url());
    if (url.hostname !== '127.0.0.1' || !['3001', '55321'].includes(url.port)) return route.abort();
    if (url.pathname.startsWith('/api/tmdb/')) return route.fulfill({ json: { results: [] } });
    if (url.pathname.startsWith('/api/media/')) return route.fulfill({ json: { id: '123', tmdbId: '123', title: 'Synthetic movie', media_type: 'movie', genres: [], ratings: [] } });
    return route.continue();
  });
}
async function login(page, user, destination, pass = password) {
  await page.goto(`/login?callbackUrl=${encodeURIComponent(destination)}`);
  await page.getByLabel('Email', { exact: true }).fill(user.email);
  await page.getByLabel('Password', { exact: true }).fill(pass);
  await page.locator('button[type=submit]').click();
  await expect(page).toHaveURL(new RegExp(destination.replaceAll('/', '\\/') + '$'));
}
async function send(page, content) {
  await page.getByPlaceholder('Write a message...').fill(content);
  await page.getByRole('button', { name: 'Send', exact: true }).click();
  await expect(page.getByText(content, { exact: true })).toBeVisible();
}

test('two browser sessions enforce invitation, recover offline messages, and revoke access', async ({ browser }) => {
  const owner = await browser.newContext(), guest = await browser.newContext();
  await prepare(owner); await prepare(guest);
  const a = await owner.newPage(), b = await guest.newPage();
  const failures = [];
  let invalidations = 0;
  b.on('websocket', socket => socket.on('framereceived', frame => { if (String(frame.payload).includes('invalidate')) invalidations++; }));
  a.on('pageerror', error => failures.push(error.message)); b.on('pageerror', error => failures.push(error.message));
  try {
    await login(a, users[0], `/watchrooms/${room.id}`);
    await login(b, users[1], `/watchrooms/${room.id}`);
    await expect(b.getByPlaceholder('Write a message...')).toHaveCount(0);
    expect((await guest.request.get(`/api/watchrooms/${room.id}/messages`)).status()).toBe(403);
    await b.getByRole('button', { name: 'Join room', exact: true }).click();
    await expect(b.getByPlaceholder('Write a message...')).toBeVisible();
    await a.getByPlaceholder('Write a message...').fill('Typing test');
    await expect(b.getByText('e2e-owner is typing…', { exact: true })).toBeVisible();
    await send(a, 'Browser live message');
    await expect.poll(() => invalidations).toBeGreaterThan(0);
    await expect(b.getByText('Browser live message', { exact: true })).toBeVisible({ timeout: 15000 });
    await guest.setOffline(true);
    const time = new Date();
    await db.watchroomMessage.createMany({ data: Array.from({ length: 65 }, (_, index) => ({ watchroomId: room.id, userId: users[0].id, content: `Offline message ${String(index).padStart(2, '0')}`, createdAt: time })) });
    await guest.setOffline(false);
    await b.evaluate(() => window.dispatchEvent(new Event('focus')));
    await expect(b.getByText('Offline message 00', { exact: true })).toBeVisible({ timeout: 20000 });
    await expect(b.getByText('Offline message 64', { exact: true })).toBeVisible();
    await expect(b.getByText(/^Offline message \d{2}$/)).toHaveCount(65);
    await b.screenshot({ path: 'test-results/watchroom-recovered.png', fullPage: true });
    await a.getByRole('button', { name: 'Remove e2e-guest', exact: true }).click();
    await expect(b.getByText('Watchroom not found, or you are not a watcher in it.')).toBeVisible({ timeout: 15000 });
    expect((await guest.request.get(`/api/watchrooms/${room.id}/messages`)).status()).toBe(403);
    expect(failures).toEqual([]);
  } finally { await owner.close(); await guest.close(); }
});

test('mobile watchlist deletion keeps TV with same TMDB id and does not navigate to detail', async ({ browser }) => {
  const context = await browser.newContext({ viewport: { width: 360, height: 800 } });
  await prepare(context);
  const page = await context.newPage();
  try {
    await login(page, users[0], `/watchlists/${list.id}`);
    await expect(page.getByText('Synthetic movie', { exact: true })).toBeVisible();
    await page.getByRole('button', { name: 'Delete', exact: true }).first().click();
    await page.getByRole('dialog').getByRole('button', { name: 'Remove', exact: true }).click();
    await expect(page.getByText('Synthetic movie', { exact: true })).toHaveCount(0);
    await expect(page.getByText('Synthetic series', { exact: true })).toBeVisible();
    await expect(page).toHaveURL(new RegExp(`/watchlists/${list.id}$`));
    const remaining = await db.watchlistMedia.findMany({ where: { watchlistId: list.id } });
    expect(remaining.map(item => item.mediaType)).toEqual(['tv']);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    await page.screenshot({ path: 'test-results/mobile-watchlist.png', fullPage: true });
  } finally { await context.close(); }
});

test('browser reset via local Mailpit revokes the old session and token is single-use', async ({ browser }) => {
  const signedIn = await browser.newContext(), resetContext = await browser.newContext();
  await prepare(signedIn); await prepare(resetContext);
  const old = await signedIn.newPage(), page = await resetContext.newPage();
  try {
    await login(old, users[0], `/watchrooms/${room.id}`);
    await page.goto('/forgot-password');
    await page.getByLabel('Email', { exact: true }).fill(users[0].email);
    const delivered = page.waitForResponse(response => response.url().endsWith('/api/forgot-password') && response.request().method() === 'POST');
    await page.locator('button[type=submit]').click();
    expect((await delivered).status()).toBe(200);
    const mailbox = await (await fetch(`http://127.0.0.1:55324/api/v1/search?query=${encodeURIComponent('to:' + users[0].email)}`)).json();
    expect(mailbox.messages).toHaveLength(1);
    const mail = await (await fetch(`http://127.0.0.1:55324/api/v1/message/${mailbox.messages[0].ID}`)).json();
    const url = new URL(mail.HTML.match(/href="([^"]+)"/)[1]);
    expect(url.origin).toBe('http://127.0.0.1:3001');
    await page.goto(url.href);
    await page.getByLabel('New Password', { exact: true }).fill('NewBrowser123!');
    await page.getByLabel('Confirm New Password', { exact: true }).fill('NewBrowser123!');
    await page.locator('button[type=submit]').click();
    await expect(page).toHaveURL(/\/login$/);
    expect((await signedIn.request.get('/api/watchrooms')).status()).toBe(401);
    expect((await resetContext.request.post('/api/reset-password', { data: { token: url.searchParams.get('token'), password } })).status()).toBe(400);
    await login(page, users[0], `/watchrooms/${room.id}`, 'NewBrowser123!');
  } finally { await signedIn.close(); await resetContext.close(); }
});

test('discussion sanitizes stored hostile HTML and Quill can post normal content', async ({ browser }) => {
  const context = await browser.newContext(); await prepare(context);
  const page = await context.newPage(); const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  const tmdbId = String(100000 + Math.floor(Math.random() * 900000));
  await db.discussionMessage.create({ data: { userId: users[0].id, mediaType: 'movie', tmdbId, content: '<p>Safe text</p><img src=x onerror="window.__xss=1"><svg onload="window.__xss=2"></svg><a href="javascript:window.__xss=3">Unsafe link</a>' } });
  try {
    await login(page, users[0], `/movie/${tmdbId}/discussion`);
    await expect(page.getByText('Safe text', { exact: true })).toBeVisible();
    expect(await page.locator('.message-content [onerror], .message-content [onload], .message-content a[href^="javascript:"]').count()).toBe(0);
    expect(await page.evaluate(() => window.__xss)).toBeUndefined();
    await page.locator('.ql-editor[contenteditable=true]').fill('Browser editor message');
    await page.getByRole('button', { name: 'Post Message', exact: true }).click();
    await expect(page.locator('.message-content').getByText('Browser editor message', { exact: true })).toBeVisible();
    await page.getByRole('button', { name: 'Edit', exact: true }).last().click();
    await page.locator('.ql-editor[contenteditable=true]').first().fill('Updated browser message');
    await page.getByRole('button', { name: 'Update', exact: true }).click();
    await expect(page.locator('.message-content').getByText('Updated browser message', { exact: true })).toBeVisible();
    expect(errors).toEqual([]);
  } finally { await context.close(); }
});

test('profile rejects disguised image and recovers controls after failed upload', async ({ browser }) => {
  const context = await browser.newContext(); await prepare(context);
  const page = await context.newPage();
  try {
    await login(page, users[0], `/watchrooms/${room.id}`);
    await page.getByRole('button', { name: 'Open profile settings', exact: true }).click();
    await page.getByLabel('Update Username', { exact: true }).fill('e2e-profile-edit');
    const response = page.waitForResponse(response => response.url().endsWith('/api/upload'));
    await page.locator('input[type=file]').setInputFiles({ name: 'fake.png', mimeType: 'image/png', buffer: Buffer.from('<svg onload="alert(1)"></svg>') });
    expect((await response).status()).toBe(400);
    await expect(page.getByRole('button', { name: 'Save', exact: true })).toBeEnabled();
    await page.route('**/api/upload', route => route.abort());
    await page.locator('input[type=file]').setInputFiles({ name: 'offline.png', mimeType: 'image/png', buffer: Buffer.from('synthetic') });
    await expect(page.getByText('File upload failed', { exact: true }).first()).toBeVisible();
    await expect(page.getByRole('button', { name: 'Save', exact: true })).toBeEnabled();
  } finally { await context.close(); }
});

test('AI streams incrementally, Stop and Escape close the network stream, and errors permit retry', async ({ browser }) => {
  const http = require('node:http');
  let closed = 0;
  const server = http.createServer((_request, response) => {
    response.writeHead(200, { 'Content-Type': 'text/plain', 'Access-Control-Allow-Origin': 'http://127.0.0.1:3001', 'Cache-Control': 'no-store' });
    response.write('Synthetic streaming answer. ');
    const timer = setInterval(() => response.write('Next chunk. '), 150);
    response.on('close', () => { clearInterval(timer); closed++; });
  });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const streamUrl = `http://127.0.0.1:${server.address().port}/stream`;
  const context = await browser.newContext(); await prepare(context);
  const page = await context.newPage(); const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  try {
    await page.route(streamUrl, route => route.continue());
    await page.route('**/api/ai/chat', route => route.fulfill({ status: 303, headers: { location: streamUrl } }));
    await login(page, users[0], `/watchrooms/${room.id}`);
    const opener = page.getByRole('button', { name: 'AI Movie Assistant', exact: true });
    await opener.click();
    const modal = page.getByRole('dialog', { name: 'Movie assistant' });
    await modal.getByPlaceholder('Ask about movies or TV shows...').fill('Test streaming');
    await modal.getByRole('button', { name: 'Send', exact: true }).click();
    await expect(modal.getByText(/Synthetic streaming answer/)).toBeVisible();
    await expect(modal.getByText(/Next chunk/)).toBeVisible();
    await modal.getByRole('button', { name: 'Stop', exact: true }).click();
    await expect.poll(() => closed).toBe(1);
    await expect(modal.getByRole('button', { name: 'Stop', exact: true })).toHaveCount(0);
    await modal.getByPlaceholder('Ask about movies or TV shows...').fill('Second request');
    await modal.getByRole('button', { name: 'Send', exact: true }).click();
    await expect(modal.getByRole('button', { name: 'Stop', exact: true })).toBeVisible();
    await expect(modal.getByText(/Synthetic streaming answer/)).toHaveCount(2);
    await page.keyboard.press('Escape');
    await expect(modal).toHaveCount(0);
    await expect.poll(() => closed).toBe(2);
    await expect(opener).toBeFocused();
    await page.route('**/api/ai/chat', route => route.fulfill({ status: 429, json: { error: 'Synthetic quota failure' } }));
    await opener.click();
    await modal.getByPlaceholder('Ask about movies or TV shows...').fill('Quota test');
    await modal.getByRole('button', { name: 'Send', exact: true }).click();
    await expect(modal.getByText("I'm sorry, I encountered an error. Please try again.")).toBeVisible();
    await modal.getByPlaceholder('Ask about movies or TV shows...').fill('Retry');
    await expect(modal.getByRole('button', { name: 'Send', exact: true })).toBeEnabled();
    expect(errors).toEqual([]);
  } finally { await context.close(); server.closeAllConnections(); await new Promise(resolve => server.close(resolve)); }
});

test('profile and read-only review support keyboard focus, and review HTML is sanitized', async ({ browser }) => {
  const context = await browser.newContext(); await prepare(context);
  const page = await context.newPage();
  const review = await db.mediaReview.create({ data: { userId: users[0].id, mediaType: 'movie', tmdbId: '123', title: 'Keyboard review', content: '<p>Readable review</p><img src=x onerror="window.__reviewXss=1"><a href="javascript:window.__reviewXss=2">Bad link</a>' } });
  try {
    await login(page, users[0], '/movie/123/reviews');
    const profile = page.getByRole('button', { name: 'Open profile settings', exact: true });
    await profile.click();
    const dialog = page.getByRole('dialog', { name: 'Profile settings' });
    await expect(dialog.getByRole('button', { name: 'Close profile drawer' })).toBeFocused();
    await page.keyboard.press('Shift+Tab');
    expect(await dialog.evaluate(element => element.contains(document.activeElement))).toBe(true);
    await page.keyboard.press('Escape');
    await expect(dialog).toHaveCount(0); await expect(profile).toBeFocused();
    const card = page.getByRole('button', { name: 'Read review: Keyboard review', exact: true });
    await card.focus(); await page.keyboard.press('Enter');
    const modal = page.getByRole('dialog', { name: 'Review', exact: true });
    await expect(modal.getByText('Readable review', { exact: true })).toBeVisible();
    expect(await modal.locator('[onerror], a[href^="javascript:"]').count()).toBe(0);
    expect(await page.evaluate(() => window.__reviewXss)).toBeUndefined();
    await page.keyboard.press('Tab');
    expect(await modal.evaluate(element => element.contains(document.activeElement))).toBe(true);
    await page.keyboard.press('Escape'); await expect(card).toBeFocused();
  } finally { await context.close(); await db.mediaReview.delete({ where: { id: review.id } }); }
});

test('pasted hostile HTML is safe in Quill, stored output and subsequent editing', async ({ browser }) => {
  const context = await browser.newContext(); await prepare(context);
  const page = await context.newPage();
  try {
    await login(page, users[0], '/movie/321/discussion');
    const editor = page.locator('.ql-editor[contenteditable=true]');
    await editor.fill('');
    await editor.evaluate(element => {
      const data = new DataTransfer();
      data.setData('text/html', '<p>Clipboard fixture</p><img src=x onerror="window.__pasteXss=1"><a href="javascript:window.__pasteXss=2">Pasted link</a>');
      data.setData('text/plain', 'Clipboard fixture Pasted link');
      element.dispatchEvent(new ClipboardEvent('paste', { bubbles: true, cancelable: true, clipboardData: data }));
    });
    await expect(editor.getByText('Clipboard fixture', { exact: true })).toBeVisible();
    expect(await editor.locator('[onerror], a[href^="javascript:"]').count()).toBe(0);
    expect(await page.evaluate(() => window.__pasteXss)).toBeUndefined();
    await page.getByRole('button', { name: 'Post Message', exact: true }).click();
    await expect(page.locator('.message-content').getByText('Clipboard fixture', { exact: true })).toBeVisible();
    await page.getByRole('button', { name: 'Edit', exact: true }).last().click();
    expect(await page.locator('.ql-editor [onerror], .ql-editor a[href^="javascript:"]').count()).toBe(0);
    expect(await page.evaluate(() => window.__pasteXss)).toBeUndefined();
  } finally { await context.close(); }
});
