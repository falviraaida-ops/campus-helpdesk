'use strict';

const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'campus-helpdesk-test-'));
process.env.DATABASE_FILE = path.join(tempDir, 'test.db');
process.env.UPLOAD_DIR = path.join(tempDir, 'uploads');
process.env.JWT_SECRET = 'test-only-jwt-secret-do-not-use-in-production';
process.env.NODE_ENV = 'test';

const app = require('../src/app');
const db = require('../src/db');
const userRepository = require('../src/repositories/user.repository');
const { hashPassword } = require('../src/services/password.service');
const { ROLES } = require('../src/config/constants');

let server;
let baseUrl;

const accounts = {
  admin: { name: 'Admin Uji', email: 'admin@test.local', password: 'Admin#12345', role: ROLES.ADMIN },
  technician: { name: 'Teknisi Uji', email: 'teknisi@test.local', password: 'Teknisi#12345', role: ROLES.TECHNICIAN },
  technician2: { name: 'Teknisi Dua', email: 'teknisi2@test.local', password: 'Teknisi2#12345', role: ROLES.TECHNICIAN },
  reporter: {
    name: 'Pelapor Uji',
    email: 'pelapor@test.local',
    password: 'Pelapor#12345',
    role: ROLES.REPORTER,
    nim: '20260001',
    programStudy: 'Teknik Informatika',
    phone: '081234567890',
  },
  reporter2: {
    name: 'Pelapor Dua',
    email: 'pelapor2@test.local',
    password: 'Pelapor2#12345',
    role: ROLES.REPORTER,
    nim: '20260002',
    programStudy: 'Sistem Informasi',
  },
};

const users = {};
const tokens = {};

async function createUser(account) {
  const passwordHash = await hashPassword(account.password);
  const user = userRepository.create({
    name: account.name,
    email: account.email,
    passwordHash,
    role: account.role,
    nim: account.nim ?? null,
    programStudy: account.programStudy ?? null,
    phone: account.phone ?? null,
    emailVerified: 1,
  });
  users[account.email] = user;
  return user;
}

before(async () => {
  await createUser(accounts.admin);
  await createUser(accounts.technician);
  await createUser(accounts.technician2);
  await createUser(accounts.reporter);
  await createUser(accounts.reporter2);

  await new Promise((resolve) => {
    server = app.listen(0, '127.0.0.1', () => {
      baseUrl = `http://127.0.0.1:${server.address().port}`;
      resolve();
    });
  });

  for (const account of Object.values(accounts)) {
    const res = await call('POST', '/api/auth/login', {
      body: { email: account.email, password: account.password },
    });
    assert.equal(res.status, 200, JSON.stringify(res.body));
    tokens[account.email] = res.body.data.token;
  }
});

after(async () => {
  if (server) {
    server.closeAllConnections?.();
    await new Promise((resolve) => server.close(resolve));
  }
  db.close();
  fs.rmSync(tempDir, { recursive: true, force: true });
});

