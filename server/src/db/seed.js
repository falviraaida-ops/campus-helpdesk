'use strict';

require('../config/env');
const db = require('./index');
const userRepository = require('../repositories/user.repository');
const { hashPassword } = require('../services/password.service');
const ticketService = require('../services/ticket.service');
const { TICKET_STATUS, ROLES } = require('../config/constants');

const DEMO_ACCOUNTS = [
  {
    name: 'Admin Kampus',
    email: 'admin@campus.test',
    password: 'Admin#2026',
    role: ROLES.ADMIN,
  },
  {
    name: 'Teknisi Demo',
    email: 'teknisi@campus.test',
    password: 'Teknisi#2026',
    role: ROLES.TECHNICIAN,
  },
  {
    name: 'Pelapor Demo',
    email: 'pelapor@campus.test',
    password: 'Pelapor#2026',
    role: ROLES.REPORTER,
    nim: '20260001',
    programStudy: 'Teknik Informatika',
    phone: '081234567890',
  },
];

const SAMPLE_TICKETS = [
  {
    title: 'AC ruang 302 tidak dingin',
    categoryCode: 'BUILDING',
    facilityName: 'AC Ruang 302',
    location: 'Gedung A, Ruang 302',
    description: 'AC menyala tetapi tidak mendinginkan ruangan.',
    priority: 'HIGH',
  },
  {
    title: 'WiFi lantai 2 putus',
    categoryCode: 'IT',
    location: 'Gedung Perpustakaan, Lantai 2',
    description: 'Tidak bisa terhubung ke jaringan kampus.',
    priority: 'MEDIUM',
  },
  {
    title: 'Lampu koridor mati',
    categoryCode: 'BUILDING',
    facilityName: 'Lampu Koridor 1',
    location: 'Gedung B, Koridor 1',
    description: 'Lampu koridor padam sejak semalam.',
    priority: 'LOW',
  },
];

async function seedUsers() {
  const users = {};

  for (const account of DEMO_ACCOUNTS) {
    const passwordHash = await hashPassword(account.password);
    const user = userRepository.upsert({
      name: account.name,
      email: account.email,
      passwordHash,
      role: account.role,
      nim: account.nim ?? null,
      programStudy: account.programStudy ?? null,
      phone: account.phone ?? null,
      emailVerified: 1,
    });
    users[account.role] = user;
    console.log(`Akun ${account.role}: ${account.email} (password demo: ${account.password})`);
  }

  return users;
}

function seedTickets(users) {
  const existing = db.prepare('SELECT COUNT(*) AS total FROM tickets').get();
  if (existing.total > 0) {
    console.log(`Seed tiket dilewati: sudah ada ${existing.total} tiket.`);

    // Database lama belum memiliki kolom identitas pengguna. Backfill agar
    // tiket demo lama tetap terlihat oleh reporter dan teknisi demo.
    if (users[ROLES.REPORTER]) {
      db.prepare('UPDATE tickets SET created_by = @id WHERE created_by IS NULL')
        .run({ id: users[ROLES.REPORTER].id });
    }
    if (users[ROLES.TECHNICIAN]) {
      db.prepare(`
        UPDATE tickets SET assigned_to = @id
        WHERE assigned_to IS NULL AND status IN ('In Progress', 'Resolved')
      `).run({ id: users[ROLES.TECHNICIAN].id });
    }
    return;
  }

  const reporter = users[ROLES.REPORTER];
  const technician = users[ROLES.TECHNICIAN];

  const createdTickets = SAMPLE_TICKETS.map((sample) => {
    const ticket = ticketService.createTicket(sample, reporter, [], {
      enforceUploadRules: false,
      verificationStatus: 'ACCEPTED',
      suppressNotifications: true,
      requestId: 'seed',
    });
    console.log(`Dibuat ${ticket.code} - ${ticket.title} (${ticket.status}, ${ticket.priority})`);
    return ticket;
  });

  if (createdTickets[0] && technician) {
    const claimed = ticketService.updateTicketStatus(
      createdTickets[0].id,
      { version: createdTickets[0].version, status: TICKET_STATUS.IN_PROGRESS },
      technician,
    );
    console.log(`Diklaim ${claimed.code} oleh ${claimed.assigneeName}`);
  }
}

async function seed() {
  const users = await seedUsers();
  seedTickets(users);
  console.log('Seed selesai.');
}

seed().catch((error) => {
  console.error('Seed gagal:', error);
  process.exitCode = 1;
});
