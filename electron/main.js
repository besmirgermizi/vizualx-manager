const { app, BrowserWindow, ipcMain, dialog, shell } = require('electron')
const path = require('path')
const fs   = require('fs')
const { pathToFileURL }       = require('url')
const { generateStaffDocument } = require('./pdfGenerator')
const isDev = process.env.NODE_ENV === 'development' || !app.isPackaged

// ─── Database ────────────────────────────────────────────────────────────────
let db
let dbInitError = null

function initDatabase() {
  const dbPath = isDev
    ? path.join(__dirname, '../db/vizualx.db')
    : path.join(app.getPath('userData'), 'vizualx.db')
  try {
    const Database = require('better-sqlite3')
    db = new Database(dbPath)
    db.pragma('journal_mode = WAL')
    db.pragma('foreign_keys = ON')
    const { runMigrations } = require('../db/index.js')
    runMigrations(db)
    console.log('[DB] Initialized at:', dbPath)
  } catch (err) {
    dbInitError = err
    db = null
    console.error('[DB] Failed to initialize:', err.message)
  }
}

// Guard used by every IPC handler — throws a structured error if DB is not ready
function requireDB() {
  if (db) return db
  const msg = dbInitError
    ? `Database error: ${dbInitError.message}`
    : 'Database is not initialized.'
  throw new Error(msg)
}

// ─── Window ──────────────────────────────────────────────────────────────────
let mainWindow

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1280,
    height: 800,
    minWidth: 1024,
    minHeight: 600,
    frame: false,
    backgroundColor: '#0f172a',
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false,
    },
    icon: path.join(__dirname, '../public/icon.png'),
    show: false,
  })

  mainWindow.once('ready-to-show', () => {
    mainWindow.show()
    if (isDev) mainWindow.webContents.openDevTools({ mode: 'detach' })
  })

  if (isDev) {
    mainWindow.loadURL('http://localhost:5173')
  } else {
    mainWindow.loadFile(path.join(__dirname, '../dist/index.html'))
  }
}

// ─── App lifecycle ───────────────────────────────────────────────────────────
app.whenReady().then(() => {
  initDatabase()

  if (dbInitError) {
    dialog.showErrorBox(
      'VizualX Manager — Gabim Database',
      `Nuk u arrit të hapej baza e të dhënave.\n\n${dbInitError.message}\n\nRistartoni aplikacionin. Nëse problemi vazhdon, kontaktoni mbështetjen.`
    )
  }

  createWindow()

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow()
  })
})

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit()
})

// ─── Window controls IPC ─────────────────────────────────────────────────────
ipcMain.handle('window:minimize', () => mainWindow?.minimize())
ipcMain.handle('window:maximize', () => {
  if (mainWindow?.isMaximized()) mainWindow.unmaximize()
  else mainWindow?.maximize()
})
ipcMain.handle('window:close', () => mainWindow?.close())
ipcMain.handle('window:isMaximized', () => mainWindow?.isMaximized() ?? false)

// ─── Auth IPC ─────────────────────────────────────────────────────────────────
ipcMain.handle('auth:login', async (_event, { username, password }) => {
  try {
    const d = requireDB()
    const bcrypt = require('bcryptjs')
    const user = d.prepare('SELECT * FROM users WHERE username = ? AND is_active = 1').get(username)

    if (!user) return { success: false, error: 'Përdoruesi nuk u gjet' }

    const valid = await bcrypt.compare(password, user.password_hash)
    if (!valid) return { success: false, error: 'Fjalëkalimi është i gabuar' }

    d.prepare('UPDATE users SET last_login = ? WHERE id = ?')
      .run(new Date().toISOString(), user.id)

    const { password_hash, ...safeUser } = user
    return { success: true, user: safeUser }
  } catch (err) {
    console.error('[AUTH] Login error:', err)
    return { success: false, error: err.message ?? 'Gabim gjatë autentikimit' }
  }
})

ipcMain.handle('auth:changePassword', async (_event, { id, old_password, new_password }) => {
  try {
    const d = requireDB()
    const bcrypt = require('bcryptjs')
    const user = d.prepare('SELECT password_hash FROM users WHERE id = ?').get(id)
    if (!user) return { success: false, error: 'Përdoruesi nuk u gjet' }

    const valid = await bcrypt.compare(old_password, user.password_hash)
    if (!valid) return { success: false, error: 'Fjalëkalimi aktual është i gabuar' }

    if (!new_password || new_password.length < 6)
      return { success: false, error: 'Fjalëkalimi i ri duhet të ketë të paktën 6 karaktere' }

    const hash = await bcrypt.hash(new_password, 12)
    d.prepare('UPDATE users SET password_hash = ?, updated_at = ? WHERE id = ?')
      .run(hash, new Date().toISOString(), id)
    return { success: true }
  } catch (err) {
    console.error('[AUTH] changePassword error:', err)
    return { success: false, error: err.message }
  }
})

ipcMain.handle('auth:createDefaultAdmin', async () => {
  try {
    const d = requireDB()
    const bcrypt = require('bcryptjs')
    const existing = d.prepare('SELECT id FROM users WHERE username = ?').get('admin')
    if (existing) return { success: true, exists: true }

    const hash = await bcrypt.hash('admin123', 12)
    d.prepare(`
      INSERT INTO users (username, password_hash, full_name, role, is_active, created_at)
      VALUES (?, ?, ?, ?, 1, ?)
    `).run('admin', hash, 'Administrator', 'admin', new Date().toISOString())

    return { success: true, exists: false }
  } catch (err) {
    console.error('[AUTH] Create admin error:', err)
    return { success: false, error: err.message }
  }
})

// ─── Users IPC ───────────────────────────────────────────────────────────────
ipcMain.handle('users:list', () => {
  const d = requireDB()
  return d.prepare('SELECT id, username, full_name, role, is_active, last_login, created_at FROM users').all()
})

ipcMain.handle('users:create', async (_event, data) => {
  const d = requireDB()
  const bcrypt = require('bcryptjs')
  const hash = await bcrypt.hash(data.password, 12)
  const result = d.prepare(`
    INSERT INTO users (username, password_hash, full_name, role, is_active, created_at)
    VALUES (?, ?, ?, ?, ?, ?)
  `).run(data.username, hash, data.full_name, data.role, 1, new Date().toISOString())
  return { id: result.lastInsertRowid }
})

// ─── Tables IPC ──────────────────────────────────────────────────────────────
ipcMain.handle('tables:list', () => {
  const d = requireDB()
  return d.prepare('SELECT * FROM tables ORDER BY table_number').all()
})

ipcMain.handle('tables:update', (_event, { id, ...data }) => {
  const d = requireDB()
  const fields = Object.keys(data).map(k => `${k} = ?`).join(', ')
  d.prepare(`UPDATE tables SET ${fields} WHERE id = ?`).run(...Object.values(data), id)
  return { success: true }
})

// Tables with active order summary (for grid view)
ipcMain.handle('tables:getWithOrders', () => {
  const d = requireDB()
  return d.prepare(`
    SELECT
      t.*,
      o.id          AS order_id,
      o.created_at  AS order_opened_at,
      o.notes       AS order_notes,
      u.id          AS waiter_id,
      u.full_name   AS waiter_name,
      COALESCE(SUM(CASE WHEN oi.status != 'cancelled' THEN oi.quantity * oi.unit_price ELSE 0 END), 0) AS order_total,
      COUNT(CASE WHEN oi.status != 'cancelled' THEN oi.id END)                                          AS items_count
    FROM tables t
    LEFT JOIN orders  o  ON o.table_id = t.id AND o.status = 'open'
    LEFT JOIN users   u  ON o.user_id  = u.id
    LEFT JOIN order_items oi ON oi.order_id = o.id
    GROUP BY t.id
    ORDER BY t.table_number
  `).all()
})

// Set table status — blocked if changing to 'free' while an active paid order is pending
ipcMain.handle('tables:setStatus', (_event, { id, status }) => {
  const d = requireDB()
  if (status === 'free') {
    // Check for open order that has at least one non-cancelled item
    const activeOrder = d.prepare(`
      SELECT o.id FROM orders o
      WHERE o.table_id = ? AND o.status = 'open'
      LIMIT 1
    `).get(id)
    if (activeOrder) {
      const itemCount = d.prepare(`
        SELECT COUNT(*) AS cnt FROM order_items
        WHERE order_id = ? AND status != 'cancelled'
      `).get(activeOrder.id)
      if (itemCount && itemCount.cnt > 0) {
        return { success: false, error: 'Ka porosi aktive me artikuj. Kryeni pagesën para lirimit të tavolinës.' }
      }
      // Empty order — close it and free the table
      d.prepare("UPDATE orders SET status = 'closed', updated_at = ? WHERE id = ?")
        .run(new Date().toISOString(), activeOrder.id)
    }
  }
  d.prepare('UPDATE tables SET status = ? WHERE id = ?').run(status, id)
  return { success: true }
})

