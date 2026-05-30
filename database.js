const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

async function connect() {
  if (mongoose.connection.readyState >= 1) return;
  await mongoose.connect(process.env.MONGODB_URI);
  console.log('✅ MongoDB conectado');
}

// ── Schemas ────────────────────────────────────────────────────

const productSchema = new mongoose.Schema({
  nome:      { type: String, required: true },
  descricao: { type: String, default: '' },
  preco:     { type: Number, required: true },
  categoria: { type: String, required: true },
  tamanhos:  [String],
  estoque:   { type: Number, default: 0 },
  imagem:    { type: String, default: '' },
  imagemId:  { type: String, default: '' },
  active:    { type: Boolean, default: true },
}, { timestamps: true });

const orderSchema = new mongoose.Schema({
  nome:       { type: String, required: true },
  telefone:   { type: String, required: true },
  email:      { type: String, default: '' },
  endereco:   { type: String, required: true },
  items:      [{ nome: String, tamanho: String, qty: Number, preco: Number }],
  total:      { type: Number, required: true },
  observacao: { type: String, default: '' },
  status:     { type: String, default: 'novo' },
}, { timestamps: true });

const adminSchema = new mongoose.Schema({
  username: { type: String, required: true, unique: true },
  password: { type: String, required: true },
});

const Product = mongoose.models.Product || mongoose.model('Product', productSchema);
const Order   = mongoose.models.Order   || mongoose.model('Order', orderSchema);
const Admin   = mongoose.models.Admin   || mongoose.model('Admin', adminSchema);

// ── Init (cria admin padrão se não existir) ────────────────────
async function init() {
  await connect();
  const exists = await Admin.findOne({ username: 'admin' });
  if (!exists) {
    const hash = await bcrypt.hash('admin123', 10);
    await Admin.create({ username: 'admin', password: hash });
    console.log('✅ Admin criado (usuário: admin | senha: admin123)');
  }
}

// ── Products ───────────────────────────────────────────────────
async function getProducts(filters = {}) {
  await connect();
  const query = {};
  if (filters.active !== undefined) query.active = filters.active;
  if (filters.category) query.categoria = filters.category;
  return Product.find(query).sort({ createdAt: -1 }).lean();
}

async function getProductById(id) {
  await connect();
  if (!mongoose.isValidObjectId(id)) return null;
  return Product.findById(id).lean();
}

async function createProduct(data) {
  await connect();
  const p = await Product.create(data);
  return p.toObject();
}

async function updateProduct(id, data) {
  await connect();
  if (!mongoose.isValidObjectId(id)) return null;
  return Product.findByIdAndUpdate(id, data, { new: true }).lean();
}

async function deleteProduct(id) {
  await connect();
  if (!mongoose.isValidObjectId(id)) return false;
  const result = await Product.findByIdAndDelete(id);
  return !!result;
}

// ── Orders ─────────────────────────────────────────────────────
async function getOrders() {
  await connect();
  return Order.find().sort({ createdAt: -1 }).lean();
}

async function createOrder(data) {
  await connect();
  const o = await Order.create(data);
  return o.toObject();
}

async function updateOrderStatus(id, status) {
  await connect();
  if (!mongoose.isValidObjectId(id)) return null;
  return Order.findByIdAndUpdate(id, { status }, { new: true }).lean();
}

// ── Admin ──────────────────────────────────────────────────────
async function getAdmin() {
  await connect();
  return Admin.findOne({ username: 'admin' }).lean();
}

module.exports = {
  init, connect,
  getProducts, getProductById, createProduct, updateProduct, deleteProduct,
  getOrders, createOrder, updateOrderStatus,
  getAdmin,
};
