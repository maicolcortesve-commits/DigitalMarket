const express = require('express');
const bodyParser = require('body-parser');
const cors = require('cors');
const fs = require('fs');
const path = require('path');
const bcrypt = require('bcryptjs');
const sqlite3 = require('sqlite3').verbose();

const app = express();
const PORT = process.env.PORT || 3000;

app.use(cors());
app.use(bodyParser.json());
app.use(express.static(path.join(__dirname, 'public')));

const DATA_DIR = path.join(__dirname, 'data');
const SQLITE_FILE = path.join(DATA_DIR, 'db.sqlite');
let db = null;

function readJSON(name) {
  try { return JSON.parse(fs.readFileSync(path.join(DATA_DIR, name))); } catch (e) { return null; }
}
function writeJSON(name, data) {
  fs.writeFileSync(path.join(DATA_DIR, name), JSON.stringify(data, null, 2));
}

// Initialize SQLite if present
function useSQLite() {
  if (!fs.existsSync(SQLITE_FILE)) return false;
  db = new sqlite3.Database(SQLITE_FILE);
  return true;
}

// Helper: get products either from sqlite or JSON
function getProducts(callback) {
  if (db) {
    db.all('SELECT * FROM products', [], (err, rows) => {
      if (err) return callback([]);
      // convert numeric fields
      rows.forEach(r => { r.price = Number(r.price); r.stock = Number(r.stock); r.id = Number(r.id); });
      callback(rows);
    });
  } else {
    callback(readJSON('products.json') || []);
  }
}

// Helper: update product stock
function updateProductStock(items, callback) {
  if (db) {
    const stmt = db.prepare('UPDATE products SET stock = ? WHERE id = ?');
    db.serialize(() => {
      items.forEach(it => {
        db.get('SELECT stock FROM products WHERE id = ?', [it.id], (err,row)=>{
          if (row) {
            const newStock = Math.max(0, row.stock - it.qty);
            stmt.run(newStock, it.id);
          }
        });
      });
      stmt.finalize(callback);
    });
  } else {
    const products = readJSON('products.json') || [];
    for (let it of items) {
      const p = products.find(x => x.id === it.id);
      if (p) p.stock = Math.max(0, p.stock - it.qty);
    }
    writeJSON('products.json', products);
    callback();
  }
}

// If sqlite present, use it
useSQLite();

// Auth endpoints (JSON-backed even if sqlite used for simplicity)
app.post('/api/register', (req, res) => {
  const {name, email, password} = req.body;
  if (!email || !password) return res.status(400).json({error: 'Email y password requeridos'});
  const users = readJSON('users.json') || [];
  if (users.find(u => u.email === email)) return res.status(400).json({error: 'Usuario ya existe'});
  const salt = bcrypt.genSaltSync(10);
  const hash = bcrypt.hashSync(password, salt);
  const newUser = { id: (users.length?users[users.length-1].id+1:1), name: name||'Cliente', email, password: hash, createdAt: new Date().toISOString() };
  users.push(newUser);
  writeJSON('users.json', users);
  const safe = {id: newUser.id, name: newUser.name, email: newUser.email};
  res.json({ok:true, user: safe});
});

app.post('/api/login', (req, res) => {
  const {email, password} = req.body;
  if (!email || !password) return res.status(400).json({error: 'Email y password requeridos'});
  const users = readJSON('users.json') || [];
  const u = users.find(x => x.email === email);
  if (!u) return res.status(400).json({error: 'Usuario no encontrado'});
  const match = bcrypt.compareSync(password, u.password);
  if (!match) return res.status(400).json({error: 'Credenciales inválidas'});
  const safe = {id: u.id, name: u.name, email: u.email};
  res.json({ok:true, user: safe});
});

// Products
app.get('/api/products', (req, res) => {
  const q = req.query.q && req.query.q.toLowerCase();
  const cat = req.query.cat && req.query.cat.toLowerCase();
  getProducts((products)=>{
    let result = products;
    if (q) result = result.filter(p => p.name.toLowerCase().includes(q) || p.description.toLowerCase().includes(q));
    if (cat) result = result.filter(p => p.category.toLowerCase() === cat);
    res.json(result);
  });
});

app.get('/api/product/:id', (req, res) => {
  getProducts((products)=>{
    const p = products.find(x => x.id === Number(req.params.id));
    if (!p) return res.status(404).json({error: 'Producto no encontrado'});
    res.json(p);
  });
});

// Checkout
app.post('/api/cart/checkout', (req, res) => {
  const {cart, user, delivery, payment} = req.body;
  if (!cart || !Array.isArray(cart) || cart.length === 0) {
    return res.status(400).json({error: 'El carrito está vacío'});
  }
  getProducts((products)=>{
    for (let item of cart){
      const p = products.find(x=>x.id===item.id);
      if (!p) return res.status(400).json({error: 'Producto no encontrado: ' + item.id});
      if (p.stock < item.qty) return res.status(400).json({error: `Stock insuficiente para ${p.name}`});
    }
    // update stocks
    updateProductStock(cart, ()=>{
      // save order (JSON)
      const orders = readJSON('orders.json') || [];
      const newOrder = {
        id: (orders.length ? orders[orders.length-1].id + 1 : 1),
        createdAt: new Date().toISOString(),
        cart, user: user||{}, delivery: delivery||{}, payment: payment||{}, status: 'confirmed'
      };
      orders.push(newOrder);
      writeJSON('orders.json', orders);
      res.json({ok: true, orderId: newOrder.id});
    });
  });
});

app.get('/api/orders', (req, res) => {
  const orders = readJSON('orders.json') || [];
  res.json(orders);
});

app.listen(PORT, () => {
  console.log('DigitalMarket v3 prototype running on port', PORT);
  console.log('Open http://localhost:' + PORT + ' in your browser');
});