// Full active order + items for a table
ipcMain.handle('tables:getActiveOrder', (_event, tableId) => {
  const d = requireDB()
  const order = d.prepare(`
    SELECT o.*, u.full_name AS waiter_name
    FROM orders o
    LEFT JOIN users u ON o.user_id = u.id
    WHERE o.table_id = ? AND o.status = 'open'
    ORDER BY o.created_at DESC
    LIMIT 1
  `).get(tableId)

  if (!order) return null

  const items = d.prepare(`
    SELECT oi.*, p.name AS product_name, p.price AS product_price
    FROM order_items oi
    JOIN products p ON oi.product_id = p.id
    WHERE oi.order_id = ? AND oi.status != 'cancelled'
    ORDER BY oi.created_at
  `).all(order.id)

  const total = items.reduce((s, i) => s + i.quantity * i.unit_price, 0)
  return { ...order, items, total }
})

// Create a new table
ipcMain.handle('tables:create', (_event, data) => {
  const d = requireDB()
  if (!data.table_number) {
    const row = d.prepare('SELECT MAX(table_number) AS mx FROM tables').get()
    data.table_number = (row.mx ?? 0) + 1
  }
  const result = d.prepare(`
    INSERT INTO tables (table_number, name, capacity, section, status)
    VALUES (?, ?, ?, ?, 'free')
  `).run(
    data.table_number,
    data.name ?? `Tavolina ${data.table_number}`,
    data.capacity ?? 4,
    data.section ?? 'Salla Kryesore'
  )
  return { id: result.lastInsertRowid }
})

// Save floor-plan position + size for a table
ipcMain.handle('tables:saveLayout', (_event, { id, pos_x, pos_y, pos_w, pos_h }) => {
  const d = requireDB()
  d.prepare('UPDATE tables SET pos_x = ?, pos_y = ?, pos_w = ?, pos_h = ? WHERE id = ?')
    .run(pos_x, pos_y, pos_w, pos_h, id)
  return { success: true }
})

// Delete a table (only if no open orders)
ipcMain.handle('tables:delete', (_event, id) => {
  const d = requireDB()
  const open = d.prepare(`SELECT id FROM orders WHERE table_id = ? AND status = 'open'`).get(id)
  if (open) return { success: false, error: 'Tavolina ka porosi aktive dhe nuk mund të fshihet.' }
  d.prepare('DELETE FROM tables WHERE id = ?').run(id)
  return { success: true }
})

// ─── Products IPC ────────────────────────────────────────────────────────────
ipcMain.handle('products:list', () => {
  const d = requireDB()
  return d.prepare(`
    SELECT p.*, c.name as category_name
    FROM products p
    LEFT JOIN categories c ON p.category_id = c.id
    WHERE p.is_active = 1
    ORDER BY c.sort_order, p.name
  `).all()
})

// All products including inactive — for menu management
ipcMain.handle('products:listAll', () => {
  const d = requireDB()
  return d.prepare(`
    SELECT p.*, c.name AS category_name, c.icon AS category_icon, c.color AS category_color
    FROM products p
    LEFT JOIN categories c ON p.category_id = c.id
    ORDER BY c.sort_order, p.sort_order, p.name
  `).all()
})

ipcMain.handle('products:update', (_event, { id, ...data }) => {
  const d = requireDB()
  const allowed = ['name', 'price', 'description', 'category_id', 'is_active', 'sort_order', 'box_size', 'serve_ml', 'bottle_ml']
  const fields  = Object.keys(data).filter(k => allowed.includes(k))
  if (!fields.length) return { success: false, error: 'No fields to update' }
  const setClause = fields.map(k => `${k} = ?`).join(', ')
  d.prepare(`UPDATE products SET ${setClause}, updated_at = ? WHERE id = ?`)
    .run(...fields.map(k => data[k]), new Date().toISOString(), id)
  return { success: true }
})

ipcMain.handle('products:toggleActive', (_event, { id }) => {
  const d = requireDB()
  d.prepare(`
    UPDATE products
    SET is_active = CASE WHEN is_active = 1 THEN 0 ELSE 1 END, updated_at = ?
    WHERE id = ?
  `).run(new Date().toISOString(), id)
  return { success: true }
})

ipcMain.handle('products:create', (_event, data) => {
  const d = requireDB()
  const result = d.prepare(`
    INSERT INTO products (name, price, category_id, description, is_active, box_size, serve_ml, bottle_ml, created_at)
    VALUES (?, ?, ?, ?, 1, ?, ?, ?, ?)
  `).run(data.name, data.price, data.category_id, data.description ?? '', data.box_size ?? null, data.serve_ml ?? null, data.bottle_ml ?? null, new Date().toISOString())
  return { id: result.lastInsertRowid }
})

// ─── Categories IPC ──────────────────────────────────────────────────────────
ipcMain.handle('categories:list', () => {
  const d = requireDB()
  return d.prepare('SELECT * FROM categories ORDER BY sort_order').all()
})

ipcMain.handle('categories:create', (_event, data) => {
  const d = requireDB()
  const r = d.prepare(`
    INSERT INTO categories (name, icon, color, sort_order, is_active, created_at)
    VALUES (?, ?, ?, ?, 1, ?)
  `).run(
    data.name,
    data.icon     ?? '',
    data.color    ?? '#3b82f6',
    data.sort_order ?? 0,
    new Date().toISOString()
  )
  return { id: r.lastInsertRowid }
})

ipcMain.handle('categories:update', (_event, { id, ...data }) => {
  const d = requireDB()
  const allowed = ['name', 'icon', 'color', 'sort_order', 'is_active']
  const fields  = Object.keys(data).filter(k => allowed.includes(k))
  if (!fields.length) return { success: false }
  const setClause = fields.map(k => `${k} = ?`).join(', ')
  d.prepare(`UPDATE categories SET ${setClause} WHERE id = ?`)
    .run(...fields.map(k => data[k]), id)
  return { success: true }
})

ipcMain.handle('categories:delete', (_event, { id }) => {
  const d = requireDB()
  const { cnt } = d.prepare('SELECT COUNT(*) AS cnt FROM products WHERE category_id = ?').get(id)
  if (cnt > 0) {
    return {
      success: false,
      error: `Ka ${cnt} produkte në këtë kategori. Lëvizini ose çaktivizoni produktet fillimisht.`,
    }
  }
  d.prepare('DELETE FROM categories WHERE id = ?').run(id)
  return { success: true }
})

// ─── Orders IPC ──────────────────────────────────────────────────────────────
// Open orders with computed totals (for the orders list panel)
ipcMain.handle('orders:getOpen', () => {
  const d = requireDB()
  return d.prepare(`
    SELECT
      o.id, o.status, o.notes, o.discount, o.discount_type,
      o.created_at, o.updated_at,
      t.id AS table_id, t.table_number, t.name AS table_name,
      u.full_name AS waiter_name,
      COALESCE(SUM(CASE WHEN oi.status != 'cancelled' THEN oi.quantity * oi.unit_price ELSE 0 END), 0) AS subtotal,
      COUNT(CASE WHEN oi.status != 'cancelled' THEN oi.id END) AS items_count
    FROM orders o
    LEFT JOIN tables  t  ON o.table_id = t.id
    LEFT JOIN users   u  ON o.user_id  = u.id
    LEFT JOIN order_items oi ON oi.order_id = o.id
    WHERE o.status = 'open'
    GROUP BY o.id
    ORDER BY t.table_number ASC NULLS LAST, o.created_at ASC
  `).all()
})

// Today's stats for a specific waiter/staff member (xhiro sot)
ipcMain.handle('orders:getWaiterStats', (_event, { user_id }) => {
  const d = requireDB()
  const today = new Date().toISOString().slice(0, 10)

  const invoices = d.prepare(`
    SELECT
      COALESCE(SUM(i.total), 0) AS today_revenue,
      COUNT(i.id)               AS today_invoices
    FROM invoices i
    JOIN orders o ON i.order_id = o.id
    WHERE o.user_id = ? AND DATE(i.issued_at) = ?
  `).get(user_id, today)

  const orders = d.prepare(`
    SELECT COUNT(*) AS today_orders
    FROM orders o
    WHERE o.user_id = ? AND DATE(o.created_at) = ?
  `).get(user_id, today)

  return { ...invoices, ...orders }
})

// Full order detail with items + computed totals
ipcMain.handle('orders:getDetail', (_event, orderId) => {
  const d = requireDB()
  const order = d.prepare(`
    SELECT o.*, t.table_number, t.name AS table_name, u.full_name AS waiter_name
    FROM orders o
    LEFT JOIN tables t ON o.table_id = t.id
    LEFT JOIN users  u ON o.user_id  = u.id
    WHERE o.id = ?
  `).get(orderId)
  if (!order) return null

  const items = d.prepare(`
    SELECT oi.*, p.name AS product_name, p.price AS product_price
    FROM order_items oi
    JOIN products p ON oi.product_id = p.id
    WHERE oi.order_id = ? AND oi.status != 'cancelled'
    ORDER BY oi.created_at
  `).all(orderId)

  const subtotal     = items.reduce((s, i) => s + i.quantity * i.unit_price, 0)
  const discountAmt  = order.discount_type === 'percent'
    ? subtotal * (order.discount ?? 0) / 100
    : (order.discount ?? 0)
  const total = Math.max(0, subtotal - discountAmt)
  return { ...order, items, subtotal, discount_amount: discountAmt, total }
})

