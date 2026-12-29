USE botgach;

CREATE TABLE IF NOT EXISTS copied_signals (
  id CHAR(36) NOT NULL PRIMARY KEY,
  source_name VARCHAR(80) NOT NULL,
  symbol VARCHAR(30) NOT NULL,
  direction ENUM('LONG','SHORT','NEUTRAL') NOT NULL,
  timeframe VARCHAR(10) NOT NULL DEFAULT '15m',
  entry_price DECIMAL(30,12) NULL,
  stop_loss DECIMAL(30,12) NULL,
  take_profits JSON NULL,
  status VARCHAR(24) NOT NULL DEFAULT 'RECEIVED',
  received_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_copied_symbol_time (symbol, received_at)
);

CREATE TABLE IF NOT EXISTS paper_copy_queue (
  id CHAR(36) NOT NULL PRIMARY KEY,
  signal_id CHAR(36) NOT NULL,
  symbol VARCHAR(30) NOT NULL,
  direction ENUM('LONG','SHORT','NEUTRAL') NOT NULL,
  status VARCHAR(24) NOT NULL DEFAULT 'PAPER_QUEUED',
  live_execution BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_paper_queue_time (created_at),
  CONSTRAINT fk_paper_signal FOREIGN KEY (signal_id) REFERENCES copied_signals(id)
);
