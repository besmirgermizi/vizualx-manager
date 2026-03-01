/**
 * VizualX Manager — Database Schema
 * SQLite via better-sqlite3 (raw DDL for migrations)
 * Drizzle ORM type definitions for query building
 */

// ─── Raw SQL migration (used by main.js on startup) ──────────────────────────
const MIGRATION_SQL = `
-- Users: staff accounts with roles
CREATE TABLE IF NOT EXISTS users (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  username      TEXT    NOT NULL UNIQUE,
  password_hash TEXT    NOT NULL,
  full_name     TEXT    NOT NULL,
  role          TEXT    NOT NULL DEFAULT 'waiter'
                CHECK(role IN ('admin', 'manager', 'waiter', 'cashier', 'bartender', 'cleaner')),
  is_active     INTEGER NOT NULL DEFAULT 1,
  last_login    TEXT,
  created_at    TEXT    NOT NULL DEFAULT (datetime('now')),
  updated_at    TEXT    NOT NULL DEFAULT (datetime('now'))
);

-- Tables: physical tables in the venue
CREATE TABLE IF NOT EXISTS tables (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  table_number  INTEGER NOT NULL UNIQUE,
  name          TEXT,
  capacity      INTEGER NOT NULL DEFAULT 4,
  status        TEXT    NOT NULL DEFAULT 'free'
                CHECK(status IN ('free', 'occupied', 'reserved', 'cleaning')),
  section       TEXT    DEFAULT 'main',
  pos_x         INTEGER DEFAULT 0,
  pos_y         INTEGER DEFAULT 0,
  created_at    TEXT    NOT NULL DEFAULT (datetime('now'))
);

-- Categories: product groupings (Pijet, Ushqim, Desserts, etc.)
CREATE TABLE IF NOT EXISTS categories (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  name          TEXT    NOT NULL UNIQUE,
  icon          TEXT    DEFAULT '',
  color         TEXT    DEFAULT '#3b82f6',
  sort_order    INTEGER DEFAULT 0,
  is_active     INTEGER NOT NULL DEFAULT 1,
  created_at    TEXT    NOT NULL DEFAULT (datetime('now'))
);

-- Products: menu items with pricing
CREATE TABLE IF NOT EXISTS products (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  name          TEXT    NOT NULL,
  description   TEXT    DEFAULT '',
  price         REAL    NOT NULL DEFAULT 0,
  category_id   INTEGER REFERENCES categories(id) ON DELETE SET NULL,
  sku           TEXT,
  barcode       TEXT,
  is_active     INTEGER NOT NULL DEFAULT 1,
  stock         INTEGER DEFAULT NULL,  -- NULL = unlimited
  sort_order    INTEGER DEFAULT 0,
  created_at    TEXT    NOT NULL DEFAULT (datetime('now')),
  updated_at    TEXT    NOT NULL DEFAULT (datetime('now'))
);

-- Shifts: work shifts per staff member
CREATE TABLE IF NOT EXISTS shifts (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id       INTEGER NOT NULL REFERENCES users(id),
  status        TEXT    NOT NULL DEFAULT 'open'
                CHECK(status IN ('open', 'closed')),
  opened_at     TEXT    NOT NULL DEFAULT (datetime('now')),
  closed_at     TEXT,
  cash_amount   REAL    DEFAULT 0,
  notes         TEXT    DEFAULT ''
);

-- Orders: one order per table session
CREATE TABLE IF NOT EXISTS orders (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  table_id      INTEGER REFERENCES tables(id) ON DELETE SET NULL,
  user_id       INTEGER REFERENCES users(id) ON DELETE SET NULL,
  shift_id      INTEGER REFERENCES shifts(id) ON DELETE SET NULL,
  status        TEXT    NOT NULL DEFAULT 'open'
                CHECK(status IN ('open', 'closed', 'cancelled', 'paid')),
  notes         TEXT    DEFAULT '',
  discount      REAL    DEFAULT 0,
  discount_type TEXT    DEFAULT 'fixed'
                CHECK(discount_type IN ('fixed', 'percent')),
  created_at    TEXT    NOT NULL DEFAULT (datetime('now')),
  updated_at    TEXT    NOT NULL DEFAULT (datetime('now'))
);

-- Order Items: line items inside an order
CREATE TABLE IF NOT EXISTS order_items (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  order_id      INTEGER NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  product_id    INTEGER NOT NULL REFERENCES products(id),
  quantity      REAL    NOT NULL DEFAULT 1,
  unit_price    REAL    NOT NULL,
  notes         TEXT    DEFAULT '',
  status        TEXT    NOT NULL DEFAULT 'pending'
                CHECK(status IN ('pending', 'preparing', 'served', 'cancelled')),
  created_at    TEXT    NOT NULL DEFAULT (datetime('now'))
);

-- Invoices: fiscal records for paid orders
CREATE TABLE IF NOT EXISTS invoices (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  order_id      INTEGER NOT NULL REFERENCES orders(id),
  invoice_number TEXT   NOT NULL UNIQUE,
  subtotal      REAL    NOT NULL DEFAULT 0,
  discount      REAL    NOT NULL DEFAULT 0,
  tax           REAL    NOT NULL DEFAULT 0,
  total         REAL    NOT NULL DEFAULT 0,
  payment_method TEXT   NOT NULL DEFAULT 'cash'
                CHECK(payment_method IN ('cash', 'card', 'transfer', 'mixed')),
  cash_given    REAL    DEFAULT 0,
  change_given  REAL    DEFAULT 0,
  issued_at     TEXT    NOT NULL DEFAULT (datetime('now')),
  issued_by     INTEGER REFERENCES users(id)
);

-- App settings: key-value configuration store
CREATE TABLE IF NOT EXISTS settings (
  key   TEXT PRIMARY KEY,
  value TEXT NOT NULL DEFAULT ''
);

-- Stock movements: audit trail for inventory changes
CREATE TABLE IF NOT EXISTS stock_movements (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  product_id  INTEGER NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  user_id     INTEGER REFERENCES users(id) ON DELETE SET NULL,
  type        TEXT    NOT NULL DEFAULT 'adjustment'
              CHECK(type IN ('in', 'out', 'set', 'sale')),
  qty_before  REAL    NOT NULL DEFAULT 0,
  qty_change  REAL    NOT NULL DEFAULT 0,
  qty_after   REAL    NOT NULL DEFAULT 0,
  notes       TEXT    DEFAULT '',
  created_at  TEXT    NOT NULL DEFAULT (datetime('now'))
);

-- Document templates: contract and work reference (one row per type)
CREATE TABLE IF NOT EXISTS document_templates (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  type       TEXT NOT NULL UNIQUE CHECK(type IN ('contract', 'reference')),
  title      TEXT NOT NULL DEFAULT '',
  content    TEXT NOT NULL DEFAULT '',
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

-- Expenses: business costs (rent, utilities, supplies, salary payments, etc.)
CREATE TABLE IF NOT EXISTS expenses (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  date        TEXT    NOT NULL DEFAULT (date('now')),
  category    TEXT    NOT NULL DEFAULT 'other'
              CHECK(category IN ('rent', 'utilities', 'electricity', 'water', 'supplies', 'salary', 'maintenance', 'other')),
  amount      REAL    NOT NULL DEFAULT 0,
  description TEXT    DEFAULT '',
  reference   TEXT    DEFAULT '',
  staff_id    INTEGER REFERENCES users(id) ON DELETE SET NULL,
  user_id     INTEGER REFERENCES users(id) ON DELETE SET NULL,
  shift_id    INTEGER REFERENCES shifts(id) ON DELETE SET NULL,
  created_at  TEXT    NOT NULL DEFAULT (datetime('now'))
);

-- ─── Indexes ──────────────────────────────────────────────────────────────────
CREATE INDEX IF NOT EXISTS idx_stock_movements_product ON stock_movements(product_id);
CREATE INDEX IF NOT EXISTS idx_orders_status     ON orders(status);
CREATE INDEX IF NOT EXISTS idx_orders_table      ON orders(table_id);
CREATE INDEX IF NOT EXISTS idx_orders_created    ON orders(created_at);
CREATE INDEX IF NOT EXISTS idx_order_items_order ON order_items(order_id);
CREATE INDEX IF NOT EXISTS idx_products_category ON products(category_id);
CREATE INDEX IF NOT EXISTS idx_shifts_user       ON shifts(user_id);
CREATE INDEX IF NOT EXISTS idx_expenses_date     ON expenses(date);
CREATE INDEX IF NOT EXISTS idx_invoices_order    ON invoices(order_id);

-- Staff payments: salary, bonus, deduction records per staff member
CREATE TABLE IF NOT EXISTS staff_payments (
  id           INTEGER PRIMARY KEY AUTOINCREMENT,
  staff_id     INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  type         TEXT    NOT NULL CHECK(type IN ('salary','bonus','deduction')),
  amount       REAL    NOT NULL DEFAULT 0,
  payment_date TEXT    NOT NULL DEFAULT (date('now')),
  period_month TEXT,
  method       TEXT    NOT NULL DEFAULT 'cash' CHECK(method IN ('cash','bank','other')),
  notes        TEXT    DEFAULT '',
  user_id      INTEGER REFERENCES users(id) ON DELETE SET NULL,
  created_at   TEXT    NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_staff_payments_staff ON staff_payments(staff_id);
CREATE INDEX IF NOT EXISTS idx_staff_payments_date  ON staff_payments(payment_date);
`