// Open or find existing order for a table / walk-in
ipcMain.handle('orders:open', (_event, { table_id, user_id, notes }) => {
  const d = requireDB()
  const activeShift = d.prepare("SELECT id FROM shifts WHERE status='open' LIMIT 1").get()
  if (!activeShift) return { success: false, error: 'Nuk ka turn aktiv. Hapni turnin fillimisht.' }
  if (table_id) {
    const ex = d.prepare("SELECT id FROM orders WHERE table_id = ? AND status = 'open'").get(table_id)
    if (ex) return { id: ex.id, existing: true }
  }
  const r = d.prepare(`
    INSERT INTO orders (table_id, user_id, shift_id, status, notes, created_at, updated_at)
    VALUES (?, ?, ?, 'open', ?, ?, ?)
  `).run(table_id ?? null, user_id, activeShift.id, notes ?? '', new Date().toISOString(), new Date().toISOString())
  if (table_id) d.prepare("UPDATE tables SET status = 'occupied' WHERE id = ?").run(table_id)
  return { id: r.lastInsertRowid, existing: false }
})

// Add item (or increment qty if same product already in order)
ipcMain.handle('orders:addItem', (_event, { order_id, product_id, quantity, unit_price, notes }) => {
  const d = requireDB()
  const ex = d.prepare(`
    SELECT id FROM order_items WHERE order_id = ? AND product_id = ? AND status != 'cancelled'
  `).get(order_id, product_id)

  let itemId
  if (ex) {
    d.prepare('UPDATE order_items SET quantity = quantity + ? WHERE id = ?').run(quantity, ex.id)
    itemId = ex.id
  } else {
    const r = d.prepare(`
      INSERT INTO order_items (order_id, product_id, quantity, unit_price, notes)
      VALUES (?, ?, ?, ?, ?)
    `).run(order_id, product_id, quantity, unit_price, notes ?? '')
    itemId = r.lastInsertRowid
  }
  d.prepare('UPDATE orders SET updated_at = ? WHERE id = ?').run(new Date().toISOString(), order_id)
  return { success: true, item_id: itemId }
})

// Update item quantity (0 = cancel)
ipcMain.handle('orders:updateItem', (_event, { item_id, quantity, order_id }) => {
  const d = requireDB()
  if (quantity <= 0) {
    d.prepare("UPDATE order_items SET status = 'cancelled' WHERE id = ?").run(item_id)
  } else {
    d.prepare('UPDATE order_items SET quantity = ? WHERE id = ?').run(quantity, item_id)
  }
  d.prepare('UPDATE orders SET updated_at = ? WHERE id = ?').run(new Date().toISOString(), order_id)
  return { success: true }
})

// Apply discount to order
ipcMain.handle('orders:applyDiscount', (_event, { order_id, discount, discount_type }) => {
  const d = requireDB()
  d.prepare('UPDATE orders SET discount = ?, discount_type = ?, updated_at = ? WHERE id = ?')
    .run(discount, discount_type ?? 'fixed', new Date().toISOString(), order_id)
  return { success: true }
})

// Full payment — invoice + mark paid + free table (transaction)
ipcMain.handle('orders:pay', (_event, { order_id, payment_method, cash_given }) => {
  const d = requireDB()
  const order = d.prepare('SELECT * FROM orders WHERE id = ?').get(order_id)
  if (!order)              return { success: false, error: 'Porosia nuk u gjet' }
  if (order.status !== 'open') return { success: false, error: 'Porosia nuk është aktive' }

  const items    = d.prepare(`SELECT quantity, unit_price, product_id FROM order_items WHERE order_id = ? AND status != 'cancelled'`).all(order_id)
  const subtotal = items.reduce((s, i) => s + i.quantity * i.unit_price, 0)
  const discAmt  = order.discount_type === 'percent'
    ? subtotal * (order.discount ?? 0) / 100 : (order.discount ?? 0)
  const total    = Math.max(0, subtotal - discAmt)
  const change   = Math.max(0, (cash_given ?? 0) - total)

  const today = new Date().toISOString().slice(0, 10).replace(/-/g, '')
  const { cnt } = d.prepare("SELECT COUNT(*) AS cnt FROM invoices WHERE invoice_number LIKE ?").get(`INV-${today}-%`)
  const invoiceNumber = `INV-${today}-${String(cnt + 1).padStart(4, '0')}`

  // Prepare stock-deduction statements outside the transaction for efficiency
  const getStock   = d.prepare('SELECT stock, serve_ml FROM products WHERE id = ?')
  const setStock   = d.prepare('UPDATE products SET stock = ?, updated_at = ? WHERE id = ?')
  const logSale    = d.prepare(`
    INSERT INTO stock_movements
      (product_id, user_id, type, qty_before, qty_change, qty_after, notes, created_at)
    VALUES (?, ?, 'sale', ?, ?, ?, ?, ?)
  `)

  try {
    let invoiceId
    const now = new Date().toISOString()
    d.transaction(() => {
      const inv = d.prepare(`
        INSERT INTO invoices
          (order_id, invoice_number, subtotal, discount, tax, total, payment_method, cash_given, change_given, issued_at)
        VALUES (?, ?, ?, ?, 0, ?, ?, ?, ?, ?)
      `).run(order_id, invoiceNumber, subtotal, discAmt, total,
             payment_method ?? 'cash', cash_given ?? 0, change, now)
      invoiceId = inv.lastInsertRowid
      d.prepare("UPDATE orders SET status = 'paid', updated_at = ? WHERE id = ?").run(now, order_id)
      // Table stays 'occupied' after payment — staff frees it manually when customers leave

      // Auto-deduct stock for each sold item (only for tracked products, i.e. stock IS NOT NULL)
      for (const item of items) {
        const prod = getStock.get(item.product_id)
        if (prod && prod.stock !== null) {
          const before = prod.stock
          // For ml-tracked products deduct serve_ml × qty; otherwise deduct qty units
          const deduct = prod.serve_ml != null ? item.quantity * prod.serve_ml : item.quantity
          const after  = Math.max(0, before - deduct)
          setStock.run(after, now, item.product_id)
          logSale.run(
            item.product_id, order.user_id ?? null,
            before, after - before, after,
            `Shitje · ${invoiceNumber}`, now
          )
        }
      }
    })()
    return { success: true, invoice_id: invoiceId, invoice_number: invoiceNumber, total, change }
  } catch (err) {
    return { success: false, error: err.message }
  }
})

// Force-cancel an order (used when freeing a table manually — ignores unpaid items)
ipcMain.handle('orders:forceCancel', (_event, { order_id }) => {
  const d = requireDB()
  const order = d.prepare('SELECT * FROM orders WHERE id = ?').get(order_id)
  if (!order) return { success: false, error: 'Porosia nuk u gjet' }
  const now = new Date().toISOString()
  d.transaction(() => {
    d.prepare("UPDATE order_items SET status = 'cancelled' WHERE order_id = ?").run(order_id)
    d.prepare("UPDATE orders SET status = 'cancelled', updated_at = ? WHERE id = ?").run(now, order_id)
  })()
  return { success: true }
})

// Cancel an order — blocked if the order has non-cancelled items (must pay first)
ipcMain.handle('orders:cancel', (_event, { order_id }) => {
  const d = requireDB()
  const order = d.prepare('SELECT * FROM orders WHERE id = ?').get(order_id)
  if (!order) return { success: false, error: 'Porosia nuk u gjet' }

  const itemCount = d.prepare(`
    SELECT COUNT(*) AS cnt FROM order_items
    WHERE order_id = ? AND status != 'cancelled'
  `).get(order_id)

  if (itemCount && itemCount.cnt > 0) {
    return { success: false, error: 'Porosia ka artikuj të pa paguar. Kryeni pagesën para anulimit.' }
  }

  // Empty order — safe to cancel and free the table
  d.prepare("UPDATE orders SET status = 'cancelled', updated_at = ? WHERE id = ?")
    .run(new Date().toISOString(), order_id)
  if (order.table_id) d.prepare("UPDATE tables SET status = 'free' WHERE id = ?").run(order.table_id)
  return { success: true }
})

ipcMain.handle('orders:list', (_event, filters = {}) => {
  const d = requireDB()
  let query = `
    SELECT o.*, t.table_number, u.full_name as waiter_name
    FROM orders o
    LEFT JOIN tables t ON o.table_id = t.id
    LEFT JOIN users u ON o.user_id = u.id
  `
  const params = []
  const where = []
  if (filters.status)   { where.push('o.status = ?');   params.push(filters.status) }
  if (filters.table_id) { where.push('o.table_id = ?'); params.push(filters.table_id) }
  if (where.length) query += ' WHERE ' + where.join(' AND ')
  query += ' ORDER BY o.created_at DESC'
  return d.prepare(query).all(...params)
})

ipcMain.handle('orders:create', (_event, data) => {
  const d = requireDB()
  const activeShift = d.prepare("SELECT id FROM shifts WHERE status='open' LIMIT 1").get()
  if (!activeShift) return { success: false, error: 'Nuk ka turn aktiv. Hapni turnin fillimisht.' }
  const result = d.prepare(`
    INSERT INTO orders (table_id, user_id, shift_id, status, notes, created_at, updated_at)
    VALUES (?, ?, ?, 'open', ?, ?, ?)
  `).run(data.table_id, data.user_id, activeShift.id, data.notes ?? '', new Date().toISOString(), new Date().toISOString())

  if (data.items?.length) {
    const insertItem = d.prepare(`
      INSERT INTO order_items (order_id, product_id, quantity, unit_price, notes)
      VALUES (?, ?, ?, ?, ?)
    `)
    for (const item of data.items) {
      insertItem.run(result.lastInsertRowid, item.product_id, item.quantity, item.unit_price, item.notes ?? '')
    }
  }

  if (data.table_id) {
    d.prepare('UPDATE tables SET status = ? WHERE id = ?').run('occupied', data.table_id)
  }

  return { id: result.lastInsertRowid }
})