async function call(method, endpoint, { token, body, headers: extraHeaders } = {}) {
  const headers = { ...(extraHeaders || {}) };
  if (body !== undefined) headers['content-type'] = 'application/json';
  if (token) headers.authorization = `Bearer ${token}`;

  const response = await fetch(`${baseUrl}${endpoint}`, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const json = await response.json().catch(() => null);
  return {
    status: response.status,
    body: json,
    headers: Object.fromEntries(response.headers.entries()),
  };
}

async function callMultipart(method, endpoint, { token, formData, headers: extraHeaders } = {}) {
  const headers = { ...(extraHeaders || {}) };
  if (token) headers.authorization = `Bearer ${token}`;

  const response = await fetch(`${baseUrl}${endpoint}`, {
    method,
    headers,
    body: formData,
  });
  const json = await response.json().catch(() => null);
  return {
    status: response.status,
    body: json,
    headers: Object.fromEntries(response.headers.entries()),
  };
}

function buildTicketForm(overrides = {}) {
  const form = new FormData();
  const values = buildTicket(overrides);
  for (const [key, value] of Object.entries(values)) {
    if (value !== undefined && value !== null) form.append(key, String(value));
  }
  return form;
}

function pngFile(name = 'bukti.png') {
  return new File([Buffer.from('fake-png-bytes')], name, { type: 'image/png' });
}

function reporterToken() {
  return tokens[accounts.reporter.email];
}

function reporter2Token() {
  return tokens[accounts.reporter2.email];
}

function technicianToken() {
  return tokens[accounts.technician.email];
}

function technician2Token() {
  return tokens[accounts.technician2.email];
}

function adminToken() {
  return tokens[accounts.admin.email];
}

function buildTicket(overrides = {}) {
  return {
    title: 'WiFi koridor mati',
    category: 'IT',
    location: 'Gedung B, Koridor 1',
    description: 'Jaringan WiFi tidak dapat diakses sejak pagi.',
    priority: 'HIGH',
    ...overrides,
  };
}

async function createTicketAs(token, overrides = {}) {
  const res = await call('POST', '/api/tickets', { token, body: buildTicket(overrides) });
  assert.equal(res.status, 201, JSON.stringify(res.body));
  return res.body.data;
}

async function verifyTicketAsAdmin(ticket, verificationStatus = 'ACCEPTED', rejectionReason) {
  const res = await call('PATCH', `/api/tickets/${ticket.id}/verify`, {
    token: adminToken(),
    body: {
      version: ticket.version,
      verificationStatus,
      rejectionReason,
    },
  });
  assert.equal(res.status, 200, JSON.stringify(res.body));
  return res.body.data;
}

async function createAcceptedTicketAs(token, overrides = {}) {
  const ticket = await createTicketAs(token, overrides);
  return verifyTicketAsAdmin(ticket);
}

// --- Autentikasi -----------------------------------------------------------

test('login berhasil mengembalikan token dan user tanpa password hash', async () => {
  const res = await call('POST', '/api/auth/login', {
    body: { email: accounts.reporter.email, password: accounts.reporter.password },
  });

  assert.equal(res.status, 200);
  assert.equal(typeof res.body.data.token, 'string');
  assert.equal(res.body.data.user.email, accounts.reporter.email);
  assert.equal(res.body.data.user.role, ROLES.REPORTER);
  assert.equal(res.body.data.user.password_hash, undefined);
  assert.equal(res.body.data.user.passwordHash, undefined);
});

test('login gagal dengan password salah -> 401', async () => {
  const res = await call('POST', '/api/auth/login', {
    body: { email: accounts.reporter.email, password: 'salah-total' },
  });

  assert.equal(res.status, 401);
  assert.equal(res.body.error, 'UNAUTHORIZED');
});

test('login gagal dengan email tidak dikenal -> 401', async () => {
  const res = await call('POST', '/api/auth/login', {
    body: { email: 'tidak-ada@test.local', password: 'apa-saja' },
  });

  assert.equal(res.status, 401);
  assert.equal(res.body.error, 'UNAUTHORIZED');
});

test('registrasi mandiri membuat akun REPORTER dan dapat login dengan NIM', async () => {
  const res = await call('POST', '/api/auth/register', {
    body: {
      name: 'Mahasiswa Baru',
      nim: '20269999',
      email: 'mahasiswa.baru@test.local',
      programStudy: 'Teknik Elektro',
      phone: '081298765432',
      password: 'Mahasiswa#2026',
      confirmPassword: 'Mahasiswa#2026',
      role: 'ADMIN',
    },
  });

  assert.equal(res.status, 201, JSON.stringify(res.body));
  assert.equal(res.body.data.user.role, ROLES.REPORTER);
  assert.equal(res.body.data.user.nim, '20269999');
  assert.equal(res.body.data.user.programStudy, 'Teknik Elektro');
  assert.equal(res.body.data.user.passwordHash, undefined);

  const login = await call('POST', '/api/auth/login', {
    body: { identifier: '20269999', password: 'Mahasiswa#2026' },
  });
  assert.equal(login.status, 200, JSON.stringify(login.body));
  assert.equal(login.body.data.user.email, 'mahasiswa.baru@test.local');
});

test('registrasi menolak NIM/email duplikat dan konfirmasi password berbeda', async () => {
  const duplicate = await call('POST', '/api/auth/register', {
    body: {
      name: 'Duplikat',
      nim: accounts.reporter.nim,
      email: accounts.reporter.email,
      programStudy: 'Teknik Informatika',
      password: 'Duplikat#2026',
      confirmPassword: 'Duplikat#2026',
    },
  });
  assert.equal(duplicate.status, 400);
  assert.equal(duplicate.body.error, 'VALIDATION_ERROR');
  assert.ok(duplicate.body.details.some((detail) => detail.field === 'nim'));
  assert.ok(duplicate.body.details.some((detail) => detail.field === 'email'));

  const mismatch = await call('POST', '/api/auth/register', {
    body: {
      name: 'Beda Password',
      nim: '20269998',
      email: 'beda.password@test.local',
      programStudy: 'Teknik Mesin',
      password: 'BedaPassword#2026',
      confirmPassword: 'BedaPassword#2027',
    },
  });
  assert.equal(mismatch.status, 400);
  assert.ok(mismatch.body.details.some((detail) => detail.field === 'confirmPassword'));
});

test('admin dapat membuat teknisi dan teknisi muncul di daftar penugasan', async () => {
  const create = await call('POST', '/api/users', {
    token: adminToken(),
    body: {
      name: 'Teknisi Baru',
      email: 'teknisi.baru@test.local',
      role: 'TECHNICIAN',
      password: 'TeknisiBaru#2026',
      phone: '081277788899',
    },
  });
  assert.equal(create.status, 201, JSON.stringify(create.body));
  assert.equal(create.body.data.role, ROLES.TECHNICIAN);
  assert.equal(create.body.data.isActive, true);

  const list = await call('GET', '/api/users/technicians', { token: adminToken() });
  assert.equal(list.status, 200);
  assert.ok(list.body.data.some((user) => user.email === 'teknisi.baru@test.local'));

  const forbidden = await call('POST', '/api/users', {
    token: reporterToken(),
    body: {
      name: 'Penyusup',
      email: 'penyusup@test.local',
      role: 'ADMIN',
      password: 'Penyusup#2026',
    },
  });
  assert.equal(forbidden.status, 403);
});

test('GET /api/auth/me tanpa token -> 401', async () => {
  const res = await call('GET', '/api/auth/me');
  assert.equal(res.status, 401);
  assert.equal(res.body.error, 'UNAUTHORIZED');
});

test('GET /api/auth/me dengan token tidak valid -> 401', async () => {
  const res = await call('GET', '/api/auth/me', { token: 'bukan-token-jwt' });
  assert.equal(res.status, 401);
  assert.equal(res.body.error, 'UNAUTHORIZED');
});

test('GET /api/auth/me dengan token valid mengembalikan user', async () => {
  const res = await call('GET', '/api/auth/me', { token: reporterToken() });
  assert.equal(res.status, 200);
  assert.equal(res.body.data.id, users[accounts.reporter.email].id);
  assert.equal(res.body.data.role, ROLES.REPORTER);
});

test('logout dengan token valid -> 200', async () => {
  const res = await call('POST', '/api/auth/logout', { token: reporterToken() });
  assert.equal(res.status, 200);
});

// --- Konektivitas API & CORS ----------------------------------------------

const SPA_ORIGINS = ['http://localhost:5173', 'http://127.0.0.1:5173', 'http://[::1]:5173'];

for (const origin of SPA_ORIGINS) {
  test(`preflight login mengizinkan origin SPA ${origin}`, async () => {
    const res = await call('OPTIONS', '/api/auth/login', {
      headers: {
        Origin: origin,
        'Access-Control-Request-Method': 'POST',
        'Access-Control-Request-Headers': 'content-type,authorization',
      },
    });

    assert.equal(res.status, 204);
    assert.equal(res.headers['access-control-allow-origin'], origin);
    assert.match(res.headers['access-control-allow-headers'], /authorization/i);
    assert.match(res.headers['access-control-allow-methods'], /POST/i);
  });
}

test('login dari origin SPA mengembalikan header CORS dan token', async () => {
  const res = await call('POST', '/api/auth/login', {
    headers: { Origin: 'http://localhost:5173' },
    body: { email: accounts.reporter.email, password: accounts.reporter.password },
  });

  assert.equal(res.status, 200);
  assert.equal(res.headers['access-control-allow-origin'], 'http://localhost:5173');
  assert.equal(typeof res.body.data.token, 'string');
});

test('preflight dari origin tak dikenal tidak diberi header CORS', async () => {
  const res = await call('OPTIONS', '/api/auth/login', {
    headers: {
      Origin: 'http://origin-tidak-dikenal.test',
      'Access-Control-Request-Method': 'POST',
    },
  });

  assert.equal(res.headers['access-control-allow-origin'], undefined);
});

test('semua endpoint tiket tanpa token -> 401', async () => {
  const list = await call('GET', '/api/tickets');
  assert.equal(list.status, 401);

  const create = await call('POST', '/api/tickets', { body: buildTicket() });
  assert.equal(create.status, 401);

  const queue = await call('GET', '/api/tickets/queue');
  assert.equal(queue.status, 401);
});

// --- Otorisasi & kepemilikan ----------------------------------------------

test('reporter membuat tiket: aktor audit dari token, bukan body', async () => {
  const reporter = users[accounts.reporter.email];
  const res = await call('POST', '/api/tickets', {
    token: reporterToken(),
    body: buildTicket({
      reporterName: 'Nama Palsu',
      actorId: 99999,
      actorName: 'Penyusup',
    }),
  });

  assert.equal(res.status, 201, JSON.stringify(res.body));
  const ticket = res.body.data;
  assert.equal(ticket.createdBy, reporter.id);
  assert.equal(ticket.reporterName, reporter.name);
  assert.equal(ticket.version, 1);
  assert.equal(ticket.status, 'Open');
  assert.equal(ticket.verificationStatus, 'PENDING');
  assert.equal(ticket.reporterNim, '20260001');
  assert.equal(ticket.reporterProgramStudy, 'Teknik Informatika');

  const audit = await call('GET', `/api/tickets/${ticket.id}/audit-logs`, { token: adminToken() });
  assert.equal(audit.status, 200);
  assert.equal(audit.body.data[0].action, 'CREATE');
  assert.equal(audit.body.data[0].actorId, reporter.id);
  assert.equal(audit.body.data[0].actorName, reporter.name);
});

test('reporter hanya melihat tiket miliknya sendiri', async () => {
  const ownTicket = await createTicketAs(reporterToken(), { title: 'Tiket pelapor satu' });
  const otherTicket = await createTicketAs(reporter2Token(), { title: 'Tiket pelapor dua' });

  const list = await call('GET', '/api/tickets', { token: reporterToken() });
  assert.equal(list.status, 200);
  assert.ok(list.body.data.every((ticket) => ticket.createdBy === users[accounts.reporter.email].id));
  assert.ok(list.body.data.some((ticket) => ticket.id === ownTicket.id));
  assert.ok(!list.body.data.some((ticket) => ticket.id === otherTicket.id));

  const forbidden = await call('GET', `/api/tickets/${otherTicket.id}`, { token: reporterToken() });
  assert.equal(forbidden.status, 403);
  assert.equal(forbidden.body.error, 'FORBIDDEN');

  const ownDetail = await call('GET', `/api/tickets/${ownTicket.id}`, { token: reporterToken() });
  assert.equal(ownDetail.status, 200);
});

test('reporter tidak boleh klaim tiket -> 403', async () => {
  const ticket = await createTicketAs(reporterToken());

  const res = await call('POST', `/api/tickets/${ticket.id}/claim`, {
    token: reporterToken(),
    body: { version: ticket.version },
  });

  assert.equal(res.status, 403);
  assert.equal(res.body.error, 'FORBIDDEN');
});

test('reporter tidak boleh mengakses antrean -> 403', async () => {
  const res = await call('GET', '/api/tickets/queue', { token: reporterToken() });
  assert.equal(res.status, 403);
  assert.equal(res.body.error, 'FORBIDDEN');
});

test('reporter tidak boleh melihat audit trail -> 403', async () => {
  const ticket = await createTicketAs(reporterToken());
  const res = await call('GET', `/api/tickets/${ticket.id}/audit-logs`, { token: reporterToken() });
  assert.equal(res.status, 403);
  assert.equal(res.body.error, 'FORBIDDEN');
});

test('teknisi dapat melihat antrean tiket Open', async () => {
  const ticket = await createAcceptedTicketAs(reporterToken(), { title: 'Antrean uji teknisi' });
  const res = await call('GET', '/api/tickets/queue', { token: technicianToken() });

  assert.equal(res.status, 200);
  assert.ok(res.body.data.every((item) => item.status === 'Open'));
  assert.ok(res.body.data.every((item) => item.verificationStatus === 'ACCEPTED'));
  assert.ok(res.body.data.some((item) => item.id === ticket.id));
});

test('teknisi klaim tiket: assignedTo & audit dari token, bukan body', async () => {
  const technician = users[accounts.technician.email];
  const ticket = await createAcceptedTicketAs(reporterToken());

  const res = await call('POST', `/api/tickets/${ticket.id}/claim`, {
    token: technicianToken(),
    body: { version: ticket.version, actorId: 88888, actorName: 'Penyusup' },
  });

  assert.equal(res.status, 200, JSON.stringify(res.body));
  assert.equal(res.body.data.status, 'In Progress');
  assert.equal(res.body.data.version, 3);
  assert.equal(res.body.data.assignedTo, technician.id);
  assert.equal(res.body.data.assigneeName, technician.name);

  const audit = await call('GET', `/api/tickets/${ticket.id}/audit-logs`, { token: technicianToken() });
  assert.equal(audit.status, 200);
  const claimLog = audit.body.data.find((entry) => entry.action === 'CLAIM');
  assert.equal(claimLog.actorId, technician.id);
  assert.equal(claimLog.actorName, technician.name);
});

test('teknisi hanya boleh audit tiket yang ditanganinya', async () => {
  const ticket = await createAcceptedTicketAs(reporterToken(), { title: 'Audit kepemilikan teknisi' });

  const beforeClaim = await call('GET', `/api/tickets/${ticket.id}/audit-logs`, { token: technicianToken() });
  assert.equal(beforeClaim.status, 403);

  await call('POST', `/api/tickets/${ticket.id}/claim`, {
    token: technicianToken(),
    body: { version: ticket.version },
  });

  const afterClaim = await call('GET', `/api/tickets/${ticket.id}/audit-logs`, { token: technicianToken() });
  assert.equal(afterClaim.status, 200);
});

test('admin dapat melihat seluruh tiket dan audit global', async () => {
  const ticketA = await createTicketAs(reporterToken(), { title: 'Admin lihat A' });
  const ticketB = await createTicketAs(reporter2Token(), { title: 'Admin lihat B' });

  const list = await call('GET', '/api/tickets', { token: adminToken() });
  assert.equal(list.status, 200);
  assert.ok(list.body.data.some((ticket) => ticket.id === ticketA.id));
  assert.ok(list.body.data.some((ticket) => ticket.id === ticketB.id));

  const auditA = await call('GET', `/api/tickets/${ticketA.id}/audit-logs`, { token: adminToken() });
  const auditB = await call('GET', `/api/tickets/${ticketB.id}/audit-logs`, { token: adminToken() });
  assert.equal(auditA.status, 200);
  assert.equal(auditB.status, 200);
});

// --- Fitur lama yang wajib tetap berjalan ----------------------------------

test('state machine: Open -> Resolved ditolak 422 tanpa mengubah data', async () => {
  const ticket = await createAcceptedTicketAs(reporterToken());

  const res = await call('POST', `/api/tickets/${ticket.id}/resolve`, {
    token: technicianToken(),
    body: { version: ticket.version },
  });

  assert.equal(res.status, 422);
  assert.equal(res.body.error, 'INVALID_STATE_TRANSITION');

  const after = await call('GET', `/api/tickets/${ticket.id}`, { token: technicianToken() });
  assert.equal(after.body.data.status, 'Open');
  assert.equal(after.body.data.version, 2);

  const audit = await call('GET', `/api/tickets/${ticket.id}/audit-logs`, { token: technicianToken() });
  // Teknisi belum menangani tiket ini, jadi hanya admin yang boleh melihat audit.
  const adminAudit = await call('GET', `/api/tickets/${ticket.id}/audit-logs`, { token: adminToken() });
  assert.equal(audit.status, 403);
  assert.equal(adminAudit.body.data.length, 2);
  assert.deepEqual(adminAudit.body.data.map((entry) => entry.action), ['CREATE', 'VERIFY_ACCEPT']);
});

test('happy path: klaim lalu resolve, audit lengkap dengan aktor token', async () => {
  const ticket = await createAcceptedTicketAs(reporterToken());

  const claim = await call('POST', `/api/tickets/${ticket.id}/claim`, {
    token: technicianToken(),
    body: { version: ticket.version },
  });
  assert.equal(claim.status, 200);
  assert.equal(claim.body.data.version, 3);

  const resolve = await call('POST', `/api/tickets/${ticket.id}/resolve`, {
    token: technicianToken(),
    body: { version: claim.body.data.version },
  });
  assert.equal(resolve.status, 200);
  assert.equal(resolve.body.data.status, 'Resolved');
  assert.equal(resolve.body.data.version, 4);
  assert.ok(resolve.body.data.resolvedAt);
  assert.equal(resolve.body.data.slaStatus, 'Met');

  const audit = await call('GET', `/api/tickets/${ticket.id}/audit-logs`, { token: technicianToken() });
  assert.deepEqual(
    audit.body.data.map((entry) => entry.action),
    ['CREATE', 'VERIFY_ACCEPT', 'CLAIM', 'RESOLVE'],
  );
  assert.deepEqual(audit.body.data.map((entry) => entry.oldStatus), [null, 'PENDING', 'Open', 'In Progress']);
  assert.deepEqual(audit.body.data.map((entry) => entry.newStatus), ['Open', 'ACCEPTED', 'In Progress', 'Resolved']);
});

test('dua klaim bersamaan: tepat satu 200 dan satu 409, versi naik sekali', async () => {
  const ticket = await createAcceptedTicketAs(reporterToken());

  const [first, second] = await Promise.all([
    call('POST', `/api/tickets/${ticket.id}/claim`, {
      token: technicianToken(),
      body: { version: ticket.version },
    }),
    call('POST', `/api/tickets/${ticket.id}/claim`, {
      token: technician2Token(),
      body: { version: ticket.version },
    }),
  ]);

  const statuses = [first.status, second.status].sort((a, b) => a - b);
  assert.deepEqual(statuses, [200, 409]);

  const conflict = first.status === 409 ? first : second;
  assert.equal(conflict.body.error, 'VERSION_CONFLICT');
  assert.equal(conflict.body.details.currentVersion, 3);

  const after = await call('GET', `/api/tickets/${ticket.id}`, { token: adminToken() });
  assert.equal(after.body.data.status, 'In Progress');
  assert.equal(after.body.data.version, 3);

  const audit = await call('GET', `/api/tickets/${ticket.id}/audit-logs`, { token: adminToken() });
  assert.deepEqual(audit.body.data.map((entry) => entry.action), ['CREATE', 'VERIFY_ACCEPT', 'CLAIM']);
});

test('request tanpa version ditolak 400', async () => {
  const ticket = await createTicketAs(reporterToken());

  const res = await call('PATCH', `/api/tickets/${ticket.id}/status`, {
    token: technicianToken(),
    body: { status: 'In Progress' },
  });

  assert.equal(res.status, 400);
  assert.equal(res.body.error, 'VALIDATION_ERROR');
  assert.ok(res.body.details.some((detail) => detail.field === 'version'));
});

test('jika insert audit gagal, update status di-rollback (500)', async () => {
  const ticket = await createAcceptedTicketAs(reporterToken());

  const claim = await call('POST', `/api/tickets/${ticket.id}/claim`, {
    token: technicianToken(),
    body: { version: ticket.version },
  });
  assert.equal(claim.status, 200);

  db.exec(`
    CREATE TRIGGER force_audit_fail
    BEFORE INSERT ON audit_logs
    WHEN NEW.action = 'RESOLVE'
    BEGIN
      SELECT RAISE(ABORT, 'forced audit failure');
    END;
  `);

  try {
    const resolve = await call('POST', `/api/tickets/${ticket.id}/resolve`, {
      token: technicianToken(),
      body: { version: claim.body.data.version },
    });
    assert.equal(resolve.status, 500);
  } finally {
    db.exec('DROP TRIGGER IF EXISTS force_audit_fail');
  }

  const after = await call('GET', `/api/tickets/${ticket.id}`, { token: technicianToken() });
  assert.equal(after.body.data.status, 'In Progress');
  assert.equal(after.body.data.version, 3);
  assert.equal(after.body.data.resolvedAt, null);

  const audit = await call('GET', `/api/tickets/${ticket.id}/audit-logs`, { token: technicianToken() });
  assert.deepEqual(audit.body.data.map((entry) => entry.action), ['CREATE', 'VERIFY_ACCEPT', 'CLAIM']);
});

test('kategori fisik wajib nama fasilitas dan foto, lalu diverifikasi admin', async () => {
  const missingFacility = await call('POST', '/api/tickets', {
    token: reporterToken(),
    body: buildTicket({ category: 'BUILDING' }),
  });
  assert.equal(missingFacility.status, 400);
  assert.ok(missingFacility.body.details.some((detail) => detail.field === 'facilityName'));

  const noPhotoForm = buildTicketForm({
    category: 'BUILDING',
    facilityName: 'AC Ruang 101',
  });
  const noPhoto = await callMultipart('POST', '/api/tickets', {
    token: reporterToken(),
    formData: noPhotoForm,
  });
  assert.equal(noPhoto.status, 400, JSON.stringify(noPhoto.body));
  assert.ok(noPhoto.body.details.some((detail) => detail.field === 'attachment'));

  const form = buildTicketForm({
    category: 'BUILDING',
    facilityName: 'AC Ruang 101',
  });
  form.append('attachment', pngFile('ac-rusak.png'));
  const create = await callMultipart('POST', '/api/tickets', {
    token: reporterToken(),
    formData: form,
  });
  assert.equal(create.status, 201, JSON.stringify(create.body));
  const ticket = create.body.data;
  assert.equal(ticket.verificationStatus, 'PENDING');
  assert.equal(ticket.attachmentCount, 1);

  const missingReason = await call('PATCH', `/api/tickets/${ticket.id}/verify`, {
    token: adminToken(),
    body: { version: ticket.version, verificationStatus: 'REJECTED' },
  });
  assert.equal(missingReason.status, 400);

  const rejected = await call('PATCH', `/api/tickets/${ticket.id}/verify`, {
    token: adminToken(),
    body: {
      version: ticket.version,
      verificationStatus: 'REJECTED',
      rejectionReason: 'Foto tidak menunjukkan kerusakan.',
    },
  });
  assert.equal(rejected.status, 200, JSON.stringify(rejected.body));
  assert.equal(rejected.body.data.verificationStatus, 'REJECTED');
  assert.equal(rejected.body.data.rejectionReason, 'Foto tidak menunjukkan kerusakan.');

  const claim = await call('POST', `/api/tickets/${ticket.id}/claim`, {
    token: technicianToken(),
    body: { version: rejected.body.data.version },
  });
  assert.equal(claim.status, 400);
});

test('verifikasi ACCEPTED membuka tiket ke antrean teknisi, lampiran dapat diakses', async () => {
  const form = buildTicketForm({
    category: 'LABORATORY',
    facilityName: 'Mikroskop Lab 2',
  });
  form.append('attachment', pngFile('mikroskop.png'));
  const create = await callMultipart('POST', '/api/tickets', {
    token: reporterToken(),
    formData: form,
  });
  assert.equal(create.status, 201, JSON.stringify(create.body));
  const ticket = create.body.data;

  const verify = await call('PATCH', `/api/tickets/${ticket.id}/verify`, {
    token: adminToken(),
    body: { version: ticket.version, verificationStatus: 'ACCEPTED' },
  });
  assert.equal(verify.status, 200, JSON.stringify(verify.body));
  assert.equal(verify.body.data.verificationStatus, 'ACCEPTED');
  assert.equal(verify.body.data.verifierName, accounts.admin.name);

  const queue = await call('GET', '/api/tickets/verification-queue', { token: adminToken() });
  assert.equal(queue.status, 200);
  assert.ok(!queue.body.data.some((item) => item.id === ticket.id));

  const attachments = await call('GET', `/api/tickets/${ticket.id}/attachments`, {
    token: reporterToken(),
  });
  assert.equal(attachments.status, 200);
  assert.equal(attachments.body.data.length, 1);

  const download = await fetch(
    `${baseUrl}/api/attachments/${attachments.body.data[0].id}/download`,
    { headers: { authorization: `Bearer ${reporterToken()}` } },
  );
  assert.equal(download.status, 200);
  assert.ok((download.headers.get('content-type') || '').includes('image/png'));
});

test('komentar, rating, dan notifikasi reporter tersimpan di database', async () => {
  const ticket = await createAcceptedTicketAs(reporterToken(), { title: 'Tiket komentar' });

  const comment = await call('POST', `/api/tickets/${ticket.id}/comments`, {
    token: technicianToken(),
    body: { body: 'Teknisi sedang menuju lokasi.' },
  });
  assert.equal(comment.status, 201, JSON.stringify(comment.body));

  const comments = await call('GET', `/api/tickets/${ticket.id}/comments`, {
    token: reporterToken(),
  });
  assert.equal(comments.status, 200);
  assert.equal(comments.body.data.length, 1);

  const notification = await call('GET', '/api/notifications', { token: reporterToken() });
  assert.equal(notification.status, 200);
  assert.ok(notification.body.data.some((item) => item.ticketId === ticket.id));

  const claim = await call('POST', `/api/tickets/${ticket.id}/claim`, {
    token: technicianToken(),
    body: { version: ticket.version },
  });
  assert.equal(claim.status, 200);
  const resolve = await call('POST', `/api/tickets/${ticket.id}/resolve`, {
    token: technicianToken(),
    body: { version: claim.body.data.version },
  });
  assert.equal(resolve.status, 200);

  const rating = await call('POST', `/api/tickets/${ticket.id}/ratings`, {
    token: reporterToken(),
    body: { score: 5, comment: 'Cepat dan rapi.' },
  });
  assert.equal(rating.status, 201, JSON.stringify(rating.body));
  assert.equal(rating.body.data.score, 5);

  const duplicate = await call('POST', `/api/tickets/${ticket.id}/ratings`, {
    token: reporterToken(),
    body: { score: 4 },
  });
  assert.equal(duplicate.status, 400);
});

test('audit_logs bersifat append-only (UPDATE/DELETE ditolak DB)', async () => {
  const ticket = await createTicketAs(reporterToken());
  const audit = await call('GET', `/api/tickets/${ticket.id}/audit-logs`, { token: adminToken() });
  const auditId = audit.body.data[0].id;

  assert.throws(() => db.prepare('UPDATE audit_logs SET action = ? WHERE id = ?').run('CLAIM', auditId));
  assert.throws(() => db.prepare('DELETE FROM audit_logs WHERE id = ?').run(auditId));
});


