import 'dotenv/config';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import express from 'express';
import helmet from 'helmet';
import mysql from 'mysql2/promise';
import nodemailer from 'nodemailer';
import {registerAdminRoutes} from './server/admin.js';
import {ensureAuthTables} from './server/auth.js';
import {ensureContentTables, escapeHtml, loadPublicContent, seedContent} from './server/content.js';
import {DEFAULT_SERVICES, FONT_CHOICES} from './server/seed.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const distDir = path.join(__dirname, 'dist');

const RATE_WINDOW_MS = 15 * 60 * 1000;
const RATE_MAX = 5;
const hits = new Map();

function requiredEnv(name) {
  const value = process.env[name];
  if (!value) {
    throw new Error(`Missing required environment variable ${name}`);
  }
  return value;
}

// decodeURIComponent throws on a lone "%". Keep the raw text in that case
// so a password that was not percent-encoded can still be used.
function decodeUrlPart(value) {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

// mysql://user:password@host:port/database
// The password may contain @, :, /, or %. Hostinger percent-encodes those;
// this also accepts them raw by splitting on the last @.
function parseDatabaseUrl(raw) {
  const trimmed = raw.trim();
  const scheme = trimmed.match(/^(mysql|mysql2|mariadb):\/\/(.*)$/i);
  if (!scheme) {
    throw new Error('DATABASE_URL must start with mysql://');
  }

  const rest = scheme[2];
  const at = rest.lastIndexOf('@');
  if (at <= 0) {
    throw new Error('DATABASE_URL must include a user and host');
  }

  const userinfo = rest.slice(0, at);
  const hostPart = rest.slice(at + 1);
  const colon = userinfo.indexOf(':');
  const user = decodeUrlPart(colon === -1 ? userinfo : userinfo.slice(0, colon));
  const password = colon === -1 ? '' : decodeUrlPart(userinfo.slice(colon + 1));

  const slash = hostPart.indexOf('/');
  const hostPort = slash === -1 ? hostPart : hostPart.slice(0, slash);
  const database = slash === -1 ? '' : decodeUrlPart(hostPart.slice(slash + 1).split('?')[0]);

  let host = hostPort;
  let port = 3306;
  if (hostPort.startsWith('[')) {
    const end = hostPort.indexOf(']');
    if (end === -1) {
      throw new Error('DATABASE_URL has an invalid host');
    }
    host = hostPort.slice(1, end);
    if (hostPort[end + 1] === ':') {
      port = Number(hostPort.slice(end + 2));
    }
  } else {
    const portColon = hostPort.lastIndexOf(':');
    if (portColon !== -1) {
      host = hostPort.slice(0, portColon);
      port = Number(hostPort.slice(portColon + 1));
    }
  }

  if (!user || !host || !database) {
    throw new Error('DATABASE_URL must include user, host, and database name');
  }
  if (!Number.isInteger(port) || port <= 0 || port > 65535) {
    throw new Error('DATABASE_URL has an invalid port');
  }

  return {host, port, user, password, database};
}

function databaseConfig() {
  if (process.env.DATABASE_URL) {
    return parseDatabaseUrl(process.env.DATABASE_URL);
  }

  return {
    host: requiredEnv('DB_HOST'),
    port: Number(process.env.DB_PORT || 3306),
    user: requiredEnv('DB_USER'),
    password: process.env.DB_PASSWORD ?? '',
    database: requiredEnv('DB_NAME'),
  };
}

function createPool() {
  return mysql.createPool({
    ...databaseConfig(),
    waitForConnections: true,
    connectionLimit: 5,
    charset: 'utf8mb4',
  });
}

// Same definition as schema.sql. Safe on every startup: an existing table is left as-is.
const CREATE_TABLE_SQL = `
CREATE TABLE IF NOT EXISTS contact_inquiries (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT COMMENT 'Inquiry number. Newest rows have the highest id.',
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT 'When the form was submitted, in the database server time zone.',
  name VARCHAR(80) NOT NULL COMMENT 'Visitor name, 2 to 80 characters.',
  email VARCHAR(120) NOT NULL COMMENT 'Visitor work email.',
  service_type VARCHAR(80) NOT NULL COMMENT 'Focus area chosen on the form, including a service-card inquiry.',
  message VARCHAR(1500) NOT NULL COMMENT 'System context the visitor wrote.',
  status VARCHAR(20) NOT NULL DEFAULT 'new' COMMENT 'Owner workflow: new, read, replied, or archived. Edit this in phpMyAdmin.',
  owner_notes VARCHAR(2000) NULL COMMENT 'Private notes for the owner. The website never writes this column.',
  PRIMARY KEY (id),
  KEY idx_contact_inquiries_created_at (created_at),
  KEY idx_contact_inquiries_status (status),
  KEY idx_contact_inquiries_email (email)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  COMMENT='Consultation requests submitted from the tristor.ca contact form.'
`;

function clientIp(req) {
  return req.ip || req.socket.remoteAddress || 'unknown';
}

function isRateLimited(ip) {
  const now = Date.now();
  const recent = (hits.get(ip) || []).filter((time) => now - time < RATE_WINDOW_MS);
  if (recent.length >= RATE_MAX) {
    hits.set(ip, recent);
    return true;
  }
  recent.push(now);
  hits.set(ip, recent);
  return false;
}

function cleanText(value) {
  return typeof value === 'string' ? value.trim() : '';
}

function validateInquiry(body, allowedServices) {
  const name = cleanText(body?.name);
  const email = cleanText(body?.email).toLowerCase();
  const serviceType = cleanText(body?.serviceType);
  const message = cleanText(body?.message);
  const honeypot = cleanText(body?.website);

  if (honeypot) {
    return {spam: true};
  }

  if (name.length < 2 || name.length > 80) {
    return {error: 'Please provide a valid name between 2 and 80 characters.'};
  }

  const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!emailPattern.test(email) || email.length > 120) {
    return {error: 'Please provide a valid email address.'};
  }

  if (!allowedServices.has(serviceType)) {
    return {error: 'Please choose a focus area from the list.'};
  }

  if (message.length < 5 || message.length > 1500) {
    return {error: 'Please provide a system context message (up to 1,500 characters).'};
  }

  return {inquiry: {name, email, serviceType, message}};
}

