import {DEFAULT_SERVICES, DEFAULT_SETTINGS, FONT_CHOICES, ICON_NAMES} from './seed.js';

const HEX = /^#[0-9a-fA-F]{6}$/;

export const CONTENT_TABLES = [
  `CREATE TABLE IF NOT EXISTS site_settings (
    id TINYINT UNSIGNED NOT NULL COMMENT 'Always 1. The site has one settings row.',
    content_json LONGTEXT NOT NULL COMMENT 'Editable site text, contact details, and design settings as JSON.',
    updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP COMMENT 'Last time the owner saved settings.',
    PRIMARY KEY (id)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    COMMENT='One row of site text and design settings.'`,
  `CREATE TABLE IF NOT EXISTS site_services (
    id INT UNSIGNED NOT NULL AUTO_INCREMENT COMMENT 'Service number.',
    slug VARCHAR(80) NOT NULL COMMENT 'Stable id used in page anchors.',
    sort_order INT NOT NULL DEFAULT 0 COMMENT 'Display order. Lower numbers appear first.',
    title VARCHAR(80) NOT NULL COMMENT 'Service title. Also used by the contact form.',
    summary VARCHAR(500) NOT NULL COMMENT 'Short description shown on the services list.',
    deliverables_json VARCHAR(1000) NOT NULL COMMENT 'JSON array of short deliverable labels.',
    tag VARCHAR(8) NOT NULL COMMENT 'Small label such as 01.',
    icon VARCHAR(40) NOT NULL DEFAULT 'Boxes' COMMENT 'Icon name from the safe list in the admin.',
    image_id INT UNSIGNED NULL COMMENT 'Optional image in site_media.',
    PRIMARY KEY (id),
    UNIQUE KEY uq_site_services_slug (slug),
    KEY idx_site_services_sort (sort_order)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    COMMENT='Services shown on the public site and in the contact form.'`,
  `CREATE TABLE IF NOT EXISTS site_media (
    id INT UNSIGNED NOT NULL AUTO_INCREMENT COMMENT 'Image number.',
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT 'When the image was uploaded.',
    filename VARCHAR(180) NOT NULL COMMENT 'Original file name.',
    mime VARCHAR(40) NOT NULL COMMENT 'Checked image type.',
    byte_size INT UNSIGNED NOT NULL COMMENT 'File size in bytes.',
    sha256 CHAR(64) NOT NULL COMMENT 'Hash of the file bytes.',
    bytes LONGBLOB NOT NULL COMMENT 'The image itself.',
    PRIMARY KEY (id)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    COMMENT='Uploaded images stored in the database so redeploys do not delete them.'`,
];

export function cleanText(value, max) {
  if (typeof value !== 'string') return '';
  return value.replace(/<[^>]*>/g, '').replace(/\s+/g, ' ').trim().slice(0, max);
}

function cleanMultiline(value, max) {
  if (typeof value !== 'string') return '';
  return value.replace(/<[^>]*>/g, '').replace(/\r\n/g, '\n').trim().slice(0, max);
}

function cleanHex(value, fallback) {
  return typeof value === 'string' && HEX.test(value) ? value.toLowerCase() : fallback;
}

function cleanMediaId(value) {
  const id = Number(value);
  return Number.isInteger(id) && id > 0 ? id : null;
}

function cleanIcon(value) {
  return ICON_NAMES.includes(value) ? value : 'Boxes';
}