ipcMain.handle('orders:getItems', (_event, orderId) => {
  const d = requireDB()
  return d.prepare(`
    SELECT oi.*, p.name as product_name
    FROM order_items oi
    JOIN products p ON oi.product_id = p.id
    WHERE oi.order_id = ?
  `).all(orderId)
})

ipcMain.handle('orders:updateStatus', (_event, { id, status }) => {
  const d = requireDB()
  d.prepare('UPDATE orders SET status = ?, updated_at = ? WHERE id = ?')
    .run(status, new Date().toISOString(), id)
  return { success: true }
})

// ─── File helpers (shared across Staff + Branding) ───────────────────────────
function fileToUrl(filePath) {
  if (!filePath) return null
  try { fs.accessSync(filePath); return pathToFileURL(filePath).href } catch { return null }
}

function fileExists(filePath) {
  if (!filePath) return false
  try { fs.accessSync(filePath); return true } catch { return false }
}

// ─── Staff IPC ───────────────────────────────────────────────────────────────
ipcMain.handle('staff:list', () => {
  const d = requireDB()
  const rows = d.prepare(`
    SELECT id, username, full_name, first_name, last_name, role, is_active,
           phone, id_number, birth_date, hire_date, address,
           emergency_contact, contract_type, salary, notes,
           photo_path, id_document_path,
           last_login, created_at, updated_at
    FROM users
    ORDER BY COALESCE(first_name, full_name) ASC
  `).all()
  // photo_path  → converted to file:// URL (safe to display)
  // id_document_path → NOT sent to renderer; only boolean flag exposed
  return rows.map(({ photo_path, id_document_path, ...rest }) => ({
    ...rest,
    photo_url:       fileToUrl(photo_path),
    has_id_document: fileExists(id_document_path),
  }))
})

