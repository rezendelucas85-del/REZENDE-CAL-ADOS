const fs = require('fs');
const path = require('path');

const DATA_DIR = path.join(__dirname, 'data');
const PRODUCTS_FILE = path.join(DATA_DIR, 'products.json');
const ORDERS_FILE = path.join(DATA_DIR, 'orders.json');
const ADMIN_FILE = path.join(DATA_DIR, 'admin.json');

function ensureDataDir() {
  if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
}

function readJSON(file) {
  if (!fs.existsSync(file)) return [];
  const content = fs.readFileSync(file, 'utf-8');
  return content ? JSON.parse(content) : [];
}

function writeJSON(file, data) {
  fs.writeFileSync(file, JSON.stringify(data, null, 2), 'utf-8');
}

function init() {
  ensureDataDir();

  if (!fs.existsSync(PRODUCTS_FILE)) writeJSON(PRODUCTS_FILE, []);
  if (!fs.existsSync(ORDERS_FILE)) writeJSON(ORDERS_FILE, []);

  if (!fs.existsSync(ADMIN_FILE)) {
    const bcrypt = require('bcryptjs');
    const hash = bcrypt.hashSync('admin123', 10);
    writeJSON(ADMIN_FILE, { username: 'admin', password: hash });
  }
}

// Products
function getProducts(filters = {}) {
  let products = readJSON(PRODUCTS_FILE);
  if (filters.category) products = products.filter(p => p.category === filters.category);
  if (filters.active !== undefined) products = products.filter(p => p.active === filters.active);
  return products;
}

function getProductById(id) {
  return readJSON(PRODUCTS_FILE).find(p => p.id === id) || null;
}

function createProduct(data) {
  const products = readJSON(PRODUCTS_FILE);
  const product = { id: Date.now().toString(), ...data, active: true, createdAt: new Date().toISOString() };
  products.push(product);
  writeJSON(PRODUCTS_FILE, products);
  return product;
}

function updateProduct(id, data) {
  const products = readJSON(PRODUCTS_FILE);
  const idx = products.findIndex(p => p.id === id);
  if (idx === -1) return null;
  products[idx] = { ...products[idx], ...data, id };
  writeJSON(PRODUCTS_FILE, products);
  return products[idx];
}

function deleteProduct(id) {
  const products = readJSON(PRODUCTS_FILE);
  const idx = products.findIndex(p => p.id === id);
  if (idx === -1) return false;
  products.splice(idx, 1);
  writeJSON(PRODUCTS_FILE, products);
  return true;
}

// Orders
function getOrders() {
  return readJSON(ORDERS_FILE);
}

function createOrder(data) {
  const orders = readJSON(ORDERS_FILE);
  const order = { id: Date.now().toString(), ...data, status: 'novo', createdAt: new Date().toISOString() };
  orders.unshift(order);
  writeJSON(ORDERS_FILE, orders);
  return order;
}

function updateOrderStatus(id, status) {
  const orders = readJSON(ORDERS_FILE);
  const idx = orders.findIndex(o => o.id === id);
  if (idx === -1) return null;
  orders[idx].status = status;
  writeJSON(ORDERS_FILE, orders);
  return orders[idx];
}

// Admin
function getAdmin() {
  return fs.existsSync(ADMIN_FILE) ? JSON.parse(fs.readFileSync(ADMIN_FILE, 'utf-8')) : null;
}

module.exports = { init, getProducts, getProductById, createProduct, updateProduct, deleteProduct, getOrders, createOrder, updateOrderStatus, getAdmin };
