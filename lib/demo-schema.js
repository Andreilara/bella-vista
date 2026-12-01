export const DEMO_SCHEMA = `
CREATE TABLE IF NOT EXISTS customers (
 id INTEGER PRIMARY KEY AUTOINCREMENT, email TEXT NOT NULL UNIQUE COLLATE NOCASE,
 password TEXT NOT NULL, name TEXT NOT NULL DEFAULT '', phone TEXT NOT NULL DEFAULT ''
);
CREATE TABLE IF NOT EXISTS customer_sessions (
 token TEXT PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES customers(id), expires_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS customer_verifications (
 token TEXT PRIMARY KEY, email TEXT NOT NULL, booking_id TEXT, expires_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS customer_password_resets (
 token TEXT PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES customers(id) ON DELETE CASCADE,
 expires_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS hosted_checkouts (
 booking_id TEXT PRIMARY KEY, session_id TEXT UNIQUE, amount INTEGER NOT NULL,
 expires_at INTEGER NOT NULL, state TEXT NOT NULL DEFAULT 'creating',
 payment_id TEXT UNIQUE, checkout_url TEXT, email_state TEXT NOT NULL DEFAULT 'pending'
);
CREATE INDEX IF NOT EXISTS ix_hosted_expiry ON hosted_checkouts(state, expires_at);
CREATE TABLE IF NOT EXISTS loyalty_history (
 id INTEGER PRIMARY KEY AUTOINCREMENT, user_id INTEGER NOT NULL REFERENCES customers(id),
 booking_id TEXT NOT NULL, points INTEGER NOT NULL, kind TEXT NOT NULL, at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS ix_loyalty_user ON loyalty_history(user_id, id);
`;

export function migrateDemo(db) {
 const reviewColumns=db.prepare('PRAGMA table_info(reviews)').all().map(column=>column.name);
 if(!reviewColumns.includes('is_anonymous'))db.exec('ALTER TABLE reviews ADD COLUMN is_anonymous INTEGER NOT NULL DEFAULT 0 CHECK (is_anonymous IN (0,1))');
 const columns = db.prepare('PRAGMA table_info(bookings)').all().map(column => column.name);
 for(const [name,type] of Object.entries({cancellation_reason:'TEXT',cancellation_details:'TEXT',cancelled_by:'TEXT',cancelled_by_role:'TEXT'})){
  if(!columns.includes(name))db.exec(`ALTER TABLE bookings ADD COLUMN ${name} ${type}`);
 }
 if(!columns.includes('first_name'))db.exec("ALTER TABLE bookings ADD COLUMN first_name TEXT NOT NULL DEFAULT ''");
 if(!columns.includes('last_name'))db.exec("ALTER TABLE bookings ADD COLUMN last_name TEXT NOT NULL DEFAULT ''");
 db.exec("UPDATE bookings SET first_name=CASE WHEN instr(trim(name),' ')=0 THEN trim(name) ELSE substr(trim(name),1,instr(trim(name),' ')-1) END, last_name=CASE WHEN instr(trim(name),' ')=0 THEN '' ELSE trim(substr(trim(name),instr(trim(name),' ')+1)) END WHERE first_name='' AND last_name=''");
 if (!columns.includes('user_id')) db.exec('ALTER TABLE bookings ADD COLUMN user_id INTEGER');
 if (!columns.includes('reward_discount')) db.exec('ALTER TABLE bookings ADD COLUMN reward_discount INTEGER NOT NULL DEFAULT 0');
 if (!columns.includes('reward_points')) db.exec('ALTER TABLE bookings ADD COLUMN reward_points INTEGER NOT NULL DEFAULT 0');
 if (!columns.includes('signup_key')) db.exec('ALTER TABLE bookings ADD COLUMN signup_key TEXT');
 db.exec(DEMO_SCHEMA);
 const checkoutColumns=db.prepare('PRAGMA table_info(hosted_checkouts)').all().map(column=>column.name);
 if(!checkoutColumns.includes('email_started_at'))db.exec('ALTER TABLE hosted_checkouts ADD COLUMN email_started_at INTEGER');
 const customerColumns=db.prepare('PRAGMA table_info(customers)').all().map(column=>column.name);
 for(const [name,type] of Object.entries({first_name:'TEXT',last_name:'TEXT',address:'TEXT',age:'INTEGER',gender:'TEXT',birthdate:'TEXT',sex:"TEXT CHECK (sex IN ('male','female'))",active:'INTEGER NOT NULL DEFAULT 1'})){
  if(!customerColumns.includes(name))db.exec(`ALTER TABLE customers ADD COLUMN ${name} ${type}`);
 }
 db.exec('CREATE INDEX IF NOT EXISTS ix_bookings_user ON bookings(user_id); CREATE INDEX IF NOT EXISTS ix_bookings_email ON bookings(lower(email));');
}