export function sanitizeSettings(input) {
  const src = input && typeof input === 'object' ? input : {};
  const base = DEFAULT_SETTINGS;
  const heroTools = Array.isArray(src.hero?.tools) ? src.hero.tools.slice(0, 8) : base.hero.tools;
  const principles = Array.isArray(src.about?.principles) ? src.about.principles.slice(0, 6) : base.about.principles;
  const socials = Array.isArray(src.contact?.socials) ? src.contact.socials.slice(0, 6) : [];

  return {
    seo: {
      title: cleanText(src.seo?.title, 120) || base.seo.title,
      description: cleanText(src.seo?.description, 300) || base.seo.description,
    },
    brand: {
      shortName: cleanText(src.brand?.shortName, 40) || base.brand.shortName,
      name: cleanText(src.brand?.name, 60) || base.brand.name,
      logoMediaId: cleanMediaId(src.brand?.logoMediaId),
    },
    nav: {
      ctaLabel: cleanText(src.nav?.ctaLabel, 40) || base.nav.ctaLabel,
      servicesLabel: cleanText(src.nav?.servicesLabel, 40) || base.nav.servicesLabel,
      aboutLabel: cleanText(src.nav?.aboutLabel, 40) || base.nav.aboutLabel,
      contactLabel: cleanText(src.nav?.contactLabel, 40) || base.nav.contactLabel,
    },
    hero: {
      eyebrow: cleanText(src.hero?.eyebrow, 80),
      title: cleanText(src.hero?.title, 120) || base.hero.title,
      subtitle: cleanMultiline(src.hero?.subtitle, 400),
      primaryCta: cleanText(src.hero?.primaryCta, 40) || base.hero.primaryCta,
      secondaryCta: cleanText(src.hero?.secondaryCta, 40) || base.hero.secondaryCta,
      toolsEyebrow: cleanText(src.hero?.toolsEyebrow, 80),
      imageMediaId: cleanMediaId(src.hero?.imageMediaId),
      tools: heroTools.map((tool) => ({
        name: cleanText(tool?.name, 40),
        caption: cleanText(tool?.caption, 40),
        icon: cleanIcon(tool?.icon),
      })).filter((tool) => tool.name),
    },
    servicesIntro: {
      eyebrow: cleanText(src.servicesIntro?.eyebrow, 40),
      title: cleanText(src.servicesIntro?.title, 80) || base.servicesIntro.title,
      blurb: cleanText(src.servicesIntro?.blurb, 240),
      inquireLabel: cleanText(src.servicesIntro?.inquireLabel, 30) || base.servicesIntro.inquireLabel,
    },
    about: {
      eyebrow: cleanText(src.about?.eyebrow, 40),
      title: cleanText(src.about?.title, 160) || base.about.title,
      body: cleanMultiline(src.about?.body, 800),
      imageMediaId: cleanMediaId(src.about?.imageMediaId),
      principles: principles.map((item, index) => ({
        tag: cleanText(item?.tag, 8) || String(index + 1).padStart(2, '0'),
        title: cleanText(item?.title, 80),
        body: cleanMultiline(item?.body, 300),
      })).filter((item) => item.title),
    },
    contact: {
      eyebrow: cleanText(src.contact?.eyebrow, 40),
      title: cleanText(src.contact?.title, 120) || base.contact.title,
      body: cleanMultiline(src.contact?.body, 400),
      emailLabel: cleanText(src.contact?.emailLabel, 40) || base.contact.emailLabel,
      email: cleanText(src.contact?.email, 120),
      phoneLabel: cleanText(src.contact?.phoneLabel, 40) || base.contact.phoneLabel,
      phone: cleanText(src.contact?.phone, 40),
      locationLabel: cleanText(src.contact?.locationLabel, 40) || base.contact.locationLabel,
      location: cleanText(src.contact?.location, 80),
      socials: socials.map((item) => ({
        label: cleanText(item?.label, 40),
        url: cleanUrl(item?.url),
      })).filter((item) => item.label && item.url),
      nameLabel: cleanText(src.contact?.nameLabel, 40) || base.contact.nameLabel,
      emailFieldLabel: cleanText(src.contact?.emailFieldLabel, 40) || base.contact.emailFieldLabel,
      serviceLabel: cleanText(src.contact?.serviceLabel, 40) || base.contact.serviceLabel,
      messageLabel: cleanText(src.contact?.messageLabel, 40) || base.contact.messageLabel,
      submitLabel: cleanText(src.contact?.submitLabel, 40) || base.contact.submitLabel,
      successTitle: cleanText(src.contact?.successTitle, 80) || base.contact.successTitle,
      successBody: cleanText(src.contact?.successBody, 200) || base.contact.successBody,
    },
    footer: {
      brand: cleanText(src.footer?.brand, 60) || base.footer.brand,
      copyrightName: cleanText(src.footer?.copyrightName, 60) || base.footer.copyrightName,
      rights: cleanText(src.footer?.rights, 80) || base.footer.rights,
      location: cleanText(src.footer?.location, 40),
      topLabel: cleanText(src.footer?.topLabel, 20) || base.footer.topLabel,
    },
    design: {
      accent: cleanHex(src.design?.accent, base.design.accent),
      background: cleanHex(src.design?.background, base.design.background),
      text: cleanHex(src.design?.text, base.design.text),
      font: FONT_CHOICES[src.design?.font] ? src.design.font : 'current',
    },
  };
}

