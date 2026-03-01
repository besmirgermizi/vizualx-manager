const { MIGRATION_SQL, SEED_SQL } = require('./schema.js')

// ─── Default document template content ────────────────────────────────────────
const DEFAULT_CONTRACT = `KONTRATË PUNE

E lidhur në datën {{contract_date}} ndërmjet:

PUNËDHËNËSIT:
Emri i Biznesit: {{business_name}}
Adresa: {{business_address}}
Telefon: {{business_phone}}
NIPT: {{business_nipt}}
(në vijim "Punëdhënësi")

dhe

PUNËMARRËSIT:
Emri i plotë: {{employee_full_name}}
Pozicioni: {{employee_position}}
(në vijim "Punëmarrësi")


NENI 1 – OBJEKTI I KONTRATËS

Punëdhënësi angazhon dhe Punëmarrësi pranon të punojë në pozicionin e "{{employee_position}}", në përputhje me kushtet e kësaj kontrate dhe legjislacionit të Republikës së Shqipërisë.


NENI 2 – KOHËZGJATJA

Kontrata fillon në datën {{employment_start_date}} dhe mbaron në datën {{employment_end_date}}.

Nëse asnjëra palë nuk njofton tjetrën 30 ditë para skadencës, kontrata konsiderohet e vazhduar automatikisht me të njëjtat kushte.


NENI 3 – VENDI DHE ORARI I PUNËS

Punëmarrësi ushtron detyrat e tij/saj pranë ambienteve të {{business_name}} ose ku cakton Punëdhënësi. Orari i punës është sipas rregullores së brendshme dhe Kodit të Punës të Republikës së Shqipërisë.


NENI 4 – PAGESA

Rroga mujore bruto: {{employee_salary}} Lekë, e paguar çdo fund muaji.

Rishikimi i pagës bëhet vetëm me marrëveshje me shkrim ndërmjet palëve.


NENI 5 – DETYRIMET E PUNËMARRËSIT

a) Kryerja e detyrave me profesionalizëm dhe në kohën e duhur.
b) Ruajtja e konfidencialitetit të informacionit të biznesit.
c) Respektimi i rregullores së brendshme të Punëdhënësit.
d) Njoftimi i menjëhershëm i Punëdhënësit në rast sëmundjeje ose pengese.


NENI 6 – DETYRIMET E PUNËDHËNËSIT

a) Pagimi i rrogës sipas marrëveshjes dhe në kohën e caktuar.
b) Sigurimi i kushteve të duhura dhe të sigurta pune.
c) Respektimi i të drejtave ligjore të Punëmarrësit.
d) Kryerja e kontributeve shoqërore dhe shëndetësore sipas ligjit.


NENI 7 – PUSHIMET

Punëmarrësi ka të drejtën e pushimit vjetor të paguar prej 28 ditë pune, sipas Kodit të Punës.


NENI 8 – ZGJIDHJA E KONTRATËS

a) Me marrëveshje të ndërsjellë të palëve.
b) Me njoftim 30-ditor nga secila palë.
c) Menjëherë, në rast shkelje të rëndë të detyrimeve kontraktuale.


NENI 9 – DISPOZITA TË FUNDIT

Kjo kontratë rregullohet nga legjislacioni i Republikës së Shqipërisë. Mosmarrëveshjet zgjidhen para gjykatës kompetente. Hartohet në 2 kopje origjinale, nga 1 për secilën palë.


___________________________          ___________________________
PUNËDHËNËSI                          PUNËMARRËSI
{{business_name}}                    {{employee_full_name}}

Data: {{contract_date}}              Data: {{contract_date}}`

const DEFAULT_REFERENCE = `REFERENCË PUNE

{{business_name}}
{{business_address}}
Tel: {{business_phone}}    NIPT: {{business_nipt}}

Datë: {{contract_date}}


VËRTËTIM / REFERENCË PUNE

Me anë të këtij dokumenti, {{business_name}} vërteton se:

Z./Znj. {{employee_full_name}}

ka qenë i/e punësuar pranë institucionit tonë në pozicionin e "{{employee_position}}", gjatë periudhës nga {{employment_start_date}} deri më {{employment_end_date}}.


Gjatë kësaj periudhe, Z./Znj. {{employee_full_name}} ka demonstruar:

  ✓  Profesionalizëm dhe përkushtim të lartë ndaj detyrave
  ✓  Aftësi të shkëlqyera komunikuese dhe ndërpersonale
  ✓  Sjellje korrekte dhe respektuese ndaj kolegëve dhe klientëve
  ✓  Nivel të lartë disipline dhe përgjegjshmërie

{{employment_end_reason}}

Rekomandojmë Z./Znj. {{employee_full_name}} si punonjës të aftë, besnik dhe profesional, dhe besojmë se do të jetë kontribut i vlefshëm për çdo institucion.

Për çdo pyetje shtesë, jemi në dispozicion tuajën.


Me respekt,

___________________________
{{business_name}}
Tel: {{business_phone}}

Data: {{contract_date}}`

