import {createHash} from 'node:crypto';
import {
  adminCount,
  clearLoginFailures,
  clearSessionCookie,
  createSession,
  destroySession,
  loadSession,
  loginLocked,
  recordLoginFailure,
  requireCsrf,
  setSessionCookie,
  setupTokenMatches,
  verifyPassword,
  hashPassword,
} from './auth.js';
import {cleanText, loadPublicContent, sanitizeService, sanitizeSettings} from './content.js';

const STATUSES = new Set(['new', 'read', 'replied', 'archived']);
const MAX_IMAGE_BYTES = 1536 * 1024;

function clientIp(req) {
  return req.ip || req.socket.remoteAddress || 'unknown';
}

function detectImage(buffer) {
  if (buffer.length >= 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) return 'image/jpeg';
  if (buffer.length >= 8 && buffer[0] === 0x89 && buffer[1] === 0x50 && buffer[2] === 0x4e && buffer[3] === 0x47) return 'image/png';
  if (buffer.length >= 6 && buffer.slice(0, 3).toString('ascii') === 'GIF') return 'image/gif';
  if (buffer.length >= 12 && buffer.slice(0, 4).toString('ascii') === 'RIFF' && buffer.slice(8, 12).toString('ascii') === 'WEBP') return 'image/webp';
  return '';
}