function cleanUrl(value) {
  const url = cleanText(value, 300);
  if (!url) return '';
  if (url.startsWith('https://') || url.startsWith('http://') || url.startsWith('mailto:')) return url;
  return '';
}

export function sanitizeService(input, fallbackSlug) {
  const title = cleanText(input?.title, 80);
  const deliverables = Array.isArray(input?.deliverables)
    ? input.deliverables.map((item) => cleanText(item, 60)).filter(Boolean).slice(0, 8)
    : String(input?.deliverables || '').split('\n').map((item) => cleanText(item, 60)).filter(Boolean).slice(0, 8);
  const slugSource = cleanText(input?.slug, 80) || fallbackSlug || title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  return {
    slug: slugSource || `service-${Date.now()}`,
    title,
    summary: cleanMultiline(input?.summary, 500),
    deliverables,
    tag: cleanText(input?.tag, 8) || '01',
    icon: cleanIcon(input?.icon),
    imageId: cleanMediaId(input?.imageId),
  };
}

export async function ensureContentTables(pool) {
  for (const sql of CONTENT_TABLES) {
    await pool.query(sql);
  }
}

export async function seedContent(pool) {
  const [rows] = await pool.query('SELECT id FROM site_settings WHERE id = 1');
  if (rows.length === 0) {
    await pool.execute('INSERT INTO site_settings (id, content_json) VALUES (1, ?)', [JSON.stringify(DEFAULT_SETTINGS)]);
  }
  const [services] = await pool.query('SELECT id FROM site_services LIMIT 1');
  if (services.length === 0) {
    for (const [index, service] of DEFAULT_SERVICES.entries()) {
      await pool.execute(
        `INSERT INTO site_services (slug, sort_order, title, summary, deliverables_json, tag, icon, image_id)
         VALUES (?, ?, ?, ?, ?, ?, ?, NULL)`,
        [service.slug, index, service.title, service.summary, JSON.stringify(service.deliverables), service.tag, service.icon],
      );
    }
  }
}

function parseJson(value, fallback) {
  try {
    return JSON.parse(value);
  } catch {
    return fallback;
  }
}

export async function loadPublicContent(pool) {
  const [settingsRows] = await pool.query('SELECT content_json FROM site_settings WHERE id = 1');
  const settings = sanitizeSettings(settingsRows[0] ? parseJson(settingsRows[0].content_json, DEFAULT_SETTINGS) : DEFAULT_SETTINGS);
  const [serviceRows] = await pool.query(
    'SELECT id, slug, sort_order, title, summary, deliverables_json, tag, icon, image_id FROM site_services ORDER BY sort_order ASC, id ASC',
  );
  const services = serviceRows.map((row) => ({
    id: row.id,
    slug: row.slug,
    title: row.title,
    summary: row.summary,
    deliverables: parseJson(row.deliverables_json, []),
    tag: row.tag,
    icon: row.icon,
    imageId: row.image_id,
  }));
  return {...settings, services, fonts: FONT_CHOICES, icons: ICON_NAMES};
}

export function escapeHtml(value) {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}