/**
 * Run all migrations and seed data on an open better-sqlite3 instance.
 * Called once on app startup from electron/main.js
 */
function runMigrations(db) {
  try {
    db.exec(MIGRATION_SQL)
    console.log('[DB] Migrations applied')
    db.exec(SEED_SQL)
    console.log('[DB] Seed data applied')
    runColumnMigrations(db)
    console.log('[DB] Column migrations applied')
    runDataMigrations(db)
    console.log('[DB] Data migrations applied')
  } catch (err) {
    console.error('[DB] Migration error:', err)
    throw err
  }
}

/**
 * Seed rows that must be inserted via prepared statements (long strings, special chars).
 * Uses INSERT OR IGNORE so existing customised templates are never overwritten.
 */
function runDataMigrations(db) {
  const insert = db.prepare(`
    INSERT OR IGNORE INTO document_templates (type, title, content, updated_at)
    VALUES (?, ?, ?, datetime('now'))
  `)
  insert.run('contract',  'Kontratë Pune',  DEFAULT_CONTRACT)
  insert.run('reference', 'Referencë Pune', DEFAULT_REFERENCE)

  // Patch: replace old static departure sentence with {{employment_end_reason}} placeholder
  const ref = db.prepare("SELECT id, content FROM document_templates WHERE type = 'reference'").get()
  if (ref && !ref.content.includes('{{employment_end_reason}}')) {
    const patched = ref.content.replace(
      'Largimi nga institucioni ynë nuk lidhet me ndonjë shkelje disiplinore, por me rrethana personale.',
      '{{employment_end_reason}}'
    ).replace(
      // Also patch variant without typo in case user had old version
      'Largimi nga institucioni ynë nuk lidhet me ndonjë problem disiplinor, por me rrethana personale.',
      '{{employment_end_reason}}'
    )
    db.prepare("UPDATE document_templates SET content = ?, updated_at = datetime('now') WHERE id = ?")
      .run(patched, ref.id)
  }
}

/**
 * Safely add columns to existing tables.
 * SQLite does not support IF NOT EXISTS on ALTER TABLE,
 * so we check PRAGMA table_info first.
 */
