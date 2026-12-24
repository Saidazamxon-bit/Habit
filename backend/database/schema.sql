-- HABIT — ma'lumotlar bazasi sxemasi (MySQL 5.7+ / MariaDB 10.3+)
-- phpMyAdmin: bazani tanlang -> Import -> shu fayl.
-- Barcha DATETIME ustunlari UTC'da. DATE ustunlari — foydalanuvchining mahalliy sanasi.

SET NAMES utf8mb4;

CREATE TABLE IF NOT EXISTS users (
  id            BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  name          VARCHAR(80)  NOT NULL,
  email         VARCHAR(190) NOT NULL,
  password_hash VARCHAR(255) NOT NULL,
  timezone      VARCHAR(64)  NOT NULL DEFAULT 'Asia/Tashkent',
  created_at    DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_users_email (email)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS sessions (
  token_hash   CHAR(64) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  user_id      BIGINT UNSIGNED NOT NULL,
  created_at   DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  last_used_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  expires_at   DATETIME NOT NULL,
  PRIMARY KEY (token_hash),
  KEY ix_sessions_user (user_id),
  KEY ix_sessions_expires (expires_at),
  CONSTRAINT fk_sessions_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS login_attempts (
  id         BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  ip         VARCHAR(45) NOT NULL,
  email_hash CHAR(64) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY ix_attempts_ip (ip, created_at),
  KEY ix_attempts_email (email_hash, created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- id'lar mijozda yaratiladigan UUID: oflayn yaratilgan yozuv qayta yuborilsa, takrorlanmaydi.
CREATE TABLE IF NOT EXISTS habits (
  id               CHAR(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  user_id          BIGINT UNSIGNED NOT NULL,
  title            VARCHAR(80)  NOT NULL,
  description      VARCHAR(500) NOT NULL DEFAULT '',
  icon             VARCHAR(32)  NOT NULL DEFAULT 'target',
  color            CHAR(7)      NOT NULL DEFAULT '#8955F6',
  frequency        ENUM('daily','weekdays','weekly') NOT NULL DEFAULT 'daily',
  weekdays         VARCHAR(13)  NOT NULL DEFAULT '1,2,3,4,5,6,7',  -- ISO: 1 = dushanba
  weekly_target    TINYINT UNSIGNED  NOT NULL DEFAULT 3,           -- 'weekly' uchun: haftasiga necha kun
  target           SMALLINT UNSIGNED NOT NULL DEFAULT 1,           -- kuniga necha marta
  start_date       DATE NOT NULL,
  schedule_history TEXT NOT NULL,                                  -- JSON: avvalgi jadvallar (o'tmish statistikasi uchun)
  position         INT NOT NULL DEFAULT 0,
  is_active        TINYINT(1) NOT NULL DEFAULT 1,
  created_at       DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY ix_habits_user (user_id, position),
  CONSTRAINT fk_habits_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS habit_completions (
  id              BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  user_id         BIGINT UNSIGNED NOT NULL,
  habit_id        CHAR(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  completion_date DATE NOT NULL,
  count           SMALLINT UNSIGNED NOT NULL DEFAULT 1,
  target          SMALLINT UNSIGNED NOT NULL DEFAULT 1,  -- o'sha kundagi maqsad; count >= target => bajarilgan
  completed_at    DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_completion (habit_id, completion_date),
  KEY ix_completions_user_date (user_id, completion_date),
  CONSTRAINT fk_completions_user  FOREIGN KEY (user_id)  REFERENCES users (id)  ON DELETE CASCADE,
  CONSTRAINT fk_completions_habit FOREIGN KEY (habit_id) REFERENCES habits (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS habit_reminders (
  id            BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  habit_id      CHAR(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  user_id       BIGINT UNSIGNED NOT NULL,
  reminder_time TIME NOT NULL,
  weekdays      VARCHAR(13) NOT NULL DEFAULT '1,2,3,4,5,6,7',
  is_enabled    TINYINT(1) NOT NULL DEFAULT 1,
  PRIMARY KEY (id),
  UNIQUE KEY uq_reminder_habit (habit_id),
  KEY ix_reminders_user (user_id, is_enabled),
  CONSTRAINT fk_reminders_habit FOREIGN KEY (habit_id) REFERENCES habits (id) ON DELETE CASCADE,
  CONSTRAINT fk_reminders_user  FOREIGN KEY (user_id)  REFERENCES users (id)  ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS goals (
  id          CHAR(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  user_id     BIGINT UNSIGNED NOT NULL,
  title       VARCHAR(120)  NOT NULL,
  description VARCHAR(1000) NOT NULL DEFAULT '',
  category    ENUM('personal','work','education','health','finance') NOT NULL DEFAULT 'personal',
  start_date  DATE NOT NULL,
  deadline    DATE NULL,
  progress    TINYINT UNSIGNED NOT NULL DEFAULT 0,
  status      ENUM('active','paused','completed') NOT NULL DEFAULT 'active',
  created_at  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY ix_goals_user (user_id, status),
  CONSTRAINT fk_goals_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS goal_tasks (
  id           CHAR(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  goal_id      CHAR(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  title        VARCHAR(200) NOT NULL,
  is_completed TINYINT(1) NOT NULL DEFAULT 0,
  position     INT NOT NULL DEFAULT 0,
  PRIMARY KEY (id),
  KEY ix_tasks_goal (goal_id, position),
  CONSTRAINT fk_tasks_goal FOREIGN KEY (goal_id) REFERENCES goals (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS push_subscriptions (
  id            BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  user_id       BIGINT UNSIGNED NOT NULL,
  endpoint      VARCHAR(1000) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  endpoint_hash CHAR(64)      CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  public_key    VARCHAR(120)  CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  auth_token    VARCHAR(40)   CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  created_at    DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_push_endpoint (endpoint_hash),
  KEY ix_push_user (user_id),
  CONSTRAINT fk_push_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS notification_settings (
  id               BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  user_id          BIGINT UNSIGNED NOT NULL,
  enabled          TINYINT(1)  NOT NULL DEFAULT 0,
  habits_enabled   TINYINT(1)  NOT NULL DEFAULT 1,
  morning_enabled  TINYINT(1)  NOT NULL DEFAULT 1,
  morning_time     TIME        NOT NULL DEFAULT '08:00:00',
  morning_weekdays VARCHAR(13) NOT NULL DEFAULT '1,2,3,4,5,6,7',
  evening_enabled  TINYINT(1)  NOT NULL DEFAULT 1,
  evening_time     TIME        NOT NULL DEFAULT '21:00:00',
  evening_weekdays VARCHAR(13) NOT NULL DEFAULT '1,2,3,4,5,6,7',
  PRIMARY KEY (id),
  UNIQUE KEY uq_notification_user (user_id),
  CONSTRAINT fk_notification_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Bitta eslatma ikki marta yuborilmasligi uchun: cron avval shu yerga yozadi, keyin yuboradi.
CREATE TABLE IF NOT EXISTS notification_log (
  id         BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  user_id    BIGINT UNSIGNED NOT NULL,
  dedupe_key VARCHAR(80) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_log (user_id, dedupe_key),
  KEY ix_log_created (created_at),
  CONSTRAINT fk_log_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
