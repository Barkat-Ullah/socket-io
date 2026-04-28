// prisma/seed.ts
// Run: npx ts-node prisma/seed.ts

import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

async function main() {
  console.log('🌱 Seeding database...');

  const password = await bcrypt.hash('Password1', 12);

  // ── Users ─────────────────────────────────────────────────────────────────
  const alice = await prisma.user.upsert({
    where: { email: 'alice@example.com' },
    update: {},
    create: {
      email: 'alice@example.com',
      username: 'alice',
      passwordHash: password,
      displayName: 'Alice',
    },
  });

  const bob = await prisma.user.upsert({
    where: { email: 'bob@example.com' },
    update: {},
    create: {
      email: 'bob@example.com',
      username: 'bob',
      passwordHash: password,
      displayName: 'Bob',
    },
  });

  const carol = await prisma.user.upsert({
    where: { email: 'carol@example.com' },
    update: {},
    create: {
      email: 'carol@example.com',
      username: 'carol',
      passwordHash: password,
      displayName: 'Carol',
    },
  });

  console.log(`✅ Created users: alice, bob, carol`);

  // ── Direct conversation: alice ↔ bob ─────────────────────────────────────
  const dmConv = await prisma.conversation.create({
    data: {
      type: 'DIRECT',
      members: {
        create: [{ userId: alice.id }, { userId: bob.id }],
      },
    },
  });

  await prisma.message.createMany({
    data: [
      { conversationId: dmConv.id, senderId: alice.id, content: 'Hey Bob! 👋', type: 'TEXT' },
      { conversationId: dmConv.id, senderId: bob.id, content: 'Hey Alice! How are you?', type: 'TEXT' },
      { conversationId: dmConv.id, senderId: alice.id, content: 'Doing great! Wanna hop on a call?', type: 'TEXT' },
    ],
  });

  console.log(`✅ Created DM conversation between alice and bob`);

  // ── Group conversation ────────────────────────────────────────────────────
  const groupConv = await prisma.conversation.create({
    data: {
      type: 'GROUP',
      name: 'Team Chat',
      members: {
        create: [{ userId: alice.id }, { userId: bob.id }, { userId: carol.id }],
      },
    },
  });

  await prisma.message.createMany({
    data: [
      { conversationId: groupConv.id, senderId: alice.id, content: 'Welcome to Team Chat everyone!', type: 'TEXT' },
      { conversationId: groupConv.id, senderId: carol.id, content: 'Thanks for adding me 🎉', type: 'TEXT' },
      { conversationId: groupConv.id, senderId: bob.id, content: 'Let\'s build something great!', type: 'TEXT' },
    ],
  });

  console.log(`✅ Created group conversation "Team Chat"`);

  console.log('\n🎉 Seed complete!');
  console.log('\nLogin with any of these accounts (password: Password1):');
  console.log('  alice@example.com');
  console.log('  bob@example.com');
  console.log('  carol@example.com');
}

main()
  .catch((e) => { console.error(e); process.exit(1); })
  .finally(async () => { await prisma.$disconnect(); });