function runColumnMigrations(db) {
  function addCol(table, col, def) {
    const exists = db.prepare(`PRAGMA table_info(${table})`).all().some(c => c.name === col)
    if (!exists) db.prepare(`ALTER TABLE ${table} ADD COLUMN ${col} ${def}`).run()
  }

  // ── Rebuild users table to add bartender/cleaner to CHECK constraint ──────
  const tableDef = db.prepare("SELECT sql FROM sqlite_master WHERE type='table' AND name='users'").get()
  if (tableDef && !tableDef.sql.includes('bartender')) {
    db.pragma('foreign_keys = OFF')
    db.transaction(() => {
      db.exec(`CREATE TABLE users_new (
        id                INTEGER PRIMARY KEY AUTOINCREMENT,
        username          TEXT    NOT NULL UNIQUE,
        password_hash     TEXT    NOT NULL,
        full_name         TEXT    NOT NULL,
        role              TEXT    NOT NULL DEFAULT 'waiter'
                          CHECK(role IN ('admin','manager','waiter','cashier','bartender','cleaner')),
        is_active         INTEGER NOT NULL DEFAULT 1,
        last_login        TEXT,
        created_at        TEXT    NOT NULL DEFAULT (datetime('now')),
        updated_at        TEXT    NOT NULL DEFAULT (datetime('now')),
        first_name        TEXT,
        last_name         TEXT,
        phone             TEXT,
        id_number         TEXT,
        birth_date        TEXT,
        hire_date         TEXT,
        address           TEXT,
        emergency_contact TEXT,
        contract_type     TEXT DEFAULT 'full_time',
        salary            REAL,
        notes             TEXT,
        photo_path        TEXT,
        id_document_path  TEXT
      )`)
      db.exec(`INSERT INTO users_new SELECT
        id, username, password_hash, full_name, role, is_active,
        last_login, created_at, updated_at,
        first_name, last_name, phone, id_number, birth_date, hire_date,
        address, emergency_contact, contract_type, salary, notes,
        photo_path, id_document_path FROM users`)
      db.exec(`DROP TABLE users`)
      db.exec(`ALTER TABLE users_new RENAME TO users`)
    })()
    db.pragma('foreign_keys = ON')
  }

  // ── Create expenses table if not present ─────────────────────────────────
  db.exec(`CREATE TABLE IF NOT EXISTS expenses (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    date        TEXT    NOT NULL DEFAULT (date('now')),
    category    TEXT    NOT NULL DEFAULT 'other'
                CHECK(category IN ('rent','utilities','electricity','water','supplies','salary','maintenance','other')),
    amount      REAL    NOT NULL DEFAULT 0,
    description TEXT    DEFAULT '',
    reference   TEXT    DEFAULT '',
    staff_id    INTEGER REFERENCES users(id) ON DELETE SET NULL,
    user_id     INTEGER REFERENCES users(id) ON DELETE SET NULL,
    shift_id    INTEGER REFERENCES shifts(id) ON DELETE SET NULL,
    created_at  TEXT    NOT NULL DEFAULT (datetime('now'))
  )`)
  db.exec(`CREATE INDEX IF NOT EXISTS idx_expenses_date ON expenses(date)`)

  // ── Rebuild expenses table if electricity/water categories are missing ────
  const expDef = db.prepare("SELECT sql FROM sqlite_master WHERE type='table' AND name='expenses'").get()
  if (expDef && !expDef.sql.includes('electricity')) {
    db.pragma('foreign_keys = OFF')
    db.transaction(() => {
      db.exec(`CREATE TABLE expenses_new (
        id          INTEGER PRIMARY KEY AUTOINCREMENT,
        date        TEXT    NOT NULL DEFAULT (date('now')),
        category    TEXT    NOT NULL DEFAULT 'other'
                    CHECK(category IN ('rent','utilities','electricity','water','supplies','salary','maintenance','other')),
        amount      REAL    NOT NULL DEFAULT 0,
        description TEXT    DEFAULT '',
        reference   TEXT    DEFAULT '',
        staff_id    INTEGER REFERENCES users(id) ON DELETE SET NULL,
        user_id     INTEGER REFERENCES users(id) ON DELETE SET NULL,
        shift_id    INTEGER REFERENCES shifts(id) ON DELETE SET NULL,
        created_at  TEXT    NOT NULL DEFAULT (datetime('now'))
      )`)
      db.exec(`INSERT INTO expenses_new SELECT * FROM expenses`)
      db.exec(`DROP TABLE expenses`)
      db.exec(`ALTER TABLE expenses_new RENAME TO expenses`)
    })()
    db.pragma('foreign_keys = ON')
    db.exec(`CREATE INDEX IF NOT EXISTS idx_expenses_date ON expenses(date)`)
  }

  // ── Create staff_payments table if not present ────────────────────────────
  db.exec(`CREATE TABLE IF NOT EXISTS staff_payments (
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
  )`)
  db.exec(`CREATE INDEX IF NOT EXISTS idx_staff_payments_staff ON staff_payments(staff_id)`)
  db.exec(`CREATE INDEX IF NOT EXISTS idx_staff_payments_date  ON staff_payments(payment_date)`)

  // ── Extended staff profile fields on users table ──────────────────────────
  addCol('users', 'first_name',        'TEXT')
  addCol('users', 'last_name',         'TEXT')
  addCol('users', 'phone',             'TEXT')
  addCol('users', 'id_number',         'TEXT')
  addCol('users', 'birth_date',        'TEXT')
  addCol('users', 'hire_date',         'TEXT')
  addCol('users', 'address',           'TEXT')
  addCol('users', 'emergency_contact', 'TEXT')
  addCol('users', 'contract_type',     "TEXT DEFAULT 'full_time'")
  addCol('users', 'salary',            'REAL')
  addCol('users', 'notes',             'TEXT')
  // Staff file uploads
  addCol('users', 'photo_path',        'TEXT')
  addCol('users', 'id_document_path',  'TEXT')

  // ── Products: box/case size for bulk stock entry ──────────────────────────
  addCol('products', 'box_size',   'INTEGER')

  // ── Products: ml-based tracking for drinks (whiskey, wine, etc.) ──────────
  addCol('products', 'serve_ml',  'REAL')   // ml deducted per sale (e.g. 40ml per glass)
  addCol('products', 'bottle_ml', 'REAL')   // ml per bottle for restocking calculator (e.g. 700ml)

  // ── Invoices: track whether receipt was printed successfully ──────────────
  addCol('invoices', 'is_printed', 'INTEGER NOT NULL DEFAULT 0')

  // ── Tables: floor-plan position and size ──────────────────────────────────
  addCol('tables', 'pos_x', 'INTEGER NOT NULL DEFAULT 0')
  addCol('tables', 'pos_y', 'INTEGER NOT NULL DEFAULT 0')
  addCol('tables', 'pos_w', 'INTEGER NOT NULL DEFAULT 0')
  addCol('tables', 'pos_h', 'INTEGER NOT NULL DEFAULT 0')
}

/**
 * Helper: build a paginated SELECT
 */
function paginate(db, sql, params = [], { page = 1, limit = 50 } = {}) {
  const offset = (page - 1) * limit
  const rows = db.prepare(`${sql} LIMIT ? OFFSET ?`).all(...params, limit, offset)
  const { total } = db.prepare(`SELECT COUNT(*) as total FROM (${sql})`).get(...params)
  return { rows, total, page, limit, pages: Math.ceil(total / limit) }
}

module.exports = { runMigrations, runDataMigrations, paginate }