// ─── Seed data ────────────────────────────────────────────────────────────────
const SEED_SQL = `
-- Default settings
INSERT OR IGNORE INTO settings (key, value) VALUES
  ('business_name',       'VizualX Bar & Restaurant'),
  ('business_address',    ''),
  ('business_phone',      ''),
  ('business_email',      ''),
  ('tax_id',              ''),
  ('currency',            'L'),
  ('vat_rate',            '0'),
  ('receipt_footer',      'Faleminderit për vizitën!'),
  ('business_logo',       ''),
  ('low_stock_threshold', '5');

-- Default categories
INSERT OR IGNORE INTO categories (id, name, icon, color, sort_order) VALUES
  (1, 'Pijet Alkoolike',  '', '#f59e0b', 1),
  (2, 'Pijet Joalkoolike','', '#10b981', 2),
  (3, 'Ushqim',           '', '#ef4444', 3),
  (4, 'Deserte',          '', '#ec4899', 4),
  (5, 'Kafja & Çaji',     '', '#8b5cf6', 5);

-- Default tables (10 tables)
INSERT OR IGNORE INTO tables (table_number, name, capacity, section) VALUES
  (1,  'Tavolina 1',  4, 'Salla Kryesore'),
  (2,  'Tavolina 2',  4, 'Salla Kryesore'),
  (3,  'Tavolina 3',  4, 'Salla Kryesore'),
  (4,  'Tavolina 4',  2, 'Salla Kryesore'),
  (5,  'Tavolina 5',  6, 'Salla Kryesore'),
  (6,  'Tavolina 6',  4, 'Terraca'),
  (7,  'Tavolina 7',  4, 'Terraca'),
  (8,  'Tavolina 8',  8, 'VIP'),
  (9,  'Tavolina 9',  2, 'Bar'),
  (10, 'Tavolina 10', 2, 'Bar');

-- Sample products
INSERT OR IGNORE INTO products (id, name, price, category_id, sort_order) VALUES
  (1,  'Birrë Korca',       250, 1, 1),
  (2,  'Birrë Heineken',    300, 1, 2),
  (3,  'Verë e Kuqe',       350, 1, 3),
  (4,  'Verë e Bardhë',     350, 1, 4),
  (5,  'Ujë Mineral',       100, 2, 1),
  (6,  'Coca Cola',         150, 2, 2),
  (7,  'Lëng Portokalli',   200, 2, 3),
  (8,  'Pizza Margarita',   700, 3, 1),
  (9,  'Burger Klasik',     800, 3, 2),
  (10, 'Sallatë Çezar',     550, 3, 3),
  (11, 'Tiramisu',          400, 4, 1),
  (12, 'Kafe Espresso',     150, 5, 1),
  (13, 'Kapuçino',          200, 5, 2),
  (14, 'Çaj Menteje',       150, 5, 3);
`

module.exports = { MIGRATION_SQL, SEED_SQL }