ipcMain.handle('staff:create', async (_event, data) => {
  const d = requireDB()
  const bcrypt   = require('bcryptjs')
  const hash     = await bcrypt.hash(data.password, 12)
  const fullName = [data.first_name, data.last_name].filter(Boolean).join(' ').trim()
                   || data.username

  const r = d.prepare(`
    INSERT INTO users (
      username, password_hash, full_name, first_name, last_name,
      role, is_active, phone, id_number, birth_date, hire_date,
      address, emergency_contact, contract_type, salary, notes,
      created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    data.username, hash, fullName,
    data.first_name        ?? null,
    data.last_name         ?? null,
    data.role              ?? 'waiter',
    data.is_active         ?? 1,
    data.phone             ?? null,
    data.id_number         ?? null,
    data.birth_date        ?? null,
    data.hire_date         ?? null,
    data.address           ?? null,
    data.emergency_contact ?? null,
    data.contract_type     ?? 'full_time',
    data.salary            ?? null,
    data.notes             ?? null,
    new Date().toISOString(), new Date().toISOString()
  )
  return { id: r.lastInsertRowid }
})

ipcMain.handle('staff:update', (_event, { id, ...data }) => {
  const d = requireDB()
  const allowed = [
    'first_name', 'last_name', 'role', 'is_active',
    'phone', 'id_number', 'birth_date', 'hire_date',
    'address', 'emergency_contact', 'contract_type', 'salary', 'notes',
  ]
  const fields = Object.keys(data).filter(k => allowed.includes(k))
  if (!fields.length) return { success: false }

  // Keep full_name in sync with split name
  const current = d.prepare('SELECT first_name, last_name FROM users WHERE id = ?').get(id)
  const fn = (data.first_name ?? current?.first_name ?? '').trim()
  const ln = (data.last_name  ?? current?.last_name  ?? '').trim()
  fields.push('full_name')
  data.full_name = [fn, ln].filter(Boolean).join(' ') || data.username || ''

  const setClause = fields.map(k => `${k} = ?`).join(', ')
  d.prepare(`UPDATE users SET ${setClause}, updated_at = ? WHERE id = ?`)
    .run(...fields.map(k => data[k]), new Date().toISOString(), id)
  return { success: true }
})

ipcMain.handle('staff:setPassword', async (_event, { id, password }) => {
  const d = requireDB()
  const bcrypt = require('bcryptjs')
  const hash   = await bcrypt.hash(password, 12)
  d.prepare('UPDATE users SET password_hash = ?, updated_at = ? WHERE id = ?')
    .run(hash, new Date().toISOString(), id)
  return { success: true }
})

ipcMain.handle('staff:toggleActive', (_event, { id }) => {
  const d = requireDB()
  d.prepare(`
    UPDATE users SET is_active = CASE WHEN is_active = 1 THEN 0 ELSE 1 END,
    updated_at = ? WHERE id = ?
  `).run(new Date().toISOString(), id)
  return { success: true }
})

ipcMain.handle('staff:delete', (_event, { id }) => {
  const d = requireDB()
  const { cnt } = d.prepare('SELECT COUNT(*) AS cnt FROM orders WHERE user_id = ?').get(id)
  if (cnt > 0) {
    return { success: false, error: `Stafi ka ${cnt} porosi të lidhura. Nuk mund të fshihet.` }
  }
  d.prepare('DELETE FROM users WHERE id = ?').run(id)
  return { success: true }
})

// Upload profile photo — opens native dialog, copies to userData/uploads/staff/{id}/
ipcMain.handle('staff:uploadPhoto', async (_event, { id }) => {
  try {
    const result = await dialog.showOpenDialog(mainWindow, {
      title: 'Zgjidh foton e profilit',
      filters: [{ name: 'Imazhe', extensions: ['png', 'jpg', 'jpeg', 'webp'] }],
      properties: ['openFile'],
    })
    if (result.canceled || !result.filePaths.length) return { success: false, canceled: true }

    const src = result.filePaths[0]
    const ext = path.extname(src).toLowerCase()

    const uploadDir = path.join(app.getPath('userData'), 'uploads', 'staff', String(id))
    fs.mkdirSync(uploadDir, { recursive: true })

    // Remove any previous photo (any supported extension)
    for (const e of ['.png', '.jpg', '.jpeg', '.webp']) {
      try { fs.unlinkSync(path.join(uploadDir, `photo${e}`)) } catch { /* gone */ }
    }

    const dest = path.join(uploadDir, `photo${ext}`)
    fs.copyFileSync(src, dest)

    requireDB()
      .prepare('UPDATE users SET photo_path = ?, updated_at = ? WHERE id = ?')
      .run(dest, new Date().toISOString(), id)

    return { success: true, photo_url: pathToFileURL(dest).href }
  } catch (err) {
    console.error('[Staff] uploadPhoto error:', err)
    return { success: false, error: err.message }
  }
})

// Remove profile photo
ipcMain.handle('staff:removePhoto', (_event, { id }) => {
  try {
    const d = requireDB()
    const row = d.prepare('SELECT photo_path FROM users WHERE id = ?').get(id)
    if (row?.photo_path) try { fs.unlinkSync(row.photo_path) } catch { /* gone */ }
    d.prepare('UPDATE users SET photo_path = NULL, updated_at = ? WHERE id = ?')
      .run(new Date().toISOString(), id)
    return { success: true }
  } catch (err) {
    return { success: false, error: err.message }
  }
})

// Upload ID document (PDF/image) — path stays in DB only, never sent to renderer
ipcMain.handle('staff:uploadDocument', async (_event, { id }) => {
  try {
    const result = await dialog.showOpenDialog(mainWindow, {
      title: 'Ngarko dokumentin e ID-së',
      filters: [{ name: 'Dokumente & Imazhe', extensions: ['pdf', 'jpg', 'jpeg', 'png'] }],
      properties: ['openFile'],
    })
    if (result.canceled || !result.filePaths.length) return { success: false, canceled: true }

    const src = result.filePaths[0]
    const ext = path.extname(src).toLowerCase()

    const uploadDir = path.join(app.getPath('userData'), 'uploads', 'staff', String(id))
    fs.mkdirSync(uploadDir, { recursive: true })

    for (const e of ['.pdf', '.jpg', '.jpeg', '.png']) {
      try { fs.unlinkSync(path.join(uploadDir, `id_doc${e}`)) } catch { /* gone */ }
    }

    const dest = path.join(uploadDir, `id_doc${ext}`)
    fs.copyFileSync(src, dest)

    requireDB()
      .prepare('UPDATE users SET id_document_path = ?, updated_at = ? WHERE id = ?')
      .run(dest, new Date().toISOString(), id)

    return { success: true, has_document: true }
  } catch (err) {
    console.error('[Staff] uploadDocument error:', err)
    return { success: false, error: err.message }
  }
})

// Remove ID document
ipcMain.handle('staff:removeDocument', (_event, { id }) => {
  try {
    const d = requireDB()
    const row = d.prepare('SELECT id_document_path FROM users WHERE id = ?').get(id)
    if (row?.id_document_path) try { fs.unlinkSync(row.id_document_path) } catch { /* gone */ }
    d.prepare('UPDATE users SET id_document_path = NULL, updated_at = ? WHERE id = ?')
      .run(new Date().toISOString(), id)
    return { success: true }
  } catch (err) {
    return { success: false, error: err.message }
  }
})

// Open ID document in system default app (admin use — contract / reference)
ipcMain.handle('staff:openDocument', (_event, { id }) => {
  try {
    const d = requireDB()
    const row = d.prepare('SELECT id_document_path FROM users WHERE id = ?').get(id)
    if (!row?.id_document_path) return { success: false, error: 'Nuk ka dokument të ngarkuar' }
    fs.accessSync(row.id_document_path) // throws if missing
    shell.openPath(row.id_document_path)
    return { success: true }
  } catch (err) {
    return { success: false, error: err.message }
  }
})

// Full activity summary for a staff member (orders, revenue, shifts, top products)
ipcMain.handle('staff:getActivity', (_event, { staff_id, from, to }) => {
  const d = requireDB()

  // Date clause for invoice-based queries
  const ip = [staff_id]
  let idc = ''
  if (from && to) { idc = ' AND DATE(i.issued_at) >= ? AND DATE(i.issued_at) <= ?'; ip.push(from, to) }

  // Date clause for order-based queries (use created_at on orders)
  const op = [staff_id]
  let odc = ''
  if (from && to) { odc = ' AND DATE(o.created_at) >= ? AND DATE(o.created_at) <= ?'; op.push(from, to) }

  // ── Invoice / revenue summary ───────────────────────────────────
  const invoiceSummary = d.prepare(`
    SELECT
      COUNT(DISTINCT i.id)         AS invoices_count,
      COALESCE(SUM(i.total), 0)    AS total_revenue,
      COALESCE(AVG(i.total), 0)    AS avg_order,
      COALESCE(SUM(CASE WHEN i.payment_method = 'cash' THEN i.total ELSE 0 END), 0) AS cash_revenue,
      COALESCE(SUM(CASE WHEN i.payment_method = 'card' THEN i.total ELSE 0 END), 0) AS card_revenue
    FROM invoices i
    JOIN orders o ON i.order_id = o.id
    WHERE o.user_id = ?${idc}
  `).get(...ip)

  // ── Total orders opened (all statuses) ──────────────────────────
  const ordersSummary = d.prepare(`
    SELECT
      COUNT(*)                                                            AS total_orders,
      SUM(CASE WHEN status = 'paid'      THEN 1 ELSE 0 END)             AS paid_orders,
      SUM(CASE WHEN status = 'cancelled' THEN 1 ELSE 0 END)             AS cancelled_orders,
      SUM(CASE WHEN status = 'open'      THEN 1 ELSE 0 END)             AS open_orders
    FROM orders o
    WHERE o.user_id = ?${odc}
  `).get(...op)

  // ── Shifts where this staff member had orders ───────────────────
  // (Works for waiters too — they don't open shifts, but their orders link to a shift)
  const sp = [staff_id, ...op.slice(1)]
  const shiftsSummary = d.prepare(`
    SELECT
      COUNT(DISTINCT s.id)  AS shifts_count,
      COALESCE(SUM(CASE WHEN s.closed_at IS NOT NULL
        THEN ROUND((julianday(s.closed_at) - julianday(s.opened_at)) * 24, 1)
        ELSE 0 END), 0)     AS total_hours
    FROM orders o
    JOIN shifts s ON o.shift_id = s.id
    WHERE o.user_id = ?${odc}
  `).get(...sp)

  // ── Top products sold by this staff member ──────────────────────
  const topProducts = d.prepare(`
    SELECT p.name,
           SUM(oi.quantity)                 AS qty,
           SUM(oi.quantity * oi.unit_price) AS revenue
    FROM order_items oi
    JOIN products p ON oi.product_id = p.id
    JOIN orders o   ON oi.order_id   = o.id
    JOIN invoices i ON i.order_id    = o.id
    WHERE o.user_id = ? AND o.status = 'paid' AND oi.status != 'cancelled'${idc}
    GROUP BY p.id, p.name
    ORDER BY qty DESC
    LIMIT 8
  `).all(...ip)

  // ── Recent invoices ─────────────────────────────────────────────
  const recentInvoices = d.prepare(`
    SELECT i.invoice_number, i.total, i.payment_method, i.issued_at,
           t.table_number
    FROM invoices i
    JOIN orders o ON i.order_id = o.id
    LEFT JOIN tables t ON o.table_id = t.id
    WHERE o.user_id = ?${idc}
    ORDER BY i.issued_at DESC
    LIMIT 15
  `).all(...ip)

  // ── Shifts where this staff member worked (via orders) ──────────
  const recentShifts = d.prepare(`
    SELECT s.id, s.opened_at, s.closed_at, s.status,
           COUNT(DISTINCT o.id) AS orders_count,
           COALESCE(SUM(i.total), 0) AS shift_revenue
    FROM orders o
    JOIN shifts s ON o.shift_id = s.id
    LEFT JOIN invoices i ON i.order_id = o.id
    WHERE o.user_id = ?${odc}
    GROUP BY s.id
    ORDER BY s.opened_at DESC
    LIMIT 8
  `).all(...sp)

  return {
    summary: { ...invoiceSummary, ...ordersSummary, ...shiftsSummary },
    topProducts,
    recentInvoices,
    recentShifts,
  }
})

// ─── Inventory IPC ───────────────────────────────────────────────────────────
// All active products with current stock
ipcMain.handle('inventory:getProducts', () => {
  const d = requireDB()
  return d.prepare(`
    SELECT p.id, p.name, p.stock, p.is_active, p.box_size, p.serve_ml, p.bottle_ml,
           c.id    AS category_id,
           c.name  AS category_name,
           c.icon  AS category_icon,
           c.color AS category_color
    FROM products p
    LEFT JOIN categories c ON p.category_id = c.id
    WHERE p.is_active = 1
    ORDER BY c.sort_order, p.sort_order, p.name
  `).all()
})

// Adjust stock and log movement
ipcMain.handle('inventory:adjust', (_event, { product_id, type, qty, notes, user_id }) => {
  const d = requireDB()
  const product = d.prepare('SELECT stock FROM products WHERE id = ?').get(product_id)
  if (!product) return { success: false, error: 'Produkti nuk u gjet' }

  const n      = Math.max(0, parseFloat(qty) || 0)
  const before = product.stock ?? 0

  if (type !== 'set' && n <= 0) return { success: false, error: 'Sasia duhet të jetë pozitive' }

  let after
  let change
  if (type === 'set')      { after = n;                        change = n - before }
  else if (type === 'in')  { after = before + n;               change = n          }
  else                     { after = Math.max(0, before - n);  change = -n         }

  try {
    d.transaction(() => {
      d.prepare('UPDATE products SET stock = ?, updated_at = ? WHERE id = ?')
        .run(after, new Date().toISOString(), product_id)
      d.prepare(`
        INSERT INTO stock_movements
          (product_id, user_id, type, qty_before, qty_change, qty_after, notes, created_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?)
      `).run(product_id, user_id ?? null, type, before, change, after, notes ?? '', new Date().toISOString())
    })()
    return { success: true, qty_after: after }
  } catch (err) {
    return { success: false, error: err.message }
  }
})

// Movement history for one product
ipcMain.handle('inventory:getMovements', (_event, { product_id, limit = 80 }) => {
  const d = requireDB()
  return d.prepare(`
    SELECT sm.*, u.full_name AS user_name
    FROM stock_movements sm
    LEFT JOIN users u ON sm.user_id = u.id
    WHERE sm.product_id = ?
    ORDER BY sm.created_at DESC
    LIMIT ?
  `).all(product_id, limit)
})

// ─── Reports IPC ─────────────────────────────────────────────────────────────
// Summary KPIs for a date range (from/to = 'YYYY-MM-DD')
ipcMain.handle('reports:getSummary', (_event, { from, to }) => {
  const d = requireDB()
  const row = d.prepare(`
    SELECT
      COALESCE(SUM(total), 0)       AS total_revenue,
      COUNT(*)                      AS invoices_count,
      COALESCE(AVG(total), 0)       AS avg_order_value
    FROM invoices
    WHERE DATE(issued_at) >= ? AND DATE(issued_at) <= ?
  `).get(from, to)

  const byMethod = d.prepare(`
    SELECT payment_method,
           COALESCE(SUM(total), 0) AS amount,
           COUNT(*)                AS cnt
    FROM invoices
    WHERE DATE(issued_at) >= ? AND DATE(issued_at) <= ?
    GROUP BY payment_method
  `).all(from, to)

  return { ...row, by_payment: byMethod }
})

// Daily sales for bar chart
ipcMain.handle('reports:getSalesByDay', (_event, { from, to }) => {
  const d = requireDB()
  return d.prepare(`
    SELECT DATE(issued_at) AS date,
           COALESCE(SUM(total), 0) AS revenue,
           COUNT(*) AS cnt
    FROM invoices
    WHERE DATE(issued_at) >= ? AND DATE(issued_at) <= ?
    GROUP BY DATE(issued_at)
    ORDER BY date
  `).all(from, to)
})

// Hourly distribution
ipcMain.handle('reports:getHourlySales', (_event, { from, to }) => {
  const d = requireDB()
  return d.prepare(`
    SELECT CAST(strftime('%H', issued_at) AS INTEGER) AS hour,
           COALESCE(SUM(total), 0) AS revenue,
           COUNT(*) AS cnt
    FROM invoices
    WHERE DATE(issued_at) >= ? AND DATE(issued_at) <= ?
    GROUP BY hour
    ORDER BY hour
  `).all(from, to)
})

// Top products by revenue
ipcMain.handle('reports:getTopProducts', (_event, { from, to, limit = 10 }) => {
  const d = requireDB()
  return d.prepare(`
    SELECT p.id, p.name,
           SUM(oi.quantity)                 AS qty_sold,
           SUM(oi.quantity * oi.unit_price) AS revenue
    FROM order_items oi
    JOIN products p ON oi.product_id = p.id
    JOIN orders   o ON oi.order_id   = o.id
    WHERE o.status = 'paid'
      AND DATE(o.updated_at) >= ?
      AND DATE(o.updated_at) <= ?
      AND oi.status != 'cancelled'
    GROUP BY p.id
    ORDER BY revenue DESC
    LIMIT ?
  `).all(from, to, limit)
})

// Paginated invoice history
ipcMain.handle('reports:getInvoices', (_event, { from, to, limit = 50, offset = 0, method }) => {
  const d = requireDB()
  const params = [from, to]
  const methodClause = (method && method !== 'all') ? ' AND i.payment_method = ?' : ''
  if (method && method !== 'all') params.push(method)

  const rows = d.prepare(`
    SELECT i.*,
           t.table_number,
           t.name     AS table_name,
           u.full_name AS waiter_name
    FROM invoices i
    JOIN   orders  o ON i.order_id  = o.id
    LEFT JOIN tables t ON o.table_id  = t.id
    LEFT JOIN users  u ON o.user_id   = u.id
    WHERE DATE(i.issued_at) >= ? AND DATE(i.issued_at) <= ?${methodClause}
    ORDER BY i.issued_at DESC
    LIMIT ? OFFSET ?
  `).all(...params, limit, offset)

  const { total } = d.prepare(`
    SELECT COUNT(*) AS total FROM invoices i
    WHERE DATE(i.issued_at) >= ? AND DATE(i.issued_at) <= ?${methodClause}
  `).get(...params)

  return { rows, total }
})

// ─── Shifts IPC ──────────────────────────────────────────────────────────────
ipcMain.handle('shifts:open', (_event, { user_id }) => {
  const d = requireDB()
  const active = d.prepare("SELECT id FROM shifts WHERE status = 'open' LIMIT 1").get()
  if (active) return { id: active.id, existing: true }

  const result = d.prepare(`
    INSERT INTO shifts (user_id, status, opened_at) VALUES (?, 'open', ?)
  `).run(user_id, new Date().toISOString())
  return { id: result.lastInsertRowid, existing: false }
})

ipcMain.handle('shifts:close', (_event, { id, cash_amount, notes }) => {
  const d = requireDB()
  d.prepare('UPDATE shifts SET status = ?, closed_at = ?, cash_amount = ?, notes = ? WHERE id = ?')
    .run('closed', new Date().toISOString(), cash_amount ?? 0, notes ?? '', id)
  return { success: true }
})

// Get the currently open global shift (one active shift at a time)
ipcMain.handle('shifts:getActive', () => {
  const d = requireDB()
  return d.prepare(`
    SELECT s.*, u.full_name AS user_name
    FROM shifts s LEFT JOIN users u ON s.user_id = u.id
    WHERE s.status = 'open' ORDER BY s.opened_at DESC LIMIT 1
  `).get() ?? null
})

// All shifts with computed revenue (joined by time range)
ipcMain.handle('shifts:list', () => {
  const d = requireDB()
  return d.prepare(`
    SELECT
      s.id, s.user_id, s.status, s.opened_at, s.closed_at,
      s.cash_amount, s.notes,
      u.full_name AS user_name,
      COALESCE(
        (SELECT SUM(i.total)
         FROM invoices i
         JOIN orders o ON i.order_id = o.id
         WHERE i.issued_at >= s.opened_at
           AND (s.closed_at IS NULL OR i.issued_at <= s.closed_at)),
        0
      ) AS revenue,
      COALESCE(
        (SELECT COUNT(*)
         FROM invoices i
         JOIN orders o ON i.order_id = o.id
         WHERE i.issued_at >= s.opened_at
           AND (s.closed_at IS NULL OR i.issued_at <= s.closed_at)),
        0
      ) AS invoices_count
    FROM shifts s
    LEFT JOIN users u ON s.user_id = u.id
    ORDER BY s.opened_at DESC
    LIMIT 200
  `).all()
})

// Detailed summary for a single shift
ipcMain.handle('shifts:getSummary', (_event, { shift_id }) => {
  const d = requireDB()
  const shift = d.prepare(`
    SELECT s.*, u.full_name AS user_name
    FROM shifts s LEFT JOIN users u ON s.user_id = u.id
    WHERE s.id = ?
  `).get(shift_id)
  if (!shift) return null

  const revenue = d.prepare(`
    SELECT
      COALESCE(SUM(i.total), 0) AS total,
      COALESCE(SUM(CASE WHEN i.payment_method = 'cash' THEN i.total ELSE 0 END), 0) AS cash,
      COALESCE(SUM(CASE WHEN i.payment_method = 'card' THEN i.total ELSE 0 END), 0) AS card,
      COUNT(*) AS invoices_count,
      COALESCE(AVG(i.total), 0) AS avg_order
    FROM invoices i
    JOIN orders o ON i.order_id = o.id
    WHERE i.issued_at >= ?
      AND (? IS NULL OR i.issued_at <= ?)
  `).get(shift.opened_at, shift.closed_at, shift.closed_at)

  const exp = d.prepare(`
    SELECT COALESCE(SUM(amount), 0) AS total, COUNT(*) AS cnt
    FROM expenses
    WHERE created_at >= ? AND (? IS NULL OR created_at <= ?)
  `).get(shift.opened_at, shift.closed_at, shift.closed_at)

  return { ...shift, ...revenue, expenses_total: exp.total, expenses_count: exp.cnt }
})

// ─── Expenses IPC ─────────────────────────────────────────────────────────────
ipcMain.handle('expenses:list', (_event, { from, to, category, limit = 100, offset = 0 } = {}) => {
  const d = requireDB()
  const params = []; const where = []
  if (from)     { where.push('DATE(e.date) >= ?'); params.push(from) }
  if (to)       { where.push('DATE(e.date) <= ?'); params.push(to) }
  if (category) { where.push('e.category = ?');    params.push(category) }
  const whereClause = where.length ? 'WHERE ' + where.join(' AND ') : ''
  const rows = d.prepare(`
    SELECT e.*, u.full_name AS recorded_by, s.full_name AS staff_name
    FROM expenses e
    LEFT JOIN users u ON e.user_id  = u.id
    LEFT JOIN users s ON e.staff_id = s.id
    ${whereClause} ORDER BY e.date DESC, e.created_at DESC LIMIT ? OFFSET ?
  `).all(...params, limit, offset)
  const { total }       = d.prepare(`SELECT COUNT(*) AS total FROM expenses e ${whereClause}`).get(...params)
  const { grand_total } = d.prepare(`SELECT COALESCE(SUM(e.amount),0) AS grand_total FROM expenses e ${whereClause}`).get(...params)
  return { rows, total, grand_total }
})

ipcMain.handle('expenses:create', (_event, data) => {
  const d = requireDB()
  const r = d.prepare(`
    INSERT INTO expenses (date, category, amount, description, reference, staff_id, user_id, shift_id, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    data.date        ?? new Date().toISOString().slice(0, 10),
    data.category    ?? 'other',
    data.amount      ?? 0,
    data.description ?? '',
    data.reference   ?? '',
    data.staff_id    ?? null,
    data.user_id     ?? null,
    data.shift_id    ?? null,
    new Date().toISOString()
  )
  return { id: r.lastInsertRowid }
})

ipcMain.handle('expenses:update', (_event, { id, ...data }) => {
  const d = requireDB()
  const allowed = ['date', 'category', 'amount', 'description', 'reference', 'staff_id', 'shift_id']
  const fields = Object.keys(data).filter(k => allowed.includes(k))
  if (!fields.length) return { success: false }
  const setClause = fields.map(k => `${k} = ?`).join(', ')
  d.prepare(`UPDATE expenses SET ${setClause} WHERE id = ?`).run(...fields.map(k => data[k]), id)
  return { success: true }
})

ipcMain.handle('expenses:delete', (_event, { id }) => {
  const d = requireDB()
  d.prepare('DELETE FROM expenses WHERE id = ?').run(id)
  return { success: true }
})

ipcMain.handle('expenses:summary', (_event, { from, to } = {}) => {
  const d = requireDB()
  const params = []; const where = []
  if (from) { where.push('DATE(date) >= ?'); params.push(from) }
  if (to)   { where.push('DATE(date) <= ?'); params.push(to) }
  const whereClause = where.length ? 'WHERE ' + where.join(' AND ') : ''
  return d.prepare(`
    SELECT category, COALESCE(SUM(amount), 0) AS total, COUNT(*) AS cnt
    FROM expenses ${whereClause} GROUP BY category
  `).all(...params)
})

// ─── Staff Payments IPC ───────────────────────────────────────────────────────
ipcMain.handle('staff_payments:list', (_event, { staff_id, type, limit = 50 } = {}) => {
  const d = requireDB()
  const params = [staff_id]; const where = ['p.staff_id = ?']
  if (type) { where.push('p.type = ?'); params.push(type) }
  return d.prepare(`
    SELECT p.*, u.full_name AS recorded_by
    FROM staff_payments p
    LEFT JOIN users u ON p.user_id = u.id
    WHERE ${where.join(' AND ')}
    ORDER BY p.payment_date DESC, p.created_at DESC
    LIMIT ?
  `).all(...params, limit)
})

ipcMain.handle('staff_payments:create', (_event, data) => {
  const d = requireDB()
  const r = d.prepare(`
    INSERT INTO staff_payments (staff_id, type, amount, payment_date, period_month, method, notes, user_id, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    data.staff_id,
    data.type,
    data.amount,
    data.payment_date ?? new Date().toISOString().slice(0, 10),
    data.period_month ?? null,
    data.method ?? 'cash',
    data.notes ?? '',
    data.user_id ?? null,
    new Date().toISOString()
  )
  return { id: r.lastInsertRowid }
})

ipcMain.handle('staff_payments:delete', (_event, { id }) => {
  const d = requireDB()
  d.prepare('DELETE FROM staff_payments WHERE id = ?').run(id)
  return { success: true }
})

// ─── Receipts IPC ─────────────────────────────────────────────────────────────
function generateReceiptHTML({ invoice, items, settings }) {
  const fmt = (n) => Number(n ?? 0).toLocaleString('sq-AL', { minimumFractionDigits: 0 })
  const fmtDate = (str) => {
    if (!str) return ''
    const d = new Date(str)
    return d.toLocaleString('sq-AL', {
      day: '2-digit', month: '2-digit', year: 'numeric',
      hour: '2-digit', minute: '2-digit',
    })
  }

  const itemRows = items.map(i => {
    const name   = (i.product_name ?? '').substring(0, 20).padEnd(20, ' ')
    const qty    = String(i.quantity).padStart(3, ' ')
    const price  = fmt(i.unit_price).padStart(7, ' ')
    const total  = fmt(i.quantity * i.unit_price).padStart(8, ' ')
    return `${name}${qty} x${price} =${total}`
  }).join('\n')

  const divider      = '─'.repeat(40)
  const businessName = settings.business_name || 'VizualX'
  const footer       = settings.receipt_footer || 'Faleminderit!'
  const logoHtml     = settings._logoDataUrl
    ? `<div class="center mt2"><img src="${settings._logoDataUrl}" style="max-height:60px;max-width:80%;object-fit:contain;display:block;margin:0 auto 4px" /></div>`
    : ''

  return `<!DOCTYPE html>
<html>
<head>
<meta charset="UTF-8">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; img-src data: 'self';">
<style>
  @page { size: 80mm auto; margin: 0; }
  * { margin: 0; padding: 0; box-sizing: border-box; }
  body {
    font-family: 'Courier New', Courier, monospace;
    font-size: 11px;
    width: 72mm;
    padding: 4mm 4mm;
    color: #000;
    background: #fff;
  }
  .center { text-align: center; }
  .bold   { font-weight: bold; }
  .big    { font-size: 14px; }
  .divider { white-space: pre; letter-spacing: 0; line-height: 1.4; }
  .pre    { white-space: pre; font-family: 'Courier New', Courier, monospace; }
  .mt1    { margin-top: 3px; }
  .mt2    { margin-top: 6px; }
  .row    { display: flex; justify-content: space-between; }
  .total-row { display: flex; justify-content: space-between; font-weight: bold; font-size: 13px; margin-top: 3px; }
</style>
</head>
<body>
  ${logoHtml}
  <div class="center bold big mt2">${businessName}</div>
  ${settings.business_address ? `<div class="center mt1">${settings.business_address}</div>` : ''}
  ${settings.business_phone   ? `<div class="center mt1">Tel: ${settings.business_phone}</div>` : ''}
  ${settings.tax_id           ? `<div class="center mt1">NIPT: ${settings.tax_id}</div>` : ''}
  <div class="center mt1">${fmtDate(invoice.issued_at)}</div>
  <div class="center mt1">Fatura: <span class="bold">${invoice.invoice_number}</span></div>

  <div class="divider mt2">${divider}</div>
  <div class="pre mt1">${itemRows}</div>
  <div class="divider mt1">${divider}</div>

  <div class="row mt1">
    <span>Nën-total</span>
    <span>${fmt(invoice.subtotal)} L</span>
  </div>
  ${invoice.discount > 0 ? `<div class="row mt1"><span>Zbritje</span><span>- ${fmt(invoice.discount)} L</span></div>` : ''}
  <div class="total-row mt1">
    <span>TOTAL</span>
    <span>${fmt(invoice.total)} L</span>
  </div>
  <div class="row mt1">
    <span>Mënyra</span>
    <span>${invoice.payment_method === 'cash' ? 'Cash' : 'Kartë'}</span>
  </div>
  ${invoice.cash_given > 0 ? `<div class="row mt1"><span>Cash dhënë</span><span>${fmt(invoice.cash_given)} L</span></div>` : ''}
  ${invoice.change_given > 0 ? `<div class="row mt1"><span>Kusur</span><span>${fmt(invoice.change_given)} L</span></div>` : ''}

  <div class="divider mt2">${divider}</div>
  <div class="center mt2">${footer}</div>
</body>
</html>`
}

ipcMain.handle('receipts:print', async (_event, { invoice_id }) => {
  try {
    const d = requireDB()
    const invoice = d.prepare(`
      SELECT i.*, t.table_number, t.name AS table_name
      FROM invoices i
      JOIN orders o ON i.order_id = o.id
      LEFT JOIN tables t ON o.table_id = t.id
      WHERE i.id = ?
    `).get(invoice_id)
    if (!invoice) return { success: false, error: 'Fatura nuk u gjet' }

    const items = d.prepare(`
      SELECT oi.quantity, oi.unit_price, p.name AS product_name
      FROM order_items oi
      JOIN products p ON oi.product_id = p.id
      WHERE oi.order_id = ? AND oi.status != 'cancelled'
      ORDER BY oi.created_at
    `).all(invoice.order_id)

    const settingsRows = d.prepare('SELECT key, value FROM settings').all()
    const settings = Object.fromEntries(settingsRows.map(r => [r.key, r.value]))

    // Embed logo as inline data URL so the offline BrowserWindow can render it
    if (settings.business_logo) {
      try {
        const ext     = path.extname(settings.business_logo).toLowerCase().replace('.', '')
        const mime    = ext === 'svg' ? 'image/svg+xml' : `image/${ext === 'jpg' ? 'jpeg' : ext}`
        const imgData = fs.readFileSync(settings.business_logo)
        settings._logoDataUrl = `data:${mime};base64,${imgData.toString('base64')}`
      } catch { /* file missing — skip logo */ }
    }

    const html = generateReceiptHTML({ invoice, items, settings })

    const tmpPath = path.join(app.getPath('temp'), `receipt-${Date.now()}.html`)
    fs.writeFileSync(tmpPath, html, 'utf8')

    const printResult = await new Promise((resolve) => {
      const win = new BrowserWindow({
        show: false,
        width: 380,
        height: 700,
        webPreferences: { contextIsolation: true, nodeIntegration: false },
      })
      win.loadFile(tmpPath)
      win.webContents.once('did-finish-load', () => {
        win.webContents.print({ silent: false, printBackground: true }, (success, err) => {
          try { win.close() } catch { /* ignore */ }
          try { fs.unlinkSync(tmpPath) } catch { /* ignore */ }
          if (success) {
            resolve({ success: true })
          } else {
            resolve({ success: false, error: err ?? 'Printimi dështoi' })
          }
        })
      })
      win.webContents.once('did-fail-load', () => {
        try { win.close() } catch { /* ignore */ }
        try { fs.unlinkSync(tmpPath) } catch { /* ignore */ }
        resolve({ success: false, error: 'Gabim gjatë ngarkimit të faturës' })
      })
    })

    if (printResult.success) {
      try { d.prepare('UPDATE invoices SET is_printed = 1 WHERE id = ?').run(invoice_id) } catch { /* ignore */ }
    }
    return printResult
  } catch (err) {
    console.error('[Receipts] print error:', err)
    return { success: false, error: err.message }
  }
})

// Return all invoices that have not been printed yet
ipcMain.handle('receipts:getPending', () => {
  const d = requireDB()
  return d.prepare(`
    SELECT i.id, i.invoice_number, i.total, i.payment_method, i.issued_at,
           t.table_number
    FROM invoices i
    JOIN orders o ON i.order_id = o.id
    LEFT JOIN tables t ON o.table_id = t.id
    WHERE i.is_printed = 0
    ORDER BY i.issued_at DESC
  `).all()
})

// ─── Settings IPC ─────────────────────────────────────────────────────────────
// Get all settings as a plain object
ipcMain.handle('settings:get', () => {
  const d = requireDB()
  const rows = d.prepare('SELECT key, value FROM settings').all()
  return Object.fromEntries(rows.map(r => [r.key, r.value]))
})

// Upsert one or more settings
ipcMain.handle('settings:set', (_event, data) => {
  const d = requireDB()
  const upsert = d.prepare('INSERT OR REPLACE INTO settings (key, value) VALUES (?, ?)')
  d.transaction((entries) => {
    for (const [key, value] of entries) {
      upsert.run(key, value === null || value === undefined ? '' : String(value))
    }
  })(Object.entries(data))
  return { success: true }
})

// ─── Branding IPC ─────────────────────────────────────────────────────────────
// Open file dialog → copy to userData/uploads/logo/ → save path in settings
ipcMain.handle('branding:uploadLogo', async () => {
  try {
    const result = await dialog.showOpenDialog(mainWindow, {
      title: 'Zgjidh logon e biznesit',
      filters: [{ name: 'Imazhe', extensions: ['png', 'jpg', 'jpeg', 'svg', 'webp'] }],
      properties: ['openFile'],
    })

    if (result.canceled || !result.filePaths.length) {
      return { success: false, canceled: true }
    }

    const src = result.filePaths[0]
    const ext = path.extname(src).toLowerCase()

    // Ensure destination directory exists
    const uploadDir = path.join(app.getPath('userData'), 'uploads', 'logo')
    fs.mkdirSync(uploadDir, { recursive: true })

    // Remove any existing logo file (any supported extension)
    for (const e of ['.png', '.jpg', '.jpeg', '.svg', '.webp']) {
      const old = path.join(uploadDir, `logo${e}`)
      try { fs.unlinkSync(old) } catch { /* already gone */ }
    }

    // Copy chosen file
    const dest = path.join(uploadDir, `logo${ext}`)
    fs.copyFileSync(src, dest)

    // Persist path in settings table
    const d = requireDB()
    d.prepare("INSERT OR REPLACE INTO settings (key, value) VALUES ('business_logo', ?)").run(dest)

    const imgData  = fs.readFileSync(dest)
    const mimeExt  = ext.replace('.', '')
    const mime     = mimeExt === 'svg' ? 'image/svg+xml' : `image/${mimeExt === 'jpg' ? 'jpeg' : mimeExt}`
    const dataUrl  = `data:${mime};base64,${imgData.toString('base64')}`
    return { success: true, path: dest, url: dataUrl }
  } catch (err) {
    console.error('[Branding] uploadLogo error:', err)
    return { success: false, error: err.message }
  }
})

// Delete logo file + clear settings key
ipcMain.handle('branding:removeLogo', () => {
  try {
    const d = requireDB()
    const row = d.prepare("SELECT value FROM settings WHERE key = 'business_logo'").get()
    if (row?.value) {
      try { fs.unlinkSync(row.value) } catch { /* already gone */ }
    }
    d.prepare("INSERT OR REPLACE INTO settings (key, value) VALUES ('business_logo', '')").run()
    return { success: true }
  } catch (err) {
    return { success: false, error: err.message }
  }
})

// Return file:// URL for the stored logo (null if none or file missing)
ipcMain.handle('branding:getLogoUrl', () => {
  try {
    const d = requireDB()
    const row = d.prepare("SELECT value FROM settings WHERE key = 'business_logo'").get()
    if (!row?.value) return { url: null }
    fs.accessSync(row.value) // throws if file doesn't exist
    const imgData = fs.readFileSync(row.value)
    const ext     = path.extname(row.value).toLowerCase().replace('.', '')
    const mime    = ext === 'svg' ? 'image/svg+xml' : `image/${ext === 'jpg' ? 'jpeg' : ext}`
    return { url: `data:${mime};base64,${imgData.toString('base64')}` }
  } catch {
    return { url: null }
  }
})

// ─── Document Templates IPC ───────────────────────────────────────────────────
ipcMain.handle('templates:list', () => {
  const d = requireDB()
  return d.prepare('SELECT * FROM document_templates ORDER BY id').all()
})

ipcMain.handle('templates:update', (_event, { id, title, content }) => {
  const d = requireDB()
  d.prepare(`UPDATE document_templates SET title = ?, content = ?, updated_at = datetime('now') WHERE id = ?`)
    .run(title, content, id)
  return { success: true }
})

// ─── Staff document generation (pdf-lib) ─────────────────────────────────────
const ROLE_LABELS = {
  admin:     'Administrator',
  manager:   'Menaxher',
  cashier:   'Arketar',
  waiter:    'Kamerier',
  bartender: 'Banakier',
  cleaner:   'Pastrues',
}

ipcMain.handle('staff:generateDocument', async (_event, {
  staff_id, type,
  employment_end_date   = null,   // optional: overrides '—' for end date
  employment_end_reason = null,   // required for reference, optional otherwise
}) => {
  try {
    const d = requireDB()

    // Fetch template, staff member, settings
    const template = d.prepare('SELECT * FROM document_templates WHERE type = ?').get(type)
    if (!template) return { success: false, error: 'Template nuk u gjet në bazën e të dhënave' }

    const member = d.prepare('SELECT * FROM users WHERE id = ?').get(staff_id)
    if (!member) return { success: false, error: 'Staferi nuk u gjet' }

    const settingsRows = d.prepare('SELECT key, value FROM settings').all()
    const settings = Object.fromEntries(settingsRows.map(r => [r.key, r.value]))

    // Fill all placeholders
    const fmt = (str) => str
      ? new Date(str).toLocaleDateString('sq-AL', { day: '2-digit', month: '2-digit', year: 'numeric' })
      : '\u2014' // em dash

    const filledContent = template.content
      .replace(/\{\{business_name\}\}/g,          settings.business_name    || '')
      .replace(/\{\{business_address\}\}/g,       settings.business_address || '')
      .replace(/\{\{business_phone\}\}/g,         settings.business_phone   || '')
      .replace(/\{\{business_nipt\}\}/g,          settings.tax_id           || '')
      .replace(/\{\{employee_full_name\}\}/g,     member.full_name          || '')
      .replace(/\{\{employee_position\}\}/g,      ROLE_LABELS[member.role]  || member.role || '')
      .replace(/\{\{employee_salary\}\}/g,        member.salary != null ? Number(member.salary).toLocaleString('sq-AL') : '\u2014')
      .replace(/\{\{contract_date\}\}/g,          fmt(new Date().toISOString()))
      .replace(/\{\{employment_start_date\}\}/g,  fmt(member.hire_date))
      .replace(/\{\{employment_end_date\}\}/g,    employment_end_date ? fmt(employment_end_date) : '\u2014')
      .replace(/\{\{employment_end_reason\}\}/g,  employment_end_reason || '')

    // Output path
    const docsDir = path.join(app.getPath('userData'), 'uploads', 'staff', String(staff_id), 'documents')
    fs.mkdirSync(docsDir, { recursive: true })
    const pdfPath = path.join(docsDir, `${type}_${Date.now()}.pdf`)

    // Generate PDF via pdf-lib (offline, full Albanian character support)
    await generateStaffDocument({
      filledContent,
      settings,
      logoPath:   settings.business_logo || null,
      outputPath: pdfPath,
    })

    shell.openPath(pdfPath)
    return { success: true, path: pdfPath }
  } catch (err) {
    console.error('[Staff] generateDocument error:', err)
    return { success: false, error: err.message }
  }
})

// List previously generated documents for a staff member
ipcMain.handle('staff:listDocuments', (_event, { id }) => {
  const docsDir = path.join(app.getPath('userData'), 'uploads', 'staff', String(id), 'documents')
  try {
    const files = fs.readdirSync(docsDir)
      .filter(f => f.endsWith('.pdf'))
      .map(f => {
        const full = path.join(docsDir, f)
        const stat = fs.statSync(full)
        const type = f.startsWith('contract') ? 'contract' : 'reference'
        return { name: f, path: full, type, created_at: stat.birthtime.toISOString() }
      })
      .sort((a, b) => new Date(b.created_at) - new Date(a.created_at))
    return files
  } catch { return [] }
})

// Open a specific generated document
ipcMain.handle('staff:openGeneratedDocument', (_event, { path: filePath }) => {
  try {
    fs.accessSync(filePath)
    shell.openPath(filePath)
    return { success: true }
  } catch (err) {
    return { success: false, error: err.message }
  }
})

// ─── Admin IPC ────────────────────────────────────────────────────────────────
// Hard-reset: delete all operational data, keep structure + settings + staff + menu
ipcMain.handle('admin:resetData', () => {
  const d = requireDB()
  d.transaction(() => {
    d.prepare('DELETE FROM order_items').run()
    d.prepare('DELETE FROM orders').run()
    d.prepare('DELETE FROM invoices').run()
    d.prepare('DELETE FROM shifts').run()
    d.prepare('DELETE FROM expenses').run()
    d.prepare('DELETE FROM staff_payments').run()
    d.prepare('DELETE FROM stock_movements').run()
    d.prepare("UPDATE tables SET status = 'free'").run()
  })()
  return { success: true }
})

// ─── Reports export ───────────────────────────────────────────────────────────
ipcMain.handle('reports:exportCsv', async (_event, { filename, content }) => {
  try {
    const { canceled, filePath } = await dialog.showSaveDialog({
      title: 'Eksporto raportin',
      defaultPath: filename,
      filters: [
        { name: 'CSV (Excel)', extensions: ['csv'] },
        { name: 'Të gjitha skedarët', extensions: ['*'] },
      ],
    })
    if (canceled || !filePath) return { success: false }
    // Write with UTF-8 BOM so Excel shows Albanian characters correctly
    fs.writeFileSync(filePath, '\ufeff' + content, 'utf8')
    shell.openPath(filePath)
    return { success: true, filePath }
  } catch (err) {
    return { success: false, error: err.message }
  }
})