function smtpConfigured() {
  return Boolean(process.env.SMTP_HOST && process.env.SMTP_FROM && process.env.NOTIFY_EMAIL);
}

// Optional. The form still succeeds when mail is unset or the send fails.
async function notifyInquiry(inquiry, inquiryId) {
  if (!smtpConfigured()) {
    return;
  }

  const port = Number(process.env.SMTP_PORT || 587);
  const transporter = nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port,
    secure: port === 465,
    auth: process.env.SMTP_USER
      ? {user: process.env.SMTP_USER, pass: process.env.SMTP_PASSWORD || ''}
      : undefined,
  });

  await transporter.sendMail({
    from: process.env.SMTP_FROM,
    to: process.env.NOTIFY_EMAIL,
    replyTo: inquiry.email,
    subject: `New consultation inquiry #${inquiryId}`,
    text: [
      `Inquiry #${inquiryId}`,
      `Name: ${inquiry.name}`,
      `Email: ${inquiry.email}`,
      `Focus area: ${inquiry.serviceType}`,
      '',
      inquiry.message,
    ].join('\n'),
  });
}

const pool = createPool();

async function ensureSchema() {
  await pool.query(CREATE_TABLE_SQL);
  await ensureContentTables(pool);
  await ensureAuthTables(pool);
  await seedContent(pool);
}

async function currentServiceTitles() {
  try {
    const content = await loadPublicContent(pool);
    return new Set(content.services.map((service) => service.title));
  } catch (error) {
    console.error('Could not load services for inquiry validation', error);
    return new Set(DEFAULT_SERVICES.map((service) => service.title));
  }
}

async function publicContentOrSeed() {
  try {
    return await loadPublicContent(pool);
  } catch (error) {
    console.error('Could not load site content', error);
    return null;
  }
}

