CREATE DATABASE IF NOT EXISTS fixedforreal
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE fixedforreal;

CREATE TABLE IF NOT EXISTS users (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  name VARCHAR(120) NOT NULL,
  email VARCHAR(254) NOT NULL,
  password_hash VARCHAR(60) NOT NULL,
  role ENUM('resident', 'worker', 'leader') NOT NULL DEFAULT 'resident',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_users_email (email)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS problems (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  title VARCHAR(160) NOT NULL,
  description TEXT NOT NULL,
  category ENUM('water', 'light', 'road', 'other') NOT NULL,
  location VARCHAR(255) NOT NULL,
  status ENUM('open', 'assigned', 'repaired', 'closed') NOT NULL DEFAULT 'open',
  reporter_id BIGINT UNSIGNED NOT NULL,
  worker_id BIGINT UNSIGNED NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_problems_status (status),
  KEY idx_problems_category (category),
  KEY idx_problems_reporter (reporter_id),
  KEY idx_problems_worker (worker_id),
  CONSTRAINT fk_problems_reporter FOREIGN KEY (reporter_id)
    REFERENCES users (id) ON UPDATE CASCADE ON DELETE CASCADE,
  CONSTRAINT fk_problems_worker FOREIGN KEY (worker_id)
    REFERENCES users (id) ON UPDATE CASCADE ON DELETE SET NULL
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS updates (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  problem_id BIGINT UNSIGNED NOT NULL,
  user_id BIGINT UNSIGNED NOT NULL,
  action VARCHAR(40) NOT NULL,
  note VARCHAR(1000) NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_updates_problem_created (problem_id, created_at),
  KEY idx_updates_user (user_id),
  CONSTRAINT fk_updates_problem FOREIGN KEY (problem_id)
    REFERENCES problems (id) ON UPDATE CASCADE ON DELETE CASCADE,
  CONSTRAINT fk_updates_user FOREIGN KEY (user_id)
    REFERENCES users (id) ON UPDATE CASCADE ON DELETE CASCADE
) ENGINE=InnoDB;
