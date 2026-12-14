import { useState, type FormEvent } from 'react';
import { login, register } from '../../api/auth.api';
import { ApiError, setAuthToken } from '../../api/http';
import { Icon, type IconName } from '../../components/Icon';
import { SINGA } from '../../constants';
import type { AuthUser, RegisterPayload } from '../../types/auth';

interface LoginScreenProps {
  onAuthenticated: (user: AuthUser) => void;
}

interface DemoAccount {
  label: string;
  identifier: string;
  password: string;
  icon: IconName;
  tone: 'blue' | 'peach' | 'sage';
}

const DEMO_ACCOUNTS: DemoAccount[] = [
  { label: 'Pelapor', identifier: 'pelapor@campus.test', password: 'Pelapor#2026', icon: 'user', tone: 'blue' },
  { label: 'Teknisi', identifier: 'teknisi@campus.test', password: 'Teknisi#2026', icon: 'wrench', tone: 'peach' },
  { label: 'Admin', identifier: 'admin@campus.test', password: 'Admin#2026', icon: 'shield', tone: 'sage' },
];

const INITIAL_REGISTER: RegisterPayload = {
  name: '',
  nim: '',
  email: '',
  programStudy: '',
  phone: '',
  password: '',
  confirmPassword: '',
};

function errorMessage(error: unknown): string {
  if (error instanceof ApiError) {
    const details = Array.isArray(error.details)
      ? error.details
        .map((item) => (item && typeof item === 'object' && 'message' in item
          ? String((item as { message: unknown }).message)
          : null))
        .filter(Boolean)
        .join(', ')
      : '';
    return details ? `${error.message} ${details}` : error.message;
  }
  return 'Terjadi kesalahan. Coba lagi.';
}

function PasswordField({
  label,
  value,
  autoComplete,
  onChange,
}: {
  label: string;
  value: string;
  autoComplete: string;
  onChange: (value: string) => void;
}) {
  const [visible, setVisible] = useState(false);
  return (
    <label className="field">
      <span>{label}</span>
      <div className="input-with-icon">
        <Icon name="lock" size={18} />
        <input
          type={visible ? 'text' : 'password'}
          autoComplete={autoComplete}
          value={value}
          placeholder="Masukkan password"
          onChange={(event) => onChange(event.target.value)}
        />
        <button
          type="button"
          className="input-icon-btn"
          onClick={() => setVisible((current) => !current)}
          aria-label={visible ? 'Sembunyikan password' : 'Tampilkan password'}
        >
          <Icon name={visible ? 'eye' : 'lock'} size={17} />
        </button>
      </div>
    </label>
  );
}

