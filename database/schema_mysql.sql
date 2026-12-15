-- =============================================================================
-- UMT MangalTaxo Analytics: MySQL 8.0 Normalized 3NF Schema (SDD Chapter 3)
-- Faculty of Computer Science and Mathematics (FSKM) &
-- Faculty of Science and Marine Environment (FSSM), Universiti Malaysia Terengganu
-- =============================================================================

CREATE DATABASE IF NOT EXISTS umt_mangaltaxo
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE umt_mangaltaxo;

-- 1. users (Single-Table Role Inheritance: FSSMStudent, FSSMLecturer, Admin)
CREATE TABLE users (
  user_id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  full_name VARCHAR(120) NOT NULL,
  email VARCHAR(150) NOT NULL,
  password_hash VARCHAR(255) NOT NULL,
  role ENUM('FSSMStudent', 'FSSMLecturer', 'Admin') NOT NULL,
  matric_no VARCHAR(20) NULL,
  staff_id VARCHAR(30) NULL,
  department VARCHAR(100) NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (user_id),
  UNIQUE KEY uq_users_email (email),
  UNIQUE KEY uq_users_matric_no (matric_no),
  UNIQUE KEY uq_users_staff_id (staff_id)
) ENGINE=InnoDB;

-- 2. student_whitelists (Dual-Gate Matric Eligibility Registry)
CREATE TABLE student_whitelists (
  whitelist_id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  matric_no VARCHAR(20) NOT NULL,
  semester VARCHAR(20) NOT NULL,
  is_registered TINYINT(1) NOT NULL DEFAULT 0,
  registered_user_id INT UNSIGNED NULL,
  imported_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (whitelist_id),
  KEY idx_whitelist_matric (matric_no),
  UNIQUE KEY uq_whitelist_matric_semester (matric_no, semester),
  CONSTRAINT fk_whitelist_user FOREIGN KEY (registered_user_id)
    REFERENCES users(user_id) ON UPDATE CASCADE ON DELETE SET NULL
) ENGINE=InnoDB;

-- 3. semester_passcodes (Time-Bound Coursework Access Gate)
CREATE TABLE semester_passcodes (
  passcode_id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  course_code VARCHAR(20) NOT NULL,
  passcode VARCHAR(32) NOT NULL,
  semester VARCHAR(20) NOT NULL,
  is_active TINYINT(1) NOT NULL DEFAULT 1,
  created_by_admin_id INT UNSIGNED NOT NULL,
  expires_at DATETIME NOT NULL,
  PRIMARY KEY (passcode_id),
  UNIQUE KEY uq_passcode_value (passcode),
  CONSTRAINT fk_passcode_admin FOREIGN KEY (created_by_admin_id)
    REFERENCES users(user_id) ON UPDATE CASCADE
) ENGINE=InnoDB;

-- 4. mangrove_species (Botanical Encyclopedia & Classifier Catalog)
CREATE TABLE mangrove_species (
  species_id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  scientific_name VARCHAR(120) NOT NULL,
  family VARCHAR(80) NOT NULL,
  common_name VARCHAR(120) NOT NULL,
  coastal_zonation ENUM('Seaward', 'Mid-Zone', 'Landward', 'Estuarine') NOT NULL,
  diagnostic_traits TEXT NOT NULL,
  root_type VARCHAR(120) NOT NULL,
  leaf_shape VARCHAR(120) NOT NULL,
  global_distribution VARCHAR(255) NULL,
  reference_image_path VARCHAR(255) NULL,
  is_active TINYINT(1) NOT NULL DEFAULT 1,
  PRIMARY KEY (species_id),
  UNIQUE KEY uq_species_scientific_name (scientific_name)
) ENGINE=InnoDB;

-- 5. quiz_questions (Taxonomy Self-Assessment Question Bank)
CREATE TABLE quiz_questions (
  question_id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  species_id INT UNSIGNED NULL,
  prompt_text TEXT NOT NULL,
  specimen_image_path VARCHAR(255) NULL,
  answer_options_json JSON NOT NULL,
  correct_option CHAR(1) NOT NULL,
  explanation TEXT NOT NULL,
  PRIMARY KEY (question_id),
  CONSTRAINT chk_correct_option CHECK (correct_option IN ('A', 'B', 'C', 'D')),
  CONSTRAINT fk_quiz_species FOREIGN KEY (species_id)
    REFERENCES mangrove_species(species_id) ON UPDATE CASCADE ON DELETE SET NULL
) ENGINE=InnoDB;

