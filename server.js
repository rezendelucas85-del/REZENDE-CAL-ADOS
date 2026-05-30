const express = require('express');
const session = require('express-session');
const multer = require('multer');
const bcrypt = require('bcryptjs');
const path = require('path');
const fs = require('fs');
const db = require('./database');

const app = express();
const PORT = 3000;

// Init database
db.init();

// Uploads directory
const UPLOADS_DIR = path.join(__dirname, 'public', 'uploads');
if (!fs.existsSync(UPLOADS_DIR)) fs.mkdirSync(UPLOADS_DIR, { recursive: true });

// Multer config
const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, UPLOADS_DIR),
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname);
    cb(null, `produto-${Date.now()}${ext}`);
  }
});
const upload = multer({
  storage,
  fileFilter: (req, file, cb) => {
    const allowed = /jpeg|jpg|png|webp/;
    cb(null, allowed.test(path.extname(file.originalname).toLowerCase()));
  },
  limits: { fileSize: 5 * 1024 * 1024 }
});

app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(express.static(path.join(__dirname, 'public')));
app.use(session({
  secret: 'rezende-calcados-secret-2024',
  resave: false,
  saveUninitialized: false,
  cookie: { maxAge: 8 * 60 * 60 * 1000 }
}));

// Auth middleware
function requireAuth(req, res, next) {
  if (req.session && req.session.admin) return next();
  res.status(401).json({ error: 'Não autorizado' });
}

// ─── PUBLIC ROUTES ───────────────────────────────────────────────

app.get('/api/produtos', (req, res) => {
  const { categoria } = req.query;
  const filters = { active: true };
  if (categoria) filters.category = categoria;
  res.json(db.getProducts(filters));
});

app.get('/api/produtos/:id', (req, res) => {
  const product = db.getProductById(req.params.id);
  if (!product || !product.active) return res.status(404).json({ error: 'Produto não encontrado' });
  res.json(product);
});

app.post('/api/pedidos', (req, res) => {
  const { nome, telefone, email, endereco, items, total, observacao } = req.body;
  if (!nome || !telefone || !items || !total) {
    return res.status(400).json({ error: 'Dados incompletos' });
  }
  const order = db.createOrder({ nome, telefone, email, endereco, items, total, observacao });
  res.status(201).json(order);
});

// ─── AUTH ROUTES ─────────────────────────────────────────────────

app.post('/api/admin/login', (req, res) => {
  const { username, password } = req.body;
  const admin = db.getAdmin();
  if (!admin || username !== admin.username) {
    return res.status(401).json({ error: 'Credenciais inválidas' });
  }
  if (!bcrypt.compareSync(password, admin.password)) {
    return res.status(401).json({ error: 'Credenciais inválidas' });
  }
  req.session.admin = true;
  res.json({ success: true });
});

app.post('/api/admin/logout', (req, res) => {
  req.session.destroy();
  res.json({ success: true });
});

app.get('/api/admin/check', requireAuth, (req, res) => {
  res.json({ authenticated: true });
});

// ─── ADMIN ROUTES ────────────────────────────────────────────────

app.get('/api/admin/produtos', requireAuth, (req, res) => {
  res.json(db.getProducts());
});

app.post('/api/admin/produtos', requireAuth, upload.single('imagem'), (req, res) => {
  const { nome, descricao, preco, categoria, tamanhos, estoque } = req.body;
  if (!nome || !preco || !categoria) {
    return res.status(400).json({ error: 'Preencha todos os campos obrigatórios' });
  }
  const imagem = req.file ? `/uploads/${req.file.filename}` : '/img/no-image.png';
  const product = db.createProduct({
    nome, descricao, preco: parseFloat(preco), categoria,
    tamanhos: tamanhos ? tamanhos.split(',').map(t => t.trim()) : [],
    estoque: parseInt(estoque) || 0,
    imagem
  });
  res.status(201).json(product);
});

app.put('/api/admin/produtos/:id', requireAuth, upload.single('imagem'), (req, res) => {
  const { nome, descricao, preco, categoria, tamanhos, estoque, active } = req.body;
  const existing = db.getProductById(req.params.id);
  if (!existing) return res.status(404).json({ error: 'Produto não encontrado' });

  const updateData = {
    nome: nome || existing.nome,
    descricao: descricao !== undefined ? descricao : existing.descricao,
    preco: preco ? parseFloat(preco) : existing.preco,
    categoria: categoria || existing.categoria,
    tamanhos: tamanhos ? tamanhos.split(',').map(t => t.trim()) : existing.tamanhos,
    estoque: estoque !== undefined ? parseInt(estoque) : existing.estoque,
    active: active !== undefined ? active === 'true' : existing.active,
    imagem: req.file ? `/uploads/${req.file.filename}` : existing.imagem
  };

  const product = db.updateProduct(req.params.id, updateData);
  res.json(product);
});

app.delete('/api/admin/produtos/:id', requireAuth, (req, res) => {
  const product = db.getProductById(req.params.id);
  if (!product) return res.status(404).json({ error: 'Produto não encontrado' });

  // Delete image file if it's not the placeholder
  if (product.imagem && product.imagem.startsWith('/uploads/')) {
    const imgPath = path.join(__dirname, 'public', product.imagem);
    if (fs.existsSync(imgPath)) fs.unlinkSync(imgPath);
  }

  db.deleteProduct(req.params.id);
  res.json({ success: true });
});

app.get('/api/admin/pedidos', requireAuth, (req, res) => {
  res.json(db.getOrders());
});

app.put('/api/admin/pedidos/:id/status', requireAuth, (req, res) => {
  const { status } = req.body;
  const order = db.updateOrderStatus(req.params.id, status);
  if (!order) return res.status(404).json({ error: 'Pedido não encontrado' });
  res.json(order);
});

// ─── SERVE HTML ──────────────────────────────────────────────────

app.get('/admin', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'admin.html'));
});

app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

app.listen(PORT, () => {
  console.log(`\n🛍️  Rezende Calçados rodando em http://localhost:${PORT}`);
  console.log(`🔧  Painel Admin em http://localhost:${PORT}/admin`);
  console.log(`\n   Login: admin | Senha: admin123\n`);
});