export function LoginScreen({ onAuthenticated }: LoginScreenProps) {
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [registerForm, setRegisterForm] = useState<RegisterPayload>(INITIAL_REGISTER);
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function handleLogin(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setIsSubmitting(true);

    try {
      const result = await login({ identifier: identifier.trim(), password });
      setAuthToken(result.token);
      onAuthenticated(result.user);
    } catch (loginError) {
      setError(errorMessage(loginError));
    } finally {
      setIsSubmitting(false);
    }
  }

  function updateRegister<K extends keyof RegisterPayload>(field: K, value: RegisterPayload[K]) {
    setRegisterForm((current) => ({ ...current, [field]: value }));
    setError(null);
  }

  function validateRegistration(): string | null {
    if (registerForm.name.trim().length < 2) return 'Nama lengkap wajib diisi.';
    if (!/^[A-Za-z0-9]{5,20}$/.test(registerForm.nim.trim())) return 'NIM harus 5-20 huruf/angka.';
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(registerForm.email.trim())) return 'Format email tidak valid.';
    if (!registerForm.programStudy.trim()) return 'Program studi wajib diisi.';
    if (registerForm.password.length < 8) return 'Password minimal 8 karakter.';
    if (registerForm.password !== registerForm.confirmPassword) return 'Konfirmasi password tidak sesuai.';
    return null;
  }

  async function handleRegister(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const validation = validateRegistration();
    if (validation) {
      setError(validation);
      return;
    }

    setError(null);
    setIsSubmitting(true);
    try {
      const result = await register({
        ...registerForm,
        name: registerForm.name.trim(),
        nim: registerForm.nim.trim(),
        email: registerForm.email.trim(),
        programStudy: registerForm.programStudy.trim(),
        phone: registerForm.phone?.trim() || undefined,
      });
      setAuthToken(result.token);
      onAuthenticated(result.user);
    } catch (registerError) {
      setError(errorMessage(registerError));
    } finally {
      setIsSubmitting(false);
    }
  }

  function fillDemo(account: DemoAccount) {
    setIdentifier(account.identifier);
    setPassword(account.password);
    setError(null);
  }

  return (
    <div className="login-page">
      <section className="login-hero">
        <div className="login-brand">
          <span className="brand-mark" aria-hidden="true">S</span>
          <div>
            <strong>{SINGA.name}</strong>
            <span>{SINGA.longName}</span>
          </div>
        </div>

        <div className="login-hero-copy">
          <span className="login-pill">
            <Icon name="sparkle" size={15} />
            Satu pintu pengaduan kampus
          </span>
          <h1>Laporkan, pantau, dan selesaikan bersama SINGA.</h1>
          <p>
            Sampaikan kendala fasilitas kampus dengan aman, ikuti proses verifikasi,
            dan pantau penanganannya secara transparan.
          </p>

          <ul className="login-features">
            <li>
              <span className="login-feature-icon"><Icon name="shield" size={18} /></span>
              <div>
                <strong>Identitas pelapor terverifikasi</strong>
                <span>Data pelapor diambil aman dari sesi login, bukan isian bebas.</span>
              </div>
            </li>
            <li>
              <span className="login-feature-icon"><Icon name="check" size={18} /></span>
              <div>
                <strong>Verifikasi laporan</strong>
                <span>Admin memeriksa kelengkapan laporan sebelum diteruskan ke teknisi.</span>
              </div>
            </li>
            <li>
              <span className="login-feature-icon"><Icon name="clock" size={18} /></span>
              <div>
                <strong>Penanganan terukur</strong>
                <span>Setiap laporan memiliki prioritas dan batas waktu yang jelas.</span>
              </div>
            </li>
          </ul>
        </div>

        <div className="login-illustration" aria-hidden="true">
          <svg viewBox="0 0 440 280" role="presentation">
            <circle cx="362" cy="58" r="34" fill="#F8E1D5" />
            <circle cx="78" cy="46" r="17" fill="#DCE7F2" />
            <ellipse cx="220" cy="246" rx="196" ry="26" fill="#DCE9DF" />
            <rect x="84" y="164" width="56" height="82" rx="14" fill="#DCE9DF" />
            <rect x="300" y="176" width="58" height="70" rx="14" fill="#DCE7F2" />
            <rect x="126" y="120" width="188" height="126" rx="20" fill="#FFFFFF" />
            <rect x="126" y="120" width="188" height="36" rx="18" fill="#DCE7F2" />
            <rect x="196" y="192" width="48" height="54" rx="12" fill="#F8E1D5" />
            <rect x="148" y="170" width="32" height="24" rx="6" fill="#DCE9DF" />
            <rect x="260" y="170" width="32" height="24" rx="6" fill="#DCE9DF" />
            <path d="M220 80c18 0 28 12 28 26H192c0-14 10-26 28-26Z" fill="#F8E1D5" />
            <circle cx="210" cy="96" r="2" fill="#454545" />
            <circle cx="230" cy="96" r="2" fill="#454545" />
            <path d="m210 112 10 7 10-7" fill="none" stroke="#454545" strokeWidth="2" strokeLinecap="round" />
            <rect x="150" y="248" width="140" height="6" rx="3" fill="#DCE9DF" />
          </svg>
        </div>

        <p className="login-hero-foot">
          <Icon name="lock" size={14} />
          Sesi aman dengan token JWT yang diverifikasi server.
        </p>
      </section>

      <section className="login-panel-wrap">
        <div className="login-card">
          <div className="login-card-head">
            <span className="brand-mark brand-mark-lg" aria-hidden="true">S</span>
            <div>
              <h2>{mode === 'login' ? 'Masuk ke SINGA' : 'Daftar akun mahasiswa'}</h2>
              <p>
                {mode === 'login'
                  ? 'Gunakan email kampus atau NIM Anda.'
                  : 'Akun baru otomatis terdaftar sebagai pelapor.'}
              </p>
            </div>
          </div>

          {mode === 'login' ? (
            <>
              <form className="login-form" onSubmit={handleLogin} noValidate>
                <label className="field">
                  <span>Email atau NIM</span>
                  <div className="input-with-icon">
                    <Icon name="user" size={18} />
                    <input
                      type="text"
                      autoComplete="username"
                      value={identifier}
                      placeholder="nama@kampus.ac.id atau NIM"
                      onChange={(event) => setIdentifier(event.target.value)}
                    />
                  </div>
                </label>

                <PasswordField
                  label="Password"
                  value={password}
                  autoComplete="current-password"
                  onChange={setPassword}
                />

                {error ? (
                  <p className="login-error" role="alert">
                    <Icon name="alert" size={17} />
                    {error}
                  </p>
                ) : null}

                <button type="submit" className="btn btn-primary btn-block" disabled={isSubmitting}>
                  {isSubmitting ? 'Memproses...' : (
                    <>
                      Masuk
                      <Icon name="arrow-right" size={17} />
                    </>
                  )}
                </button>
              </form>

              <div className="demo-accounts">
                <div className="demo-head">
                  <span>Akun demo</span>
                  <small>Klik untuk isi otomatis</small>
                </div>
                <div className="demo-grid">
                  {DEMO_ACCOUNTS.map((account) => (
                    <button
                      key={account.identifier}
                      type="button"
                      className="demo-account"
                      onClick={() => fillDemo(account)}
                    >
                      <span className={`demo-avatar demo-avatar-${account.tone}`}>
                        <Icon name={account.icon} size={17} />
                      </span>
                      <span className="demo-text">
                        <strong>{account.label}</strong>
                        <small>{account.identifier}</small>
                      </span>
                    </button>
                  ))}
                </div>
              </div>

              <p className="login-switch">
                Belum memiliki akun?
                <button type="button" onClick={() => { setMode('register'); setError(null); }}>
                  Daftar sekarang
                </button>
              </p>
            </>
          ) : (
            <form className="login-form register-form" onSubmit={handleRegister} noValidate>
              <label className="field">
                <span>Nama lengkap</span>
                <div className="input-with-icon">
                  <Icon name="user" size={18} />
                  <input
                    type="text"
                    value={registerForm.name}
                    placeholder="Nama sesuai data kampus"
                    onChange={(event) => updateRegister('name', event.target.value)}
                  />
                </div>
              </label>

              <div className="form-grid form-grid-tight">
                <label className="field">
                  <span>NIM</span>
                  <input
                    type="text"
                    value={registerForm.nim}
                    placeholder="Contoh: 20260001"
                    onChange={(event) => updateRegister('nim', event.target.value)}
                  />
                </label>
                <label className="field">
                  <span>Program studi</span>
                  <input
                    type="text"
                    value={registerForm.programStudy}
                    placeholder="Contoh: Teknik Informatika"
                    onChange={(event) => updateRegister('programStudy', event.target.value)}
                  />
                </label>
              </div>

              <label className="field">
                <span>Email kampus</span>
                <div className="input-with-icon">
                  <Icon name="mail" size={18} />
                  <input
                    type="email"
                    autoComplete="email"
                    value={registerForm.email}
                    placeholder="nama@kampus.ac.id"
                    onChange={(event) => updateRegister('email', event.target.value)}
                  />
                </div>
              </label>

              <label className="field">
                <span>Nomor HP <small>(opsional)</small></span>
                <input
                  type="tel"
                  value={registerForm.phone}
                  placeholder="08xxxxxxxxxx"
                  onChange={(event) => updateRegister('phone', event.target.value)}
                />
              </label>

              <div className="form-grid form-grid-tight">
                <PasswordField
                  label="Password"
                  value={registerForm.password}
                  autoComplete="new-password"
                  onChange={(value) => updateRegister('password', value)}
                />
                <PasswordField
                  label="Konfirmasi password"
                  value={registerForm.confirmPassword}
                  autoComplete="new-password"
                  onChange={(value) => updateRegister('confirmPassword', value)}
                />
              </div>

              {error ? (
                <p className="login-error" role="alert">
                  <Icon name="alert" size={17} />
                  {error}
                </p>
              ) : null}

              <button type="submit" className="btn btn-primary btn-block" disabled={isSubmitting}>
                {isSubmitting ? 'Mendaftarkan...' : (
                  <>
                    Daftar dan masuk
                    <Icon name="arrow-right" size={17} />
                  </>
                )}
              </button>

              <p className="login-switch">
                Sudah memiliki akun?
                <button type="button" onClick={() => { setMode('login'); setError(null); }}>
                  Masuk di sini
                </button>
              </p>
            </form>
          )}

          <p className="login-foot">
            <Icon name="shield" size={14} />
            Identitas pelapor dan aktor audit diambil dari token server.
          </p>
        </div>
      </section>
    </div>
  );
}
