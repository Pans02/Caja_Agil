const sqlite3 = require('sqlite3').verbose();
const path = require('path');

const dbPath = path.join(__dirname, '../../database/sqlite.db');

const db = new sqlite3.Database(dbPath, (err) => {
    if (err) {
        console.error('Error conectando DB:', err.message);
    } else {
        console.log('✅ Conectado a SQLite');
    }
});

// Inicializar tablas
const initDb = require('./init_db');
initDb(db);

module.exports = db;