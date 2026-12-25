-- Tristor Solutions database schema
--
-- Import this file in Hostinger phpMyAdmin:
-- 1. Open phpMyAdmin and select the site database in the left sidebar.
-- 2. Open the Import tab.
-- 3. Choose this file (schema.sql) and click Go.
--
-- The database itself must already exist. This file only creates tables.
-- The Node server also creates any missing tables on startup.
-- Safe to run more than once: IF NOT EXISTS leaves existing tables unchanged.
--
-- Password reset without email:
-- 1. In phpMyAdmin, delete every row from admin_sessions, then admin_users.
-- 2. Set ADMIN_SETUP_TOKEN in the Hostinger environment variables.
-- 3. Open /admin/setup and create the account again.

CREATE TABLE IF NOT EXISTS contact_inquiries (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT COMMENT 'Inquiry number. Newest rows have the highest id.',
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT 'When the form was submitted, in the database server time zone.',
  name VARCHAR(80) NOT NULL COMMENT 'Visitor name, 2 to 80 characters.',
  email VARCHAR(120) NOT NULL COMMENT 'Visitor work email.',
  service_type VARCHAR(80) NOT NULL COMMENT 'Focus area chosen on the form, including a service-card inquiry.',
  message VARCHAR(1500) NOT NULL COMMENT 'System context the visitor wrote.',
  status VARCHAR(20) NOT NULL DEFAULT 'new' COMMENT 'Owner workflow: new, read, replied, or archived. Edit this in phpMyAdmin or in /admin.',
  owner_notes VARCHAR(2000) NULL COMMENT 'Private notes for the owner. The public website never writes this column.',
  PRIMARY KEY (id),
  KEY idx_contact_inquiries_created_at (created_at),
  KEY idx_contact_inquiries_status (status),
  KEY idx_contact_inquiries_email (email)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  COMMENT='Consultation requests submitted from the tristor.ca contact form.';

CREATE TABLE IF NOT EXISTS site_settings (
  id TINYINT UNSIGNED NOT NULL COMMENT 'Always 1. The site has one settings row.',
  content_json LONGTEXT NOT NULL COMMENT 'Editable site text, contact details, and design settings as JSON.',
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP COMMENT 'Last time the owner saved settings.',
  PRIMARY KEY (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  COMMENT='One row of site text and design settings. Edit these in /admin, not by hand, unless recovering.';

CREATE TABLE IF NOT EXISTS site_services (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT COMMENT 'Service number.',
  slug VARCHAR(80) NOT NULL COMMENT 'Stable id used in page anchors, for example service-distributed-systems.',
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
  COMMENT='Services shown on the public site and in the contact form.';

CREATE TABLE IF NOT EXISTS site_media (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT COMMENT 'Image number. Public URL is /media/ plus this id.',
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT 'When the image was uploaded.',
  filename VARCHAR(180) NOT NULL COMMENT 'Original file name, for the owner to recognize it.',
  mime VARCHAR(40) NOT NULL COMMENT 'Checked image type: image/jpeg, image/png, image/webp, or image/gif.',
  byte_size INT UNSIGNED NOT NULL COMMENT 'File size in bytes. Uploads are limited to 1.5 MB.',
  sha256 CHAR(64) NOT NULL COMMENT 'Hash of the file bytes, used as the cache ETag.',
  bytes LONGBLOB NOT NULL COMMENT 'The image itself. Stored here so a redeploy does not delete it.',
  PRIMARY KEY (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  COMMENT='Uploaded logo and section images. Files are kept in the database because the app folder is replaced on each deploy.';

CREATE TABLE IF NOT EXISTS admin_users (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT COMMENT 'Admin account number.',
  email VARCHAR(120) NOT NULL COMMENT 'Login email chosen by the owner.',
  password_hash VARCHAR(255) NOT NULL COMMENT 'scrypt hash. The plain password is never stored.',
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT 'When the account was created.',
  PRIMARY KEY (id),
  UNIQUE KEY uq_admin_users_email (email)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  COMMENT='Site owner login. There is no default account or default password.';

CREATE TABLE IF NOT EXISTS admin_sessions (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT COMMENT 'Session number.',
  user_id INT UNSIGNED NOT NULL COMMENT 'admin_users.id for this session.',
  token_hash CHAR(64) NOT NULL COMMENT 'SHA-256 of the session cookie. The raw cookie is never stored.',
  csrf_token CHAR(64) NOT NULL COMMENT 'Token the admin pages must send back on writes.',
  expires_at DATETIME NOT NULL COMMENT 'Session expiry. Expired rows are ignored.',
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT 'When the owner signed in.',
  PRIMARY KEY (id),
  UNIQUE KEY uq_admin_sessions_token (token_hash),
  KEY idx_admin_sessions_user (user_id),
  KEY idx_admin_sessions_expires (expires_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  COMMENT='Signed-in admin sessions. Stored here so a restart does not sign the owner out.';
