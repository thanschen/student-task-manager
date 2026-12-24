const path = require("path");
const Database = require("better-sqlite3");

// Build the path to student_tasks.db in the project root folder
const dbPath = path.join(__dirname, "student_tasks.db");

// Open (or create) the SQLite database connection
const db = new Database(dbPath);
console.log("Connected to the SQLite database (student_tasks.db).");

// Enable foreign key enforcement in SQLite
db.pragma("foreign_keys = ON");

// Create the Users and Tasks tables if they do not already exist
db.exec(`
  CREATE TABLE IF NOT EXISTS Users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    email TEXT NOT NULL UNIQUE,
    password_hash TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS Tasks (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    title TEXT NOT NULL,
    description TEXT,
    status TEXT NOT NULL DEFAULT 'Pending',
    priority TEXT NOT NULL DEFAULT 'Medium',
    due_date TEXT DEFAULT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES Users(id)
  );
`);

// Safe migration (Feature 1): add priority column to existing Tasks table if missing
const taskColumns = db.prepare("PRAGMA table_info(Tasks)").all();
const hasPriorityColumn = taskColumns.some(
  (column) => column.name === "priority"
);

if (!hasPriorityColumn) {
  db.exec(
    "ALTER TABLE Tasks ADD COLUMN priority TEXT NOT NULL DEFAULT 'Medium';"
  );
  console.log("Added priority column to existing Tasks table.");
}

// Safe migration (Feature 2): add due_date column to existing Tasks table if missing
const hasDueDateColumn = taskColumns.some(
  (column) => column.name === "due_date"
);

if (!hasDueDateColumn) {
  db.exec("ALTER TABLE Tasks ADD COLUMN due_date TEXT DEFAULT NULL;");
  console.log("Added due_date column to existing Tasks table.");
}

console.log("Users and Tasks tables are ready.");

// Export the database connection for use in other files (such as server.js)
module.exports = db;
