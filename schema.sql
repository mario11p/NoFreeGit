-- Tristor Solutions contact inquiries
--
-- Import this file in Hostinger phpMyAdmin:
-- 1. Open phpMyAdmin and select the site database in the left sidebar.
-- 2. Open the Import tab.
-- 3. Choose this file (schema.sql) and click Go.
--
-- The database itself must already exist. This file only creates the table.
-- The Node server also runs the same CREATE TABLE IF NOT EXISTS on startup,
-- so a missed import does not block the site. Importing here is still useful
-- because phpMyAdmin then shows the table before the first form submission.
--
-- Safe to run more than once: IF NOT EXISTS leaves an existing table unchanged.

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
  COMMENT='Consultation requests submitted from the tristor.ca contact form.';