-- 6. specimen_scans (AI Specimen Classification Records - Non-Destructive Audit)
CREATE TABLE specimen_scans (
  scan_id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  user_id INT UNSIGNED NULL,
  predicted_species_id INT UNSIGNED NOT NULL,
  specimen_image_path VARCHAR(255) NOT NULL,
  segmented_image_path VARCHAR(255) NOT NULL,
  confidence_score DECIMAL(5,2) NOT NULL,
  is_low_confidence TINYINT(1) NOT NULL DEFAULT 0,
  is_reference_scan TINYINT(1) NOT NULL DEFAULT 0,
  latitude DECIMAL(10,7) NULL,
  longitude DECIMAL(10,7) NULL,
  root_observation VARCHAR(255) NULL,
  scanned_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (scan_id),
  CONSTRAINT fk_scan_user FOREIGN KEY (user_id)
    REFERENCES users(user_id) ON UPDATE CASCADE ON DELETE SET NULL,
  CONSTRAINT fk_scan_species FOREIGN KEY (predicted_species_id)
    REFERENCES mangrove_species(species_id) ON UPDATE CASCADE
) ENGINE=InnoDB;

-- 7. phenomic_metrics (Strict 1-to-1 Foliar Phenomics Vector Composition)
CREATE TABLE phenomic_metrics (
  metric_id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  scan_id INT UNSIGNED NOT NULL,
  blade_length_cm DECIMAL(6,2) NOT NULL,
  blade_width_cm DECIMAL(6,2) NOT NULL,
  aspect_ratio DECIMAL(5,3) NOT NULL,
  hsv_color_profile JSON NOT NULL,
  glcm_vein_texture JSON NOT NULL,
  PRIMARY KEY (metric_id),
  UNIQUE KEY uq_metrics_scan (scan_id),
  CONSTRAINT fk_metrics_scan FOREIGN KEY (scan_id)
    REFERENCES specimen_scans(scan_id) ON UPDATE CASCADE
) ENGINE=InnoDB;

-- 8. field_reports (Coursework Field Reports - Non-Destructive Audit)
CREATE TABLE field_reports (
  report_id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  student_user_id INT UNSIGNED NOT NULL,
  lecturer_user_id INT UNSIGNED NULL,
  course_code VARCHAR(20) NOT NULL,
  study_site_name VARCHAR(120) NOT NULL,
  shannon_index_h DECIMAL(6,4) NULL,
  simpson_index_d DECIMAL(6,4) NULL,
  pielou_evenness_j DECIMAL(6,4) NULL,
  ecological_discussion TEXT NULL,
  status ENUM('Draft', 'Submitted', 'Needs Revision', 'Approved') NOT NULL DEFAULT 'Draft',
  grade VARCHAR(10) NULL,
  lecturer_remarks TEXT NULL,
  submitted_at DATETIME NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (report_id),
  CONSTRAINT fk_report_student FOREIGN KEY (student_user_id)
    REFERENCES users(user_id) ON UPDATE CASCADE,
  CONSTRAINT fk_report_lecturer FOREIGN KEY (lecturer_user_id)
    REFERENCES users(user_id) ON UPDATE CASCADE
) ENGINE=InnoDB;

-- 9. transect_plots (5m x 5m Coastal Sampling Plots within a Field Report)
CREATE TABLE transect_plots (
  plot_id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  report_id INT UNSIGNED NOT NULL,
  transect_code VARCHAR(30) NOT NULL,
  plot_number TINYINT UNSIGNED NOT NULL,
  coastal_zonation ENUM('Seaward', 'Mid-Zone', 'Landward', 'Estuarine') NOT NULL,
  substrate_notes VARCHAR(255) NULL,
  PRIMARY KEY (plot_id),
  CONSTRAINT fk_plot_report FOREIGN KEY (report_id)
    REFERENCES field_reports(report_id) ON UPDATE CASCADE
) ENGINE=InnoDB;

-- 10. plot_specimens (Associative Bridge: Transect Plots <-> Verified Specimen Scans)
CREATE TABLE plot_specimens (
  plot_id INT UNSIGNED NOT NULL,
  scan_id INT UNSIGNED NOT NULL,
  assigned_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (plot_id, scan_id),
  CONSTRAINT fk_ps_plot FOREIGN KEY (plot_id)
    REFERENCES transect_plots(plot_id) ON UPDATE CASCADE,
  CONSTRAINT fk_ps_scan FOREIGN KEY (scan_id)
    REFERENCES specimen_scans(scan_id) ON UPDATE CASCADE
) ENGINE=InnoDB;
