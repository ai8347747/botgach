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

CREATE TABLE IF NOT EXISTS copied_signals(id CHAR(36) PRIMARY KEY,source_name VARCHAR(80) NOT NULL,symbol VARCHAR(30) NOT NULL,direction ENUM('LONG','SHORT','NEUTRAL') NOT NULL,timeframe VARCHAR(10) NOT NULL DEFAULT '15m',entry_price DECIMAL(30,12) NULL,stop_loss DECIMAL(30,12) NULL,take_profits JSON NULL,status VARCHAR(24) NOT NULL DEFAULT 'RECEIVED',received_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,INDEX idx_copied_symbol_time(symbol,received_at));
CREATE TABLE IF NOT EXISTS paper_copy_queue(id CHAR(36) PRIMARY KEY,signal_id CHAR(36) NOT NULL,symbol VARCHAR(30) NOT NULL,direction ENUM('LONG','SHORT','NEUTRAL') NOT NULL,status VARCHAR(24) NOT NULL DEFAULT 'PAPER_QUEUED',live_execution BOOLEAN NOT NULL DEFAULT FALSE,created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,UNIQUE KEY uq_paper_signal(signal_id),INDEX idx_paper_queue_time(created_at),CONSTRAINT fk_paper_signal FOREIGN KEY(signal_id) REFERENCES copied_signals(id));
CREATE TABLE IF NOT EXISTS market_snapshot_history(id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,exchange_name VARCHAR(20) NOT NULL,symbol VARCHAR(30) NOT NULL,last_price DECIMAL(30,12) NOT NULL,change_24h DECIMAL(12,6) NULL,volume_24h DECIMAL(30,8) NULL,captured_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,INDEX idx_snapshot_symbol_time(symbol,captured_at));
