import React, { useEffect, useState } from 'react';
import type { SiteContent, SiteService } from '../site';

type Tab = 'content' | 'services' | 'contact' | 'design' | 'inquiries' | 'password';

async function api(path: string, options: RequestInit = {}, csrf = '') {
  const headers = new Headers(options.headers);
  if (options.body && !headers.has('Content-Type')) headers.set('Content-Type', 'application/json');
  if (csrf) headers.set('X-CSRF-Token', csrf);
  const response = await fetch(path, { ...options, headers, credentials: 'same-origin' });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error || 'Request failed.');
  return data;
}

function Field({ label, value, onChange, multiline = false }: { label: string; value: string; onChange: (value: string) => void; multiline?: boolean }) {
  const className = 'mt-1 w-full rounded-md border border-neutral-200 bg-white px-3 py-2 text-sm';
  return (
    <label className="block text-xs font-medium text-neutral-600">
      {label}
      {multiline ? (
        <textarea className={className} rows={3} value={value} onChange={(event) => onChange(event.target.value)} />
      ) : (
        <input className={className} value={value} onChange={(event) => onChange(event.target.value)} />
      )}
    </label>
  );
}

export function AdminApp() {
  const [booting, setBooting] = useState(true);
  const [setupRequired, setSetupRequired] = useState(false);
  const [email, setEmail] = useState('');
  const [csrf, setCsrf] = useState('');
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    api('/api/admin/session')
      .then((session) => {
        setEmail(session.email);
        setCsrf(session.csrfToken);
      })
      .catch(async () => {
        const status = await api('/api/admin/status').catch(() => ({ setupRequired: false }));
        setSetupRequired(Boolean(status.setupRequired));
      })
      .finally(() => setBooting(false));
  }, []);

  if (booting) return <main className="min-h-screen bg-neutral-50 p-6 text-sm">Loading admin…</main>;
  if (!email && setupRequired) return <SetupScreen onDone={(session) => { setEmail(session.email); setCsrf(session.csrfToken); setSetupRequired(false); }} />;
  if (!email) return <LoginScreen onDone={(session) => { setEmail(session.email); setCsrf(session.csrfToken); }} />;
  return <Dashboard email={email} csrf={csrf} notice={notice} error={error} setNotice={setNotice} setError={setError} onLogout={() => { setEmail(''); setCsrf(''); }} />;
}

function SetupScreen({ onDone }: { onDone: (session: { email: string; csrfToken: string }) => void }) {
  const [setupToken, setSetupToken] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');

  return (
    <AuthCard title="Create the owner account" error={error}>
      <p className="text-sm text-neutral-600">This page works only once, and only with the setup code from the hosting settings.</p>
      <Field label="Setup code" value={setupToken} onChange={setSetupToken} />
      <Field label="Email" value={email} onChange={setEmail} />
      <Field label="Password" value={password} onChange={setPassword} />
      <button className="w-full rounded-full bg-black px-4 py-2 text-sm font-semibold text-white" onClick={async () => {
        setError('');
        try {
          const session = await api('/api/admin/setup', { method: 'POST', body: JSON.stringify({ setupToken, email, password }) });
          onDone(session);
        } catch (err) {
          setError(err instanceof Error ? err.message : 'Setup failed.');
        }
      }}>Create account</button>
    </AuthCard>
  );
}

function LoginScreen({ onDone }: { onDone: (session: { email: string; csrfToken: string }) => void }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  return (
    <AuthCard title="Sign in" error={error}>
      <Field label="Email" value={email} onChange={setEmail} />
      <label className="block text-xs font-medium text-neutral-600">
        Password
        <input className="mt-1 w-full rounded-md border border-neutral-200 px-3 py-2 text-sm" type="password" value={password} onChange={(event) => setPassword(event.target.value)} />
      </label>
      <button className="w-full rounded-full bg-black px-4 py-2 text-sm font-semibold text-white" onClick={async () => {
        setError('');
        try {
          onDone(await api('/api/admin/login', { method: 'POST', body: JSON.stringify({ email, password }) }));
        } catch (err) {
          setError(err instanceof Error ? err.message : 'Sign-in failed.');
        }
      }}>Sign in</button>
    </AuthCard>
  );
}