function csvCell(value) {
  const text = String(value ?? '');
  if (/[",\n]/.test(text)) return `"${text.replace(/"/g, '""')}"`;
  return text;
}

async function requireAdmin(pool, req, res, {write = false} = {}) {
  const session = await loadSession(pool, req);
  if (!session) {
    res.status(401).json({error: 'Sign in required.'});
    return null;
  }
  if (write && !requireCsrf(session, req)) {
    res.status(403).json({error: 'This request could not be verified. Refresh the page and try again.'});
    return null;
  }
  return session;
}

export function registerAdminRoutes(app, pool) {
  app.get('/api/admin/status', async (_req, res) => {
    try {
      const total = await adminCount(pool);
      res.json({setupRequired: total === 0, setupEnabled: Boolean(process.env.ADMIN_SETUP_TOKEN)});
    } catch (error) {
      console.error('Admin status failed', error);
      res.status(503).json({error: 'The admin area is unavailable.'});
    }
  });

  app.post('/api/admin/setup', async (req, res) => {
    try {
      if (await adminCount(pool) > 0) {
        res.status(409).json({error: 'An admin account already exists.'});
        return;
      }
      if (!setupTokenMatches(req.body?.setupToken)) {
        res.status(403).json({error: 'The setup code is not valid.'});
        return;
      }
      const email = cleanText(req.body?.email, 120).toLowerCase();
      const password = typeof req.body?.password === 'string' ? req.body.password : '';
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        res.status(400).json({error: 'Enter a valid email address.'});
        return;
      }
      if (password.length < 12 || password.length > 200) {
        res.status(400).json({error: 'Choose a password between 12 and 200 characters.'});
        return;
      }
      const passwordHash = await hashPassword(password);
      const [result] = await pool.execute('INSERT INTO admin_users (email, password_hash) VALUES (?, ?)', [email, passwordHash]);
      const session = await createSession(pool, result.insertId);
      setSessionCookie(req, res, session.token);
      res.status(201).json({ok: true, email, csrfToken: session.csrf});
    } catch (error) {
      console.error('Admin setup failed', error);
      res.status(503).json({error: 'The admin account could not be created.'});
    }
  });

  app.post('/api/admin/login', async (req, res) => {
    const ip = clientIp(req);
    if (loginLocked(ip)) {
      res.status(429).json({error: 'Too many sign-in attempts. Wait 15 minutes and try again.'});
      return;
    }
    try {
      const email = cleanText(req.body?.email, 120).toLowerCase();
      const password = typeof req.body?.password === 'string' ? req.body.password : '';
      const [rows] = await pool.execute('SELECT id, email, password_hash FROM admin_users WHERE email = ? LIMIT 1', [email]);
      const user = rows[0];
      const ok = user ? await verifyPassword(password, user.password_hash) : false;
      if (!ok) {
        recordLoginFailure(ip);
        res.status(401).json({error: 'Email or password is incorrect.'});
        return;
      }
      clearLoginFailures(ip);
      const session = await createSession(pool, user.id);
      setSessionCookie(req, res, session.token);
      res.json({ok: true, email: user.email, csrfToken: session.csrf});
    } catch (error) {
      console.error('Admin login failed', error);
      res.status(503).json({error: 'Sign-in is unavailable.'});
    }
  });

  app.post('/api/admin/logout', async (req, res) => {
    const session = await requireAdmin(pool, req, res, {write: true});
    if (!session) return;
    await destroySession(pool, req);
    clearSessionCookie(req, res);
    res.json({ok: true});
  });

  app.get('/api/admin/session', async (req, res) => {
    const session = await requireAdmin(pool, req, res);
    if (!session) return;
    res.json({email: session.email, csrfToken: session.csrf_token});
  });

  app.get('/api/admin/content', async (req, res) => {
    const session = await requireAdmin(pool, req, res);
    if (!session) return;
    res.json(await loadPublicContent(pool));
  });

  app.put('/api/admin/content', async (req, res) => {
    const session = await requireAdmin(pool, req, res, {write: true});
    if (!session) return;
    const settings = sanitizeSettings(req.body);
    await pool.execute('UPDATE site_settings SET content_json = ? WHERE id = 1', [JSON.stringify(settings)]);
    res.json({ok: true, content: await loadPublicContent(pool)});
  });

  app.post('/api/admin/services', async (req, res) => {
    const session = await requireAdmin(pool, req, res, {write: true});
    if (!session) return;
    const service = sanitizeService(req.body);
    if (!service.title || !service.summary) {
      res.status(400).json({error: 'A service needs a title and a description.'});
      return;
    }
    const [orderRows] = await pool.query('SELECT COALESCE(MAX(sort_order), -1) + 1 AS next_order FROM site_services');
    await pool.execute(
      `INSERT INTO site_services (slug, sort_order, title, summary, deliverables_json, tag, icon, image_id)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [service.slug, orderRows[0].next_order, service.title, service.summary, JSON.stringify(service.deliverables), service.tag, service.icon, service.imageId],
    );
    res.status(201).json({ok: true, content: await loadPublicContent(pool)});
  });

  app.put('/api/admin/services/:id', async (req, res) => {
    const session = await requireAdmin(pool, req, res, {write: true});
    if (!session) return;
    const id = Number(req.params.id);
    const service = sanitizeService(req.body);
    if (!Number.isInteger(id) || !service.title || !service.summary) {
      res.status(400).json({error: 'A service needs a title and a description.'});
      return;
    }
    await pool.execute(
      `UPDATE site_services SET title = ?, summary = ?, deliverables_json = ?, tag = ?, icon = ?, image_id = ? WHERE id = ?`,
      [service.title, service.summary, JSON.stringify(service.deliverables), service.tag, service.icon, service.imageId, id],
    );
    res.json({ok: true, content: await loadPublicContent(pool)});
  });

  app.post('/api/admin/services/:id/move', async (req, res) => {
    const session = await requireAdmin(pool, req, res, {write: true});
    if (!session) return;
    const id = Number(req.params.id);
    const direction = req.body?.direction === 'up' ? -1 : 1;
    const [rows] = await pool.query('SELECT id FROM site_services ORDER BY sort_order ASC, id ASC');
    const index = rows.findIndex((row) => row.id === id);
    const swapWith = index + direction;
    if (index === -1 || swapWith < 0 || swapWith >= rows.length) {
      res.json({ok: true, content: await loadPublicContent(pool)});
      return;
    }
    const ordered = rows.map((row) => row.id);
    [ordered[index], ordered[swapWith]] = [ordered[swapWith], ordered[index]];
    for (const [sortOrder, serviceId] of ordered.entries()) {
      await pool.execute('UPDATE site_services SET sort_order = ? WHERE id = ?', [sortOrder, serviceId]);
    }
    res.json({ok: true, content: await loadPublicContent(pool)});
  });

  app.delete('/api/admin/services/:id', async (req, res) => {
    const session = await requireAdmin(pool, req, res, {write: true});
    if (!session) return;
    const [countRows] = await pool.query('SELECT COUNT(*) AS total FROM site_services');
    if (Number(countRows[0].total) <= 1) {
      res.status(400).json({error: 'Keep at least one service.'});
      return;
    }
    await pool.execute('DELETE FROM site_services WHERE id = ?', [Number(req.params.id)]);
    res.json({ok: true, content: await loadPublicContent(pool)});
  });

  app.post('/api/admin/media', async (req, res) => {
    const session = await requireAdmin(pool, req, res, {write: true});
    if (!session) return;
    const filename = cleanText(req.body?.filename, 180) || 'upload';
    const encoded = typeof req.body?.data === 'string' ? req.body.data.replace(/^data:[^;]+;base64,/, '') : '';
    let buffer;
    try {
      buffer = Buffer.from(encoded, 'base64');
    } catch {
      res.status(400).json({error: 'The image could not be read.'});
      return;
    }
    if (!buffer.length || buffer.length > MAX_IMAGE_BYTES) {
      res.status(400).json({error: 'Use a JPEG, PNG, WebP, or GIF image up to 1.5 MB.'});
      return;
    }
    const mime = detectImage(buffer);
    if (!mime) {
      res.status(400).json({error: 'Use a JPEG, PNG, WebP, or GIF image up to 1.5 MB.'});
      return;
    }
    const sha256 = createHash('sha256').update(buffer).digest('hex');
    const [result] = await pool.execute(
      'INSERT INTO site_media (filename, mime, byte_size, sha256, bytes) VALUES (?, ?, ?, ?, ?)',
      [filename, mime, buffer.length, sha256, buffer],
    );
    res.status(201).json({ok: true, id: result.insertId, url: `/media/${result.insertId}`});
  });

  app.get('/api/admin/inquiries', async (req, res) => {
    const session = await requireAdmin(pool, req, res);
    if (!session) return;
    const [rows] = await pool.query(
      `SELECT id, created_at, name, email, service_type, status
       FROM contact_inquiries ORDER BY created_at DESC, id DESC`,
    );
    res.json({inquiries: rows});
  });

  app.get('/api/admin/inquiries.csv', async (req, res) => {
    const session = await requireAdmin(pool, req, res);
    if (!session) return;
    const [rows] = await pool.query(
      `SELECT id, created_at, name, email, service_type, message, status, owner_notes
       FROM contact_inquiries ORDER BY created_at DESC, id DESC`,
    );
    const header = ['id', 'created_at', 'name', 'email', 'service_type', 'message', 'status', 'owner_notes'];
    const lines = [header.join(',')].concat(rows.map((row) => header.map((key) => csvCell(row[key])).join(',')));
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="inquiries.csv"');
    res.send(lines.join('\n'));
  });

  app.get('/api/admin/inquiries/:id', async (req, res) => {
    const session = await requireAdmin(pool, req, res);
    if (!session) return;
    const [rows] = await pool.execute('SELECT * FROM contact_inquiries WHERE id = ? LIMIT 1', [Number(req.params.id)]);
    if (!rows[0]) {
      res.status(404).json({error: 'Inquiry not found.'});
      return;
    }
    res.json({inquiry: rows[0]});
  });

  app.patch('/api/admin/inquiries/:id', async (req, res) => {
    const session = await requireAdmin(pool, req, res, {write: true});
    if (!session) return;
    const status = STATUSES.has(req.body?.status) ? req.body.status : null;
    const notes = typeof req.body?.ownerNotes === 'string' ? cleanText(req.body.ownerNotes, 2000) : null;
    if (!status && notes === null) {
      res.status(400).json({error: 'Nothing to update.'});
      return;
    }
    if (status) {
      await pool.execute('UPDATE contact_inquiries SET status = ? WHERE id = ?', [status, Number(req.params.id)]);
    }
    if (notes !== null) {
      await pool.execute('UPDATE contact_inquiries SET owner_notes = ? WHERE id = ?', [notes, Number(req.params.id)]);
    }
    res.json({ok: true});
  });

  app.delete('/api/admin/inquiries/:id', async (req, res) => {
    const session = await requireAdmin(pool, req, res, {write: true});
    if (!session) return;
    await pool.execute('DELETE FROM contact_inquiries WHERE id = ?', [Number(req.params.id)]);
    res.json({ok: true});
  });

  app.post('/api/admin/password', async (req, res) => {
    const session = await requireAdmin(pool, req, res, {write: true});
    if (!session) return;
    const currentPassword = typeof req.body?.currentPassword === 'string' ? req.body.currentPassword : '';
    const nextPassword = typeof req.body?.nextPassword === 'string' ? req.body.nextPassword : '';
    if (nextPassword.length < 12 || nextPassword.length > 200) {
      res.status(400).json({error: 'Choose a password between 12 and 200 characters.'});
      return;
    }
    const [rows] = await pool.execute('SELECT password_hash FROM admin_users WHERE id = ? LIMIT 1', [session.user_id]);
    if (!rows[0] || !(await verifyPassword(currentPassword, rows[0].password_hash))) {
      res.status(401).json({error: 'The current password is incorrect.'});
      return;
    }
    const passwordHash = await hashPassword(nextPassword);
    await pool.execute('UPDATE admin_users SET password_hash = ? WHERE id = ?', [passwordHash, session.user_id]);
    await pool.execute('DELETE FROM admin_sessions WHERE user_id = ? AND id <> ?', [session.user_id, session.id]);
    res.json({ok: true});
  });
}
