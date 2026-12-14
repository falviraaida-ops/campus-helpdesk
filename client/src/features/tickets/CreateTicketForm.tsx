import { useMemo, useState, type FormEvent } from 'react';
import { Icon } from '../../components/Icon';
import { PRIORITY_HOURS, PRIORITY_LABELS } from '../../constants';
import type { AuthUser } from '../../types/auth';
import type { Category, CreateTicketPayload, TicketPriority } from '../../types/ticket';

interface CreateTicketFormProps {
  user: AuthUser;
  categories: Category[];
  onCreate: (payload: CreateTicketPayload) => Promise<boolean>;
}

interface FormState {
  title: string;
  categoryCode: string;
  location: string;
  facilityName: string;
  description: string;
  priority: TicketPriority;
}

const INITIAL_STATE: FormState = {
  title: '',
  categoryCode: 'BUILDING',
  location: '',
  facilityName: '',
  description: '',
  priority: 'MEDIUM',
};

const ACCEPTED_TYPES = ['image/jpeg', 'image/png', 'application/pdf'];
const MAX_SIZE = 5 * 1024 * 1024;

export function CreateTicketForm({ user, categories, onCreate }: CreateTicketFormProps) {
  const [form, setForm] = useState<FormState>(INITIAL_STATE);
  const [attachment, setAttachment] = useState<File | null>(null);
  const [errors, setErrors] = useState<Partial<Record<keyof FormState | 'attachment', string>>>({});
  const [isSubmitting, setIsSubmitting] = useState(false);

  const activeCategories = useMemo(
    () => categories.filter((category) => category.isActive),
    [categories],
  );
  const selectedCategory = activeCategories.find((category) => category.code === form.categoryCode)
    ?? activeCategories[0];

  function updateField<K extends keyof FormState>(field: K, value: FormState[K]) {
    setForm((current) => ({ ...current, [field]: value }));
    setErrors((current) => ({ ...current, [field]: undefined }));
  }

  function selectCategory(code: string) {
    const category = activeCategories.find((item) => item.code === code);
    setForm((current) => ({
      ...current,
      categoryCode: code,
      facilityName: category?.isPhysical ? current.facilityName : '',
    }));
    setErrors((current) => ({ ...current, categoryCode: undefined, facilityName: undefined, attachment: undefined }));
  }

  function handleFile(file: File | null) {
    setErrors((current) => ({ ...current, attachment: undefined }));
    if (!file) {
      setAttachment(null);
      return;
    }
    if (!ACCEPTED_TYPES.includes(file.type)) {
      setErrors((current) => ({ ...current, attachment: 'Hanya JPG, JPEG, PNG, atau PDF yang diperbolehkan.' }));
      return;
    }
    if (file.size > MAX_SIZE) {
      setErrors((current) => ({ ...current, attachment: 'Ukuran file maksimal 5 MB.' }));
      return;
    }
    setAttachment(file);
  }

  function validate(): boolean {
    const nextErrors: Partial<Record<keyof FormState | 'attachment', string>> = {};
    if (!form.title.trim()) nextErrors.title = 'Judul wajib diisi.';
    if (!form.location.trim()) nextErrors.location = 'Lokasi wajib diisi.';
    if (!form.description.trim()) nextErrors.description = 'Deskripsi wajib diisi.';
    if (!selectedCategory) nextErrors.categoryCode = 'Pilih kategori.';
    if (selectedCategory?.isPhysical && !form.facilityName.trim()) {
      nextErrors.facilityName = 'Nama fasilitas wajib diisi.';
    }
    if (selectedCategory?.requiresPhoto && !attachment) {
      nextErrors.attachment = 'Foto bukti wajib dilampirkan untuk kategori ini.';
    }
    setErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!validate() || !selectedCategory) return;

    setIsSubmitting(true);
    const created = await onCreate({
      title: form.title.trim(),
      categoryCode: selectedCategory.code,
      location: form.location.trim(),
      facilityName: selectedCategory.isPhysical ? form.facilityName.trim() : undefined,
      description: form.description.trim(),
      priority: form.priority,
      attachment,
    });
    setIsSubmitting(false);

    if (created) {
      setForm(INITIAL_STATE);
      setAttachment(null);
      setErrors({});
    }
  }

  return (
    <div className="create-layout">
      <section className="card form-card">
        <header className="card-head">
          <div className="card-head-with-icon">
            <span className="card-icon"><Icon name="ticket" size={20} /></span>
            <div>
              <h3>Formulir Pengaduan</h3>
              <p>Identitas Anda terisi otomatis dari akun yang sedang masuk.</p>
            </div>
          </div>
        </header>

        <form className="form-grid" onSubmit={handleSubmit} noValidate>
          <section className="identity-box field-wide">
            <div className="identity-head">
              <span className="identity-icon"><Icon name="shield" size={18} /></span>
              <div>
                <strong>Identitas pelapor</strong>
                <span>Data ini tidak dapat diubah dari formulir.</span>
              </div>
            </div>
            <dl className="identity-grid">
              <div><dt>Nama</dt><dd>{user.name}</dd></div>
              <div><dt>NIM</dt><dd>{user.nim ?? '-'}</dd></div>
              <div><dt>Email</dt><dd>{user.email}</dd></div>
              <div><dt>Program studi</dt><dd>{user.programStudy ?? '-'}</dd></div>
              <div><dt>No. HP</dt><dd>{user.phone ?? '-'}</dd></div>
            </dl>
          </section>

          <label className="field field-wide">
            <span>Judul pengaduan</span>
            <input
              type="text"
              value={form.title}
              maxLength={150}
              placeholder="Contoh: AC ruang 302 tidak dingin"
              onChange={(event) => updateField('title', event.target.value)}
            />
            {errors.title ? <em className="field-error">{errors.title}</em> : null}
          </label>

          <label className="field">
            <span>Kategori</span>
            <select value={selectedCategory?.code ?? ''} onChange={(event) => selectCategory(event.target.value)}>
              {activeCategories.map((category) => (
                <option key={category.code} value={category.code}>{category.name}</option>
              ))}
            </select>
            {errors.categoryCode ? <em className="field-error">{errors.categoryCode}</em> : null}
          </label>

          <label className="field">
            <span>Prioritas</span>
            <select
              value={form.priority}
              onChange={(event) => updateField('priority', event.target.value as TicketPriority)}
            >
              {(Object.keys(PRIORITY_LABELS) as TicketPriority[]).map((priority) => (
                <option key={priority} value={priority}>{PRIORITY_LABELS[priority]}</option>
              ))}
            </select>
          </label>

          {selectedCategory?.isPhysical ? (
            <label className="field">
              <span>Nama fasilitas</span>
              <input
                type="text"
                value={form.facilityName}
                maxLength={150}
                placeholder="Contoh: AC Ruang 302"
                onChange={(event) => updateField('facilityName', event.target.value)}
              />
              {errors.facilityName ? <em className="field-error">{errors.facilityName}</em> : null}
            </label>
          ) : null}

          <label className={`field${selectedCategory?.isPhysical ? '' : ' field-wide'}`}>
            <span>Lokasi</span>
            <input
              type="text"
              value={form.location}
              maxLength={200}
              placeholder="Contoh: Gedung A, Ruang 302"
              onChange={(event) => updateField('location', event.target.value)}
            />
            {errors.location ? <em className="field-error">{errors.location}</em> : null}
          </label>

          <label className="field field-wide">
            <span>Deskripsi</span>
            <textarea
              rows={5}
              value={form.description}
              maxLength={5000}
              placeholder="Jelaskan kerusakan atau kendala secara singkat dan jelas."
              onChange={(event) => updateField('description', event.target.value)}
            />
            {errors.description ? <em className="field-error">{errors.description}</em> : null}
          </label>

          <div className="field field-wide">
            <span>
              Lampiran {selectedCategory?.requiresPhoto ? '(wajib)' : '(opsional)'}
            </span>
            <label className={`upload-box${errors.attachment ? ' has-error' : ''}`}>
              <input
                type="file"
                accept=".jpg,.jpeg,.png,.pdf,image/jpeg,image/png,application/pdf"
                onChange={(event) => handleFile(event.target.files?.[0] ?? null)}
              />
              <span className="upload-icon"><Icon name="upload" size={22} /></span>
              <span className="upload-copy">
                <strong>{attachment ? attachment.name : 'Pilih foto atau dokumen'}</strong>
                <small>
                  {attachment
                    ? `${(attachment.size / 1024 / 1024).toFixed(2)} MB · siap diunggah`
                    : 'JPG, JPEG, PNG, atau PDF · maksimal 5 MB'}
                </small>
              </span>
              <span className="upload-action">Pilih file</span>
            </label>
            {attachment ? (
              <button type="button" className="link-btn upload-remove" onClick={() => setAttachment(null)}>
                <Icon name="close" size={14} />
                Hapus lampiran
              </button>
            ) : null}
            {errors.attachment ? <em className="field-error">{errors.attachment}</em> : null}
          </div>

          <div className="form-footer field-wide">
            <p className="muted">
              Laporan akan masuk ke antrean verifikasi admin sebelum diteruskan ke teknisi.
            </p>
            <button type="submit" className="btn btn-primary" disabled={isSubmitting}>
              {isSubmitting ? 'Mengirim...' : (
                <>
                  <Icon name="plus" size={16} />
                  Kirim Pengaduan
                </>
              )}
            </button>
          </div>
        </form>
      </section>

      <aside className="create-aside">
        <section className="card info-card">
          <span className="info-icon info-icon-blue"><Icon name="clock" size={20} /></span>
          <h3>Batas penanganan</h3>
          <p>Server menghitung tenggat berdasarkan prioritas laporan.</p>
          <ul className="sla-pills">
            {(Object.keys(PRIORITY_HOURS) as TicketPriority[]).map((priority) => (
              <li key={priority} className={`sla-pill sla-pill-${priority.toLowerCase()}`}>
                <span>{PRIORITY_LABELS[priority]}</span>
                <strong>{PRIORITY_HOURS[priority]} jam</strong>
              </li>
            ))}
          </ul>
        </section>

        <section className="card info-card info-card-soft">
          <span className="info-icon info-icon-sage"><Icon name="sparkle" size={20} /></span>
          <h3>Alur SINGA</h3>
          <ol className="tips-list steps-list">
            <li><Icon name="plus" size={15} />Laporan dikirim dan menunggu verifikasi admin.</li>
            <li><Icon name="check" size={15} />Laporan yang lengkap diteruskan ke teknisi.</li>
            <li><Icon name="wrench" size={15} />Teknisi menangani dan memperbarui status.</li>
            <li><Icon name="star" size={15} />Anda dapat menilai hasil penanganan.</li>
          </ol>
        </section>
      </aside>
    </div>
  );
}