function AuthCard({ title, error, children }: { title: string; error: string; children: React.ReactNode }) {
  return (
    <main className="flex min-h-screen items-center justify-center bg-neutral-50 px-4">
      <section className="w-full max-w-md space-y-4 rounded-2xl border border-neutral-200 bg-white p-6 shadow-sm">
        <p className="text-xs font-semibold tracking-wide">TRISTOR</p>
        <h1 className="text-2xl font-semibold">{title}</h1>
        {error ? <p className="rounded-md bg-neutral-100 px-3 py-2 text-sm" role="alert">{error}</p> : null}
        {children}
      </section>
    </main>
  );
}

function Dashboard({ email, csrf, notice, error, setNotice, setError, onLogout }: {
  email: string; csrf: string; notice: string; error: string;
  setNotice: (value: string) => void; setError: (value: string) => void; onLogout: () => void;
}) {
  const [tab, setTab] = useState<Tab>('content');
  const [content, setContent] = useState<SiteContent | null>(null);

  useEffect(() => {
    api('/api/admin/content', {}, csrf).then(setContent).catch((err) => setError(err.message));
  }, [csrf, setError]);

  const tabs: { id: Tab; label: string }[] = [
    { id: 'content', label: 'Site text' },
    { id: 'services', label: 'Services' },
    { id: 'contact', label: 'Contact' },
    { id: 'design', label: 'Design' },
    { id: 'inquiries', label: 'Inquiries' },
    { id: 'password', label: 'Password' },
  ];

  return (
    <div className="min-h-screen bg-neutral-50 text-black">
      <header className="border-b border-neutral-200 bg-white">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-3 px-4 py-4">
          <div>
            <p className="text-xs font-semibold tracking-wide">TRISTOR ADMIN</p>
            <p className="text-sm text-neutral-500">{email}</p>
          </div>
          <div className="flex gap-3 text-sm">
            <a href="/" className="underline">View site</a>
            <button className="underline" onClick={async () => {
              await api('/api/admin/logout', { method: 'POST' }, csrf);
              onLogout();
            }}>Sign out</button>
          </div>
        </div>
        <nav className="mx-auto flex max-w-5xl gap-2 overflow-x-auto px-4 pb-3">
          {tabs.map((item) => (
            <button key={item.id} onClick={() => setTab(item.id)} className={`rounded-full px-3 py-1.5 text-sm ${tab === item.id ? 'bg-black text-white' : 'bg-white border border-neutral-200'}`}>
              {item.label}
            </button>
          ))}
        </nav>
      </header>
      <main className="mx-auto max-w-5xl space-y-4 px-4 py-6">
        {notice ? <p className="rounded-md border border-neutral-200 bg-white px-3 py-2 text-sm">{notice}</p> : null}
        {error ? <p className="rounded-md border border-black px-3 py-2 text-sm" role="alert">{error}</p> : null}
        {!content ? <p className="text-sm">Loading content…</p> : null}
        {content && tab === 'content' ? <ContentEditor content={content} csrf={csrf} onSaved={(next) => { setContent(next); setNotice('Site text saved.'); setError(''); }} onError={setError} /> : null}
        {content && tab === 'services' ? <ServicesEditor content={content} csrf={csrf} onSaved={(next) => { setContent(next); setNotice('Services saved.'); setError(''); }} onError={setError} /> : null}
        {content && tab === 'contact' ? <ContactEditor content={content} csrf={csrf} onSaved={(next) => { setContent(next); setNotice('Contact details saved.'); setError(''); }} onError={setError} /> : null}
        {content && tab === 'design' ? <DesignEditor content={content} csrf={csrf} onSaved={(next) => { setContent(next); setNotice('Design saved.'); setError(''); }} onError={setError} /> : null}
        {tab === 'inquiries' ? <InquiriesPanel csrf={csrf} onNotice={setNotice} onError={setError} /> : null}
        {tab === 'password' ? <PasswordPanel csrf={csrf} onNotice={setNotice} onError={setError} /> : null}
      </main>
    </div>
  );
}

