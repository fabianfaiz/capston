-- Existing application tables (anak, users, transaksi_kas, donasi, donatur, etc.)
-- must also be imported into TiDB for the dashboard and landing page APIs.
-- These two tables store Midtrans orders and webhook/status notifications.
CREATE TABLE IF NOT EXISTS payment_orders (
  order_id VARCHAR(100) PRIMARY KEY,
  data JSON NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS payment_notifications (
  id VARCHAR(100) PRIMARY KEY,
  data JSON NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_payment_notifications_created (created_at)
);
