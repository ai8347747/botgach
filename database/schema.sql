CREATE DATABASE IF NOT EXISTS botgach CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE botgach;
CREATE TABLE IF NOT EXISTS market_snapshots (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  exchange_name VARCHAR(20) NOT NULL,
  symbol VARCHAR(30) NOT NULL,
  last_price DECIMAL(30,12) NOT NULL,
  change_24h DECIMAL(12,6) NULL,
  volume_24h DECIMAL(30,8) NULL,
  captured_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_symbol_time (symbol, captured_at)
);
CREATE TABLE IF NOT EXISTS signal_analyses (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  exchange_name VARCHAR(20) NOT NULL,
  symbol VARCHAR(30) NOT NULL,
  interval_name VARCHAR(10) NOT NULL,
  direction ENUM('LONG','SHORT','NEUTRAL') NOT NULL,
  score INT NOT NULL,
  confidence TINYINT UNSIGNED NOT NULL,
  indicators JSON NOT NULL,
  reasons JSON NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_symbol_created (symbol, created_at)
);