function ContentEditor({ content, csrf, onSaved, onError }: { content: SiteContent; csrf: string; onSaved: (content: SiteContent) => void; onError: (message: string) => void }) {
  const [draft, setDraft] = useState(content);
  const save = async () => {
    try {
      const result = await api('/api/admin/content', { method: 'PUT', body: JSON.stringify(draft) }, csrf);
      onSaved(result.content);
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Save failed.');
    }
  };
  return (
    <section className="space-y-4 rounded-2xl border border-neutral-200 bg-white p-4">
      <Field label="Page title" value={draft.seo.title} onChange={(title) => setDraft({ ...draft, seo: { ...draft.seo, title } })} />
      <Field label="Meta description" value={draft.seo.description} onChange={(description) => setDraft({ ...draft, seo: { ...draft.seo, description } })} multiline />
      <Field label="Short brand name" value={draft.brand.shortName} onChange={(shortName) => setDraft({ ...draft, brand: { ...draft.brand, shortName } })} />
      <Field label="Hero eyebrow" value={draft.hero.eyebrow} onChange={(eyebrow) => setDraft({ ...draft, hero: { ...draft.hero, eyebrow } })} />
      <Field label="Hero title" value={draft.hero.title} onChange={(title) => setDraft({ ...draft, hero: { ...draft.hero, title } })} />
      <Field label="Hero text" value={draft.hero.subtitle} onChange={(subtitle) => setDraft({ ...draft, hero: { ...draft.hero, subtitle } })} multiline />
      <Field label="Primary button" value={draft.hero.primaryCta} onChange={(primaryCta) => setDraft({ ...draft, hero: { ...draft.hero, primaryCta } })} />
      <Field label="Secondary button" value={draft.hero.secondaryCta} onChange={(secondaryCta) => setDraft({ ...draft, hero: { ...draft.hero, secondaryCta } })} />
      <Field label="About title" value={draft.about.title} onChange={(title) => setDraft({ ...draft, about: { ...draft.about, title } })} />
      <Field label="About text" value={draft.about.body} onChange={(body) => setDraft({ ...draft, about: { ...draft.about, body } })} multiline />
      {draft.about.principles.map((principle, index) => (
        <div key={index} className="grid gap-2 md:grid-cols-2">
          <Field label={`Point ${index + 1} title`} value={principle.title} onChange={(title) => {
            const principles = draft.about.principles.map((item, itemIndex) => itemIndex === index ? { ...item, title } : item);
            setDraft({ ...draft, about: { ...draft.about, principles } });
          }} />
          <Field label={`Point ${index + 1} text`} value={principle.body} onChange={(body) => {
            const principles = draft.about.principles.map((item, itemIndex) => itemIndex === index ? { ...item, body } : item);
            setDraft({ ...draft, about: { ...draft.about, principles } });
          }} />
        </div>
      ))}
      <Field label="Footer name" value={draft.footer.brand} onChange={(brand) => setDraft({ ...draft, footer: { ...draft.footer, brand } })} />
      <Field label="Footer location" value={draft.footer.location} onChange={(location) => setDraft({ ...draft, footer: { ...draft.footer, location } })} />
      <Field label="Copyright name" value={draft.footer.copyrightName} onChange={(copyrightName) => setDraft({ ...draft, footer: { ...draft.footer, copyrightName } })} />
      <button className="rounded-full bg-black px-4 py-2 text-sm font-semibold text-white" onClick={save}>Save site text</button>
    </section>
  );
}

