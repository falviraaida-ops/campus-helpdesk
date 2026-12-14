import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { createCategory, listCategories, updateCategory } from '../../api/categories.api';
import { ApiError } from '../../api/http';
import { listSlaPolicies, updateSlaPolicy } from '../../api/sla.api';
import { createStaff, listUsers, updateUser } from '../../api/users.api';
import { Icon } from '../../components/Icon';
import { PRIORITY_LABELS } from '../../constants';
import type { AuthUser, StaffUser } from '../../types/auth';
import type { Category, SlaPolicy, TicketPriority } from '../../types/ticket';

type TabKey = 'users' | 'categories' | 'sla';

interface SettingsPageProps {
  currentUser: AuthUser;
  onNotice: (kind: 'success' | 'error' | 'info', title: string, message: string) => void;
}

function messageOf(error: unknown): string {
  return error instanceof ApiError ? error.message : 'Terjadi kesalahan. Coba lagi.';
}

export function SettingsPage({ currentUser, onNotice }: SettingsPageProps) {
  const [tab, setTab] = useState<TabKey>('users');
  const [users, setUsers] = useState<StaffUser[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [policies, setPolicies] = useState<SlaPolicy[]>([]);
  const [hours, setHours] = useState<Record<string, string>>({});
  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const [staffForm, setStaffForm] = useState({
    name: '',
    email: '',
    role: 'TECHNICIAN' as 'TECHNICIAN' | 'ADMIN',
    password: '',
    phone: '',
  });
  const [categoryForm, setCategoryForm] = useState({
    code: '',
    name: '',
    description: '',
    isPhysical: true,
    requiresPhoto: true,
  });

  const loadAll = useCallback(async () => {
    setIsLoading(true);
    try {
      const [userData, categoryData, policyData] = await Promise.all([
        listUsers(),
        listCategories(),
        listSlaPolicies(),
      ]);
      setUsers(userData);
      setCategories(categoryData);
      setPolicies(policyData);
      setHours(Object.fromEntries(policyData.map((policy) => [policy.priority, String(policy.hours)])));
    } catch (error) {
      onNotice('error', 'Gagal memuat pengaturan', messageOf(error));
    } finally {
      setIsLoading(false);
    }
  }, [onNotice]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  async function submitStaff(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setIsSubmitting(true);
    try {
      await createStaff({
        name: staffForm.name.trim(),
        email: staffForm.email.trim(),
        role: staffForm.role,
        password: staffForm.password,
        phone: staffForm.phone.trim() || undefined,
      });
      setStaffForm({ name: '', email: '', role: 'TECHNICIAN', password: '', phone: '' });
      await loadAll();
      onNotice('success', 'Akun staf dibuat', 'Teknisi/admin baru dapat langsung masuk ke SINGA.');
    } catch (error) {
      onNotice('error', 'Gagal membuat akun', messageOf(error));
    } finally {
      setIsSubmitting(false);
    }
  }

  async function toggleUser(user: StaffUser) {
    try {
      await updateUser(user.id, {
        name: user.name,
        role: user.role,
        isActive: !user.isActive,
        programStudy: user.programStudy ?? undefined,
        phone: user.phone ?? undefined,
      });
      await loadAll();
      onNotice('success', 'Status akun diperbarui', `${user.name} kini ${user.isActive ? 'nonaktif' : 'aktif'}.`);
    } catch (error) {
      onNotice('error', 'Gagal memperbarui akun', messageOf(error));
    }
  }

  async function changeRole(user: StaffUser, role: AuthUser['role']) {
    try {
      await updateUser(user.id, {
        name: user.name,
        role,
        isActive: user.isActive,
        programStudy: user.programStudy ?? undefined,
        phone: user.phone ?? undefined,
      });
      await loadAll();
      onNotice('success', 'Role diperbarui', `Role ${user.name} berhasil diubah.`);
    } catch (error) {
      onNotice('error', 'Gagal mengubah role', messageOf(error));
    }
  }

  async function submitCategory(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setIsSubmitting(true);
    try {
      await createCategory({
        code: categoryForm.code.trim(),
        name: categoryForm.name.trim(),
        description: categoryForm.description.trim() || undefined,
        isActive: true,
        isPhysical: categoryForm.isPhysical,
        requiresPhoto: categoryForm.requiresPhoto,
      });
      setCategoryForm({ code: '', name: '', description: '', isPhysical: true, requiresPhoto: true });
      await loadAll();
      onNotice('success', 'Kategori dibuat', 'Kategori baru langsung tersedia pada formulir pengaduan.');
    } catch (error) {
      onNotice('error', 'Gagal membuat kategori', messageOf(error));
    } finally {
      setIsSubmitting(false);
    }
  }

  async function toggleCategory(category: Category) {
    try {
      await updateCategory(category.code, {
        name: category.name,
        description: category.description ?? undefined,
        isActive: !category.isActive,
        isPhysical: category.isPhysical,
        requiresPhoto: category.requiresPhoto,
      });
      await loadAll();
      onNotice('success', 'Kategori diperbarui', `${category.name} kini ${category.isActive ? 'nonaktif' : 'aktif'}.`);
    } catch (error) {
      onNotice('error', 'Gagal memperbarui kategori', messageOf(error));
    }
  }

  async function savePolicy(priority: TicketPriority) {
    const value = Number(hours[priority]);
    if (!Number.isInteger(value) || value < 1 || value > 168) {
      onNotice('error', 'Durasi SLA tidak valid', 'Gunakan bilangan bulat 1-168 jam.');
      return;
    }
    try {
      await updateSlaPolicy(priority, value);
      await loadAll();
      onNotice('success', 'SLA diperbarui', `Batas ${PRIORITY_LABELS[priority]} menjadi ${value} jam.`);
    } catch (error) {
      onNotice('error', 'Gagal memperbarui SLA', messageOf(error));
    }
  }

  return (
    <div className="page settings-page">
      <header className="page-head">
        <div>
          <div className="page-head-title"><h2>Pengaturan Sistem</h2></div>
          <p>Kelola akun staf, kategori pengaduan, dan kebijakan SLA.</p>
        </div>
      </header>

      <div className="tabs" role="tablist">
        {([
          ['users', 'Akun & Role'],
          ['categories', 'Kategori'],
          ['sla', 'Kebijakan SLA'],
        ] as Array<[TabKey, string]>).map(([key, label]) => (
          <button
            key={key}
            type="button"
            role="tab"
            aria-selected={tab === key}
            className={`tab${tab === key ? ' is-active' : ''}`}
            onClick={() => setTab(key)}
          >
            {label}
          </button>
        ))}
      </div>

      {isLoading ? <p className="state-message">Memuat pengaturan...</p> : null}

      {tab === 'users' && !isLoading ? (
        <div className="settings-layout">
          <section className="card form-card">
            <header className="card-head">
              <div><h3>Tambah akun staf</h3><p>Hanya admin yang dapat membuat teknisi atau admin.</p></div>
            </header>
            <form className="form-grid" onSubmit={submitStaff}>
              <label className="field field-wide">
                <span>Nama</span>
                <input value={staffForm.name} onChange={(event) => setStaffForm((current) => ({ ...current, name: event.target.value }))} />
              </label>
              <label className="field">
                <span>Email</span>
                <input type="email" value={staffForm.email} onChange={(event) => setStaffForm((current) => ({ ...current, email: event.target.value }))} />
              </label>
              <label className="field">
                <span>Role</span>
                <select value={staffForm.role} onChange={(event) => setStaffForm((current) => ({ ...current, role: event.target.value as 'TECHNICIAN' | 'ADMIN' }))}>
                  <option value="TECHNICIAN">Teknisi</option>
                  <option value="ADMIN">Admin</option>
                </select>
              </label>
              <label className="field">
                <span>Password awal</span>
                <input type="password" value={staffForm.password} onChange={(event) => setStaffForm((current) => ({ ...current, password: event.target.value }))} />
              </label>
              <label className="field">
                <span>No. HP</span>
                <input value={staffForm.phone} onChange={(event) => setStaffForm((current) => ({ ...current, phone: event.target.value }))} />
              </label>
              <div className="form-footer field-wide">
                <span className="muted">Minimal 8 karakter dengan huruf besar, kecil, dan angka.</span>
                <button type="submit" className="btn btn-primary" disabled={isSubmitting}>
                  <Icon name="plus" size={16} />
                  Buat akun
                </button>
              </div>
            </form>
          </section>

          <section className="card settings-list-card">
            <header className="card-head"><div><h3>Daftar pengguna</h3><p>{users.length} akun terdaftar.</p></div></header>
            <div className="settings-list">
              {users.map((user) => (
                <div className="settings-row" key={user.id}>
                  <span className="avatar avatar-xs">{user.name.slice(0, 1).toUpperCase()}</span>
                  <div className="settings-row-main">
                    <strong>{user.name}</strong>
                    <span>{user.email}{user.nim ? ` · ${user.nim}` : ''}</span>
                  </div>
                  <select
                    value={user.role}
                    onChange={(event) => void changeRole(user, event.target.value as AuthUser['role'])}
                    disabled={user.id === currentUser.id}
                    aria-label={`Role ${user.name}`}
                  >
                    <option value="REPORTER">Pelapor</option>
                    <option value="TECHNICIAN">Teknisi</option>
                    <option value="ADMIN">Admin</option>
                  </select>
                  <span className={`badge ${user.isActive ? 'badge-verify-accepted' : 'badge-verify-rejected'}`}>
                    {user.isActive ? 'Aktif' : 'Nonaktif'}
                  </span>
                  <button
                    type="button"
                    className="btn btn-secondary btn-xs"
                    onClick={() => void toggleUser(user)}
                    disabled={user.id === currentUser.id}
                  >
                    {user.isActive ? 'Nonaktifkan' : 'Aktifkan'}
                  </button>
                </div>
              ))}
            </div>
          </section>
        </div>
      ) : null}

      {tab === 'categories' && !isLoading ? (
        <div className="settings-layout">
          <section className="card form-card">
            <header className="card-head"><div><h3>Tambah kategori</h3><p>Kategori dinamis untuk formulir pengaduan.</p></div></header>
            <form className="form-grid" onSubmit={submitCategory}>
              <label className="field">
                <span>Kode</span>
                <input value={categoryForm.code} placeholder="LABORATORIUM" onChange={(event) => setCategoryForm((current) => ({ ...current, code: event.target.value }))} />
              </label>
              <label className="field">
                <span>Nama</span>
                <input value={categoryForm.name} placeholder="Laboratorium" onChange={(event) => setCategoryForm((current) => ({ ...current, name: event.target.value }))} />
              </label>
              <label className="field field-wide">
                <span>Deskripsi</span>
                <input value={categoryForm.description} onChange={(event) => setCategoryForm((current) => ({ ...current, description: event.target.value }))} />
              </label>
              <label className="check-field">
                <input type="checkbox" checked={categoryForm.isPhysical} onChange={(event) => setCategoryForm((current) => ({ ...current, isPhysical: event.target.checked, requiresPhoto: event.target.checked || current.requiresPhoto }))} />
                Fasilitas fisik
              </label>
              <label className="check-field">
                <input type="checkbox" checked={categoryForm.requiresPhoto} onChange={(event) => setCategoryForm((current) => ({ ...current, requiresPhoto: event.target.checked }))} />
                Wajib foto
              </label>
              <div className="form-footer field-wide">
                <span className="muted">Kode kategori unik, huruf kapital, angka, atau garis bawah.</span>
                <button type="submit" className="btn btn-primary" disabled={isSubmitting}>Tambah kategori</button>
              </div>
            </form>
          </section>

          <section className="card settings-list-card">
            <header className="card-head"><div><h3>Kategori pengaduan</h3><p>{categories.length} kategori.</p></div></header>
            <div className="settings-list">
              {categories.map((category) => (
                <div className="settings-row" key={category.code}>
                  <span className="settings-code">{category.code}</span>
                  <div className="settings-row-main">
                    <strong>{category.name}</strong>
                    <span>{category.isPhysical ? 'Fisik' : 'Non-fisik'}{category.requiresPhoto ? ' · wajib foto' : ''}</span>
                  </div>
                  <span className={`badge ${category.isActive ? 'badge-verify-accepted' : 'badge-verify-rejected'}`}>
                    {category.isActive ? 'Aktif' : 'Nonaktif'}
                  </span>
                  <button type="button" className="btn btn-secondary btn-xs" onClick={() => void toggleCategory(category)}>
                    {category.isActive ? 'Nonaktifkan' : 'Aktifkan'}
                  </button>
                </div>
              ))}
            </div>
          </section>
        </div>
      ) : null}

      {tab === 'sla' && !isLoading ? (
        <section className="card settings-list-card">
          <header className="card-head"><div><h3>Kebijakan SLA</h3><p>Batas waktu penanganan dihitung dari waktu laporan dibuat.</p></div></header>
          <div className="sla-settings">
            {policies.map((policy) => (
              <div className="sla-setting-row" key={policy.priority}>
                <span>{PRIORITY_LABELS[policy.priority]}</span>
                <input
                  type="number"
                  min={1}
                  max={168}
                  value={hours[policy.priority] ?? policy.hours}
                  onChange={(event) => setHours((current) => ({ ...current, [policy.priority]: event.target.value }))}
                />
                <span>jam</span>
                <button type="button" className="btn btn-secondary btn-xs" onClick={() => void savePolicy(policy.priority)}>
                  Simpan
                </button>
              </div>
            ))}
          </div>
        </section>
      ) : null}
    </div>
  );
}