async function sendIndex(res) {
  const htmlPath = path.join(distDir, 'index.html');
  let html = await fs.promises.readFile(htmlPath, 'utf8');
  const content = await publicContentOrSeed();
  if (content) {
    const font = FONT_CHOICES[content.design.font] || FONT_CHOICES.current;
    html = html.replace(/<title>[\s\S]*?<\/title>/, `<title>${escapeHtml(content.seo.title)}</title>`);
    html = html.replace(/(<meta name="description" content=")[^"]*(")/, `$1${escapeHtml(content.seo.description)}$2`);
    html = html.replace(/(<meta property="og:title" content=")[^"]*(")/, `$1${escapeHtml(content.seo.title)}$2`);
    html = html.replace(/(<meta property="og:description" content=")[^"]*(")/, `$1${escapeHtml(content.seo.description)}$2`);
    if (font.href) {
      html = html.replace(/<link href="https:\/\/fonts\.googleapis\.com\/css2\?[^"]+" rel="stylesheet">/, `<link href="${font.href}" rel="stylesheet">`);
    }
    const style = `<style>:root{--site-accent:${content.design.accent};--site-bg:${content.design.background};--site-text:${content.design.text};--font-sans:${font.sans};--font-display:${font.display};}body{background:var(--site-bg);color:var(--site-text);}</style>`;
    html = html.replace('</head>', `${style}</head>`);
  }
  res.setHeader('Cache-Control', 'no-cache');
  res.type('html').send(html);
}

const app = express();
app.set('trust proxy', 1);
app.disable('x-powered-by');
app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      scriptSrc: ["'self'"],
      styleSrc: ["'self'", 'https://fonts.googleapis.com'],
      fontSrc: ["'self'", 'https://fonts.gstatic.com'],
      imgSrc: ["'self'", 'data:'],
      connectSrc: ["'self'"],
      objectSrc: ["'none'"],
      baseUri: ["'self'"],
      formAction: ["'self'"],
      frameAncestors: ["'none'"],
    },
  },
}));
app.use(express.json({limit: '3mb'}));

app.get('/api/health', async (_req, res) => {
  try {
    await pool.query('SELECT 1');
    res.json({ok: true});
  } catch (error) {
    console.error('Database health check failed', error);
    res.status(503).json({ok: false});
  }
});

app.post('/api/inquiries', async (req, res) => {
  if (isRateLimited(clientIp(req))) {
    res.status(429).json({error: 'Too many inquiries from this connection. Please wait a few minutes and try again.'});
    return;
  }

  const result = validateInquiry(req.body, await currentServiceTitles());
  if (result.spam) {
    // Pretend success so automated clients do not learn about the honeypot.
    res.status(201).json({ok: true});
    return;
  }
  if (result.error) {
    res.status(400).json({error: result.error});
    return;
  }

  try {
    const [insert] = await pool.execute(
      `INSERT INTO contact_inquiries (name, email, service_type, message)
       VALUES (?, ?, ?, ?)`,
      [result.inquiry.name, result.inquiry.email, result.inquiry.serviceType, result.inquiry.message],
    );
    const inquiryId = insert.insertId;
    try {
      await notifyInquiry(result.inquiry, inquiryId);
    } catch (error) {
      console.error(`Inquiry ${inquiryId} was stored, but the notification email failed`, error);
    }
    res.status(201).json({ok: true, id: inquiryId});
  } catch (error) {
    console.error('Failed to store inquiry', error);
    res.status(503).json({error: 'The inquiry could not be saved. Please try again or email architecture@tristorsolutions.com.'});
  }
});

app.get('/api/content', async (_req, res) => {
  const content = await publicContentOrSeed();
  if (!content) {
    res.status(503).json({error: 'Site content is unavailable.'});
    return;
  }
  res.setHeader('Cache-Control', 'no-cache');
  res.json(content);
});

app.get('/content.js', async (_req, res) => {
  const content = await publicContentOrSeed();
  const payload = JSON.stringify(content || {}).replace(/</g, '\\u003c');
  res.setHeader('Cache-Control', 'no-cache');
  res.type('application/javascript').send(`window.__TRISTOR_CONTENT__=${payload};`);
});

app.get('/media/:id', async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id < 1) {
    res.status(404).end();
    return;
  }
  try {
    const [rows] = await pool.execute('SELECT mime, sha256, bytes FROM site_media WHERE id = ? LIMIT 1', [id]);
    if (!rows[0]) {
      res.status(404).end();
      return;
    }
    const etag = `"${rows[0].sha256}"`;
    if (req.get('if-none-match') === etag) {
      res.status(304).end();
      return;
    }
    res.setHeader('Content-Type', rows[0].mime);
    res.setHeader('ETag', etag);
    res.setHeader('Cache-Control', 'public, max-age=86400');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.send(rows[0].bytes);
  } catch (error) {
    console.error('Media read failed', error);
    res.status(503).end();
  }
});

registerAdminRoutes(app, pool);

app.use(express.static(distDir, {
  index: false,
  setHeaders(res, filePath) {
    if (filePath.endsWith('index.html')) {
      res.setHeader('Cache-Control', 'no-cache');
    }
  },
}));

app.get(/^(?!\/api\/|\/media\/|\/content\.js).*/, async (_req, res) => {
  try {
    await sendIndex(res);
  } catch (error) {
    console.error('Could not render the site', error);
    res.status(500).send('The site could not be loaded.');
  }
});

function startListening() {
  const rawPort = process.env.PORT;
  const onListening = () => {
    console.log(`Tristor site listening on ${rawPort || '3001'}`);
  };

  // LiteSpeed may pass a TCP port or a Unix socket path in PORT.
  const server = rawPort && !/^\d+$/.test(rawPort)
    ? app.listen(rawPort, onListening)
    : app.listen(rawPort ? Number(rawPort) : 3001, '0.0.0.0', onListening);

  server.on('error', (error) => {
    console.error('Server failed to listen', error);
  });

  return server;
}

async function prepareDatabase() {
  try {
    await ensureSchema();
    console.log('Database schema is ready');
  } catch (error) {
    console.error('Could not prepare the database schema. The site is listening, and form submissions will fail until the database is reachable.', error);
  }
}

// Hostinger loads this file with require(). A top-level await would make that
// fail with ERR_REQUIRE_ASYNC_MODULE, so startup stays inside main().
async function main() {
  startListening();
  await prepareDatabase();
}

main().catch((error) => {
  console.error('Startup failed', error);
});