function ServicesEditor({ content, csrf, onSaved, onError }: { content: SiteContent; csrf: string; onSaved: (content: SiteContent) => void; onError: (message: string) => void }) {
  const [drafts, setDrafts] = useState(content.services);
  useEffect(() => setDrafts(content.services), [content.services]);

  const saveService = async (service: SiteService) => {
    try {
      const result = await api(`/api/admin/services/${service.id}`, { method: 'PUT', body: JSON.stringify({ ...service, deliverables: service.deliverables }) }, csrf);
      onSaved(result.content);
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Save failed.');
    }
  };

  return (
    <section className="space-y-4">
      {drafts.map((service, index) => (
        <article key={service.id} className="space-y-3 rounded-2xl border border-neutral-200 bg-white p-4">
          <Field label="Title" value={service.title} onChange={(title) => setDrafts(drafts.map((item, itemIndex) => itemIndex === index ? { ...item, title } : item))} />
          <Field label="Description" value={service.summary} onChange={(summary) => setDrafts(drafts.map((item, itemIndex) => itemIndex === index ? { ...item, summary } : item))} multiline />
          <Field label="Labels, one per line" value={service.deliverables.join('\n')} onChange={(value) => setDrafts(drafts.map((item, itemIndex) => itemIndex === index ? { ...item, deliverables: value.split('\n') } : item))} multiline />
          <Field label="Tag" value={service.tag} onChange={(tag) => setDrafts(drafts.map((item, itemIndex) => itemIndex === index ? { ...item, tag } : item))} />
          <label className="block text-xs font-medium text-neutral-600">
            Icon
            <select className="mt-1 w-full rounded-md border border-neutral-200 px-3 py-2 text-sm" value={service.icon} onChange={(event) => setDrafts(drafts.map((item, itemIndex) => itemIndex === index ? { ...item, icon: event.target.value } : item))}>
              {(content.icons || []).map((icon) => <option key={icon}>{icon}</option>)}
            </select>
          </label>
          <ImagePicker csrf={csrf} onUploaded={(id) => setDrafts(drafts.map((item, itemIndex) => itemIndex === index ? { ...item, imageId: id } : item))} onError={onError} />
          <div className="flex flex-wrap gap-2">
            <button className="rounded-full bg-black px-3 py-1.5 text-sm text-white" onClick={() => saveService(drafts[index])}>Save</button>
            <button className="rounded-full border px-3 py-1.5 text-sm" onClick={async () => onSaved((await api(`/api/admin/services/${service.id}/move`, { method: 'POST', body: JSON.stringify({ direction: 'up' }) }, csrf)).content)}>Move up</button>
            <button className="rounded-full border px-3 py-1.5 text-sm" onClick={async () => onSaved((await api(`/api/admin/services/${service.id}/move`, { method: 'POST', body: JSON.stringify({ direction: 'down' }) }, csrf)).content)}>Move down</button>
            <button className="rounded-full border px-3 py-1.5 text-sm" onClick={async () => onSaved((await api(`/api/admin/services/${service.id}`, { method: 'DELETE' }, csrf)).content)}>Remove</button>
          </div>
        </article>
      ))}
      <button className="rounded-full border border-black px-4 py-2 text-sm" onClick={async () => {
        try {
          const result = await api('/api/admin/services', { method: 'POST', body: JSON.stringify({ title: 'New service', summary: 'Describe this service.', deliverables: [], tag: '05', icon: 'Boxes' }) }, csrf);
          onSaved(result.content);
        } catch (err) {
          onError(err instanceof Error ? err.message : 'Could not add a service.');
        }
      }}>Add service</button>
    </section>
  );
}

