const fs = require('fs');
const path = require('path');
const sqlite3 = require('sqlite3').verbose();
const DATA_DIR = path.join(__dirname, 'data');
const SQLITE_FILE = path.join(DATA_DIR, 'db.sqlite');
if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR);
const products = JSON.parse(fs.readFileSync(path.join(DATA_DIR,'products.json')));

const db = new sqlite3.Database(SQLITE_FILE);
db.serialize(()=>{
  db.run('CREATE TABLE IF NOT EXISTS products (id INTEGER PRIMARY KEY, category TEXT, name TEXT, description TEXT, price REAL, stock INTEGER, image TEXT)');
  db.run('DELETE FROM products');
  const stmt = db.prepare('INSERT INTO products (id,category,name,description,price,stock,image) VALUES (?,?,?,?,?,?,?)');
  products.forEach(p => {
    stmt.run(p.id, p.category, p.name, p.description, p.price, p.stock, p.image);
  });
  stmt.finalize(()=>{
    console.log('SQLite DB initialized at', SQLITE_FILE);
    db.close();
  });
});
