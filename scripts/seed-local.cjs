const { assertLocalEnvironment } = require('./local-env.cjs');
assertLocalEnvironment(process.env);
const { PrismaClient } = require('@prisma/client');
const bcrypt = require('bcrypt');
const db = new PrismaClient();

(async () => {
  const hashedPassword = await bcrypt.hash('LocalMovie123!', 10);
  for (const name of ['alice', 'bob', 'carol']) {
    await db.user.upsert({
      where: { email: `${name}@movievault.test` },
      update: {},
      create: { email: `${name}@movievault.test`, username: name, hashedPassword },
    });
  }
  console.log('Local synthetic accounts ready: alice/bob/carol@movievault.test. Password: LocalMovie123!');
})().catch(() => { console.error('Local fixture creation failed.'); process.exitCode = 1; }).finally(() => db.$disconnect());