function ContactEditor({ content, csrf, onSaved, onError }: { content: SiteContent; csrf: string; onSaved: (content: SiteContent) => void; onError: (message: string) => void }) {
  const [draft, setDraft] = useState(content);
  return (
    <section className="space-y-3 rounded-2xl border border-neutral-200 bg-white p-4">
      <Field label="Email" value={draft.contact.email} onChange={(email) => setDraft({ ...draft, contact: { ...draft.contact, email } })} />
      <Field label="Phone" value={draft.contact.phone} onChange={(phone) => setDraft({ ...draft, contact: { ...draft.contact, phone } })} />
      <Field label="Location" value={draft.contact.location} onChange={(location) => setDraft({ ...draft, contact: { ...draft.contact, location } })} />
      <Field label="Contact heading" value={draft.contact.title} onChange={(title) => setDraft({ ...draft, contact: { ...draft.contact, title } })} />
      <Field label="Contact text" value={draft.contact.body} onChange={(body) => setDraft({ ...draft, contact: { ...draft.contact, body } })} multiline />
      <Field label="Social links, one per line as Label | https://..." value={draft.contact.socials.map((item) => `${item.label} | ${item.url}`).join('\n')} onChange={(value) => {
        const socials = value.split('\n').map((line) => {
          const [label, url] = line.split('|').map((part) => part.trim());
          return { label: label || '', url: url || '' };
        });
        setDraft({ ...draft, contact: { ...draft.contact, socials } });
      }} multiline />
      <button className="rounded-full bg-black px-4 py-2 text-sm font-semibold text-white" onClick={async () => {
        try {
          const result = await api('/api/admin/content', { method: 'PUT', body: JSON.stringify(draft) }, csrf);
          onSaved(result.content);
        } catch (err) {
          onError(err instanceof Error ? err.message : 'Save failed.');
        }
      }}>Save contact details</button>
    </section>
  );
}

function DesignEditor({ content, csrf, onSaved, onError }: { content: SiteContent; csrf: string; onSaved: (content: SiteContent) => void; onError: (message: string) => void }) {
  const [draft, setDraft] = useState(content);
  return (
    <section className="space-y-3 rounded-2xl border border-neutral-200 bg-white p-4">
      <Field label="Accent color" value={draft.design.accent} onChange={(accent) => setDraft({ ...draft, design: { ...draft.design, accent } })} />
      <Field label="Background color" value={draft.design.background} onChange={(background) => setDraft({ ...draft, design: { ...draft.design, background } })} />
      <Field label="Text color" value={draft.design.text} onChange={(text) => setDraft({ ...draft, design: { ...draft.design, text } })} />
      <label className="block text-xs font-medium text-neutral-600">
        Font
        <select className="mt-1 w-full rounded-md border border-neutral-200 px-3 py-2 text-sm" value={draft.design.font} onChange={(event) => setDraft({ ...draft, design: { ...draft.design, font: event.target.value } })}>
          {Object.entries(draft.fonts || {}).map(([key, font]) => <option key={key} value={key}>{(font as { label: string }).label}</option>)}
        </select>
      </label>
      <ImagePicker csrf={csrf} label="Logo" onUploaded={(logoMediaId) => setDraft({ ...draft, brand: { ...draft.brand, logoMediaId } })} onError={onError} />
      <ImagePicker csrf={csrf} label="Hero image" onUploaded={(imageMediaId) => setDraft({ ...draft, hero: { ...draft.hero, imageMediaId } })} onError={onError} />
      <ImagePicker csrf={csrf} label="About image" onUploaded={(imageMediaId) => setDraft({ ...draft, about: { ...draft.about, imageMediaId } })} onError={onError} />
      <button className="rounded-full bg-black px-4 py-2 text-sm font-semibold text-white" onClick={async () => {
        try {
          const result = await api('/api/admin/content', { method: 'PUT', body: JSON.stringify(draft) }, csrf);
          onSaved(result.content);
        } catch (err) {
          onError(err instanceof Error ? err.message : 'Save failed.');
        }
      }}>Save design</button>
    </section>
  );
}

function ImagePicker({ csrf, onUploaded, onError, label = 'Image' }: { csrf: string; onUploaded: (id: number) => void; onError: (message: string) => void; label?: string }) {
  return (
    <label className="block text-xs font-medium text-neutral-600">
      {label}
      <input className="mt-1 block w-full text-sm" type="file" accept="image/jpeg,image/png,image/webp,image/gif" onChange={async (event) => {
        const file = event.target.files?.[0];
        if (!file) return;
        const data = await new Promise<string>((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => resolve(String(reader.result || ''));
          reader.onerror = () => reject(new Error('Could not read the image.'));
          reader.readAsDataURL(file);
        });
        try {
          const result = await api('/api/admin/media', { method: 'POST', body: JSON.stringify({ filename: file.name, data }) }, csrf);
          onUploaded(result.id);
        } catch (err) {
          onError(err instanceof Error ? err.message : 'Upload failed.');
        }
      }} />
    </label>
  );
}

