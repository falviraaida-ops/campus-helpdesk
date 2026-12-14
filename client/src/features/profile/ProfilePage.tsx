import { useState, type FormEvent } from 'react';
import { changePassword, updateProfile } from '../../api/auth.api';
import { ApiError } from '../../api/http';
import { Icon } from '../../components/Icon';
import { ROLE_LABELS, type AuthUser } from '../../types/auth';

interface ProfilePageProps {
  user: AuthUser;
  onUpdated: (user: AuthUser) => void;
  onNotice: (kind: 'success' | 'error' | 'info', title: string, message: string) => void;
}

function messageOf(error: unknown): string {
  return error instanceof ApiError ? error.message : 'Terjadi kesalahan. Coba lagi.';
}

export function ProfilePage({ user, onUpdated, onNotice }: ProfilePageProps) {
  const [profile, setProfile] = useState({
    name: user.name,
    programStudy: user.programStudy ?? '',
    phone: user.phone ?? '',
  });
  const [passwords, setPasswords] = useState({
    currentPassword: '',
    newPassword: '',
    confirmPassword: '',
  });
  const [showPasswords, setShowPasswords] = useState(false);
  const [isSavingProfile, setIsSavingProfile] = useState(false);
  const [isSavingPassword, setIsSavingPassword] = useState(false);

  async function saveProfile(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setIsSavingProfile(true);
    try {
      const updated = await updateProfile({
        name: profile.name.trim(),
        programStudy: profile.programStudy.trim(),
        phone: profile.phone.trim() || undefined,
      });
      onUpdated(updated);
      onNotice('success', 'Profil diperbarui', 'Perubahan data profil berhasil disimpan.');
    } catch (error) {
      onNotice('error', 'Gagal memperbarui profil', messageOf(error));
    } finally {
      setIsSavingProfile(false);
    }
  }

  async function savePassword(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (passwords.newPassword !== passwords.confirmPassword) {
      onNotice('error', 'Password belum cocok', 'Konfirmasi password baru tidak sesuai.');
      return;
    }
    setIsSavingPassword(true);
    try {
      await changePassword(passwords);
      setPasswords({ currentPassword: '', newPassword: '', confirmPassword: '' });
      onNotice('success', 'Password diperbarui', 'Gunakan password baru pada login berikutnya.');
    } catch (error) {
      onNotice('error', 'Gagal mengubah password', messageOf(error));
    } finally {
      setIsSavingPassword(false);
    }
  }

  return (
    <div className="page profile-page">
      <header className="page-head">
        <div>
          <div className="page-head-title">
            <h2>Profil Saya</h2>
            <span className="count-chip">{ROLE_LABELS[user.role]}</span>
          </div>
          <p>Kelola data kontak dan keamanan akun SINGA Anda.</p>
        </div>
      </header>

      <div className="profile-layout">
        <aside className="card profile-card">
          <span className="profile-avatar" aria-hidden="true">
            {user.name.split(' ').map((part) => part[0]).slice(0, 2).join('').toUpperCase()}
          </span>
          <h3>{user.name}</h3>
          <span className={`badge ${user.role === 'ADMIN' ? 'badge-role-admin' : user.role === 'TECHNICIAN' ? 'badge-role-tech' : 'badge-role-reporter'}`}>
            {ROLE_LABELS[user.role]}
          </span>
          <dl className="profile-facts">
            {user.role === 'TECHNICIAN' ? (
              <div>
                <dt>Bidang Keahlian</dt>
                <dd>{user.programStudy || '-'}</dd>
              </div>
            ) : null}
            {user.role === 'REPORTER' ? (
              <>
                <div>
                  <dt>NIM</dt>
                  <dd>{user.nim ?? '-'}</dd>
                </div>
                <div>
                  <dt>Program Studi</dt>
                  <dd>{user.programStudy ?? '-'}</dd>
                </div>
              </>
            ) : null}

            <div>
              <dt>Email</dt>
              <dd>{user.email}</dd>
            </div>
            <div>
              <dt>Status akun</dt>
              <dd>{user.isActive ? 'Aktif' : 'Nonaktif'}</dd>
            </div>
            <div>
              <dt>Verifikasi email</dt>
              <dd>{user.emailVerified ? 'Terverifikasi' : 'Belum diverifikasi'}</dd>
            </div>
          </dl>
        </aside>

        <div className="profile-forms">
          <section className="card form-card">
            <header className="card-head">
              <div>
                <h3>Data profil</h3>
                <p>NIM dan email kampus tidak dapat diubah sendiri.</p>
              </div>
            </header>
            <form className="form-grid" onSubmit={saveProfile} noValidate>
              <label className="field field-wide">
                <span>Nama lengkap</span>
                <input
                  type="text"
                  value={profile.name}
                  onChange={(event) => setProfile((current) => ({ ...current, name: event.target.value }))}
                />
              </label>
              <label className="field">
                <span>{user.role === 'TECHNICIAN' ? 'Bidang Keahlian' : 'Program studi'}</span>
                <input
                  type="text"
                  value={profile.programStudy}
                  onChange={(event) => setProfile((current) => ({ ...current, programStudy: event.target.value }))}
                />
              </label>
              <label className="field">
                <span>Nomor HP</span>
                <input
                  type="tel"
                  value={profile.phone}
                  placeholder="08xxxxxxxxxx"
                  onChange={(event) => setProfile((current) => ({ ...current, phone: event.target.value }))}
                />
              </label>
              <div className="form-footer field-wide">
                <p className="muted">Perubahan dicatat pada audit log pengguna.</p>
                <button type="submit" className="btn btn-primary" disabled={isSavingProfile}>
                  <Icon name="check" size={16} />
                  {isSavingProfile ? 'Menyimpan...' : 'Simpan profil'}
                </button>
              </div>
            </form>
          </section>

          <section className="card form-card">
            <header className="card-head">
              <div>
                <h3>Keamanan akun</h3>
                <p>Gunakan kombinasi huruf besar, kecil, dan angka.</p>
              </div>
              <button
                type="button"
                className="icon-btn"
                onClick={() => setShowPasswords((current) => !current)}
                aria-label={showPasswords ? 'Sembunyikan password' : 'Tampilkan password'}
              >
                <Icon name="eye" size={18} />
              </button>
            </header>
            <form className="form-grid" onSubmit={savePassword} noValidate>
              <label className="field field-wide">
                <span>Password saat ini</span>
                <input
                  type={showPasswords ? 'text' : 'password'}
                  value={passwords.currentPassword}
                  onChange={(event) => setPasswords((current) => ({ ...current, currentPassword: event.target.value }))}
                />
              </label>
              <label className="field">
                <span>Password baru</span>
                <input
                  type={showPasswords ? 'text' : 'password'}
                  value={passwords.newPassword}
                  onChange={(event) => setPasswords((current) => ({ ...current, newPassword: event.target.value }))}
                />
              </label>
              <label className="field">
                <span>Konfirmasi password baru</span>
                <input
                  type={showPasswords ? 'text' : 'password'}
                  value={passwords.confirmPassword}
                  onChange={(event) => setPasswords((current) => ({ ...current, confirmPassword: event.target.value }))}
                />
              </label>
              <div className="form-footer field-wide">
                <p className="muted">Password lama tetap berlaku sampai perubahan berhasil.</p>
                <button type="submit" className="btn btn-secondary" disabled={isSavingPassword}>
                  {isSavingPassword ? 'Menyimpan...' : 'Ubah password'}
                </button>
              </div>
            </form>
          </section>
        </div>
      </div>
    </div>
  );
}