function InquiriesPanel({ csrf, onNotice, onError }: { csrf: string; onNotice: (value: string) => void; onError: (value: string) => void }) {
  const [rows, setRows] = useState<{ id: number; created_at: string; name: string; email: string; service_type: string; status: string }[]>([]);
  const [selected, setSelected] = useState<any>(null);

  const reload = () => api('/api/admin/inquiries', {}, csrf).then((data) => setRows(data.inquiries)).catch((err) => onError(err.message));
  useEffect(() => { reload(); }, [csrf]);

  return (
    <section className="space-y-4">
      <a className="inline-block rounded-full border border-black px-4 py-2 text-sm" href="/api/admin/inquiries.csv">Export CSV</a>
      <div className="overflow-x-auto rounded-2xl border border-neutral-200 bg-white">
        <table className="w-full text-left text-sm">
          <thead><tr className="border-b text-xs text-neutral-500"><th className="p-3">When</th><th className="p-3">Name</th><th className="p-3">Service</th><th className="p-3">Status</th></tr></thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.id} className="cursor-pointer border-b" onClick={async () => setSelected((await api(`/api/admin/inquiries/${row.id}`, {}, csrf)).inquiry)}>
                <td className="p-3">{String(row.created_at).replace('T', ' ').slice(0, 16)}</td>
                <td className="p-3">{row.name}</td>
                <td className="p-3">{row.service_type}</td>
                <td className="p-3">{row.status}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {selected ? (
        <article className="space-y-3 rounded-2xl border border-neutral-200 bg-white p-4">
          <h2 className="text-lg font-semibold">{selected.name}</h2>
          <p className="text-sm">{selected.email}</p>
          <p className="text-sm">{selected.service_type}</p>
          <p className="whitespace-pre-wrap text-sm">{selected.message}</p>
          <label className="block text-xs">Status
            <select className="mt-1 w-full rounded-md border px-3 py-2 text-sm" value={selected.status} onChange={(event) => setSelected({ ...selected, status: event.target.value })}>
              {['new', 'read', 'replied', 'archived'].map((status) => <option key={status}>{status}</option>)}
            </select>
          </label>
          <Field label="Private notes" value={selected.owner_notes || ''} onChange={(ownerNotes) => setSelected({ ...selected, owner_notes: ownerNotes })} multiline />
          <div className="flex gap-2">
            <button className="rounded-full bg-black px-4 py-2 text-sm text-white" onClick={async () => {
              await api(`/api/admin/inquiries/${selected.id}`, { method: 'PATCH', body: JSON.stringify({ status: selected.status, ownerNotes: selected.owner_notes || '' }) }, csrf);
              onNotice('Inquiry updated.');
              reload();
            }}>Save inquiry</button>
            <button className="rounded-full border px-4 py-2 text-sm" onClick={async () => {
              await api(`/api/admin/inquiries/${selected.id}`, { method: 'DELETE' }, csrf);
              setSelected(null);
              onNotice('Inquiry deleted.');
              reload();
            }}>Delete</button>
          </div>
        </article>
      ) : null}
    </section>
  );
}

function PasswordPanel({ csrf, onNotice, onError }: { csrf: string; onNotice: (value: string) => void; onError: (value: string) => void }) {
  const [currentPassword, setCurrentPassword] = useState('');
  const [nextPassword, setNextPassword] = useState('');
  return (
    <section className="max-w-md space-y-3 rounded-2xl border border-neutral-200 bg-white p-4">
      <Field label="Current password" value={currentPassword} onChange={setCurrentPassword} />
      <Field label="New password" value={nextPassword} onChange={setNextPassword} />
      <button className="rounded-full bg-black px-4 py-2 text-sm text-white" onClick={async () => {
        try {
          await api('/api/admin/password', { method: 'POST', body: JSON.stringify({ currentPassword, nextPassword }) }, csrf);
          onNotice('Password changed.');
        } catch (err) {
          onError(err instanceof Error ? err.message : 'Password change failed.');
        }
      }}>Change password</button>
    </section>
  );
}
