require('dotenv').config();
const express = require('express');
const session = require('express-session');
const bcrypt = require('bcryptjs');
const path = require('path');
const cloudinary = require('cloudinary').v2;
const { CloudinaryStorage } = require('multer-storage-cloudinary');
const multer = require('multer');
const db = require('./database');

const app = express();
const PORT = process.env.PORT || 3000;

// ── Cloudinary config ─────────────────────────────────────────
cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
  api_key:    process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET,
});

const storage = new CloudinaryStorage({
  cloudinary,
  params: {
    folder: 'rezende-calcados',
    allowed_formats: ['jpg', 'jpeg', 'png', 'webp'],
    transformation: [{ width: 800, height: 800, crop: 'limit', quality: 'auto' }],
  },
});

const upload = multer({
  storage,
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    cb(null, /jpeg|jpg|png|webp/.test(file.mimetype));
  },
});

// ── Middlewares ───────────────────────────────────────────────
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(express.static(path.join(__dirname, 'public')));
app.use(session({
  secret: process.env.SESSION_SECRET || 'rezende-secret-2024',
  resave: false,
  saveUninitialized: false,
  cookie: { maxAge: 8 * 60 * 60 * 1000 },
}));

function requireAuth(req, res, next) {
  if (req.session && req.session.admin) return next();
  res.status(401).json({ error: 'Não autorizado' });
}

// ── PUBLIC ROUTES ─────────────────────────────────────────────

app.get('/api/produtos', async (req, res) => {
  try {
    const { categoria } = req.query;
    const filters = { active: true };
    if (categoria) filters.category = categoria;
    const products = await db.getProducts(filters);
    res.json(products.map(formatProduct));
  } catch (e) { res.status(500).json({ error: 'Erro ao buscar produtos' }); }
});

app.get('/api/produtos/:id', async (req, res) => {
  try {
    const p = await db.getProductById(req.params.id);
    if (!p || !p.active) return res.status(404).json({ error: 'Produto não encontrado' });
    res.json(formatProduct(p));
  } catch (e) { res.status(500).json({ error: 'Erro' }); }
});

app.post('/api/pedidos', async (req, res) => {
  try {
    const { nome, telefone, email, endereco, items, total, observacao } = req.body;
    if (!nome || !telefone || !items || !total)
      return res.status(400).json({ error: 'Dados incompletos' });
    const order = await db.createOrder({ nome, telefone, email, endereco, items, total, observacao });
    res.status(201).json(formatOrder(order));
  } catch (e) { res.status(500).json({ error: 'Erro ao criar pedido' }); }
});

// ── AUTH ──────────────────────────────────────────────────────

app.post('/api/admin/login', async (req, res) => {
  try {
    const { username, password } = req.body;
    const admin = await db.getAdmin();
    if (!admin || username !== admin.username)
      return res.status(401).json({ error: 'Credenciais inválidas' });
    if (!bcrypt.compareSync(password, admin.password))
      return res.status(401).json({ error: 'Credenciais inválidas' });
    req.session.admin = true;
    res.json({ success: true });
  } catch (e) { res.status(500).json({ error: 'Erro no login' }); }
});

app.post('/api/admin/logout', (req, res) => {
  req.session.destroy();
  res.json({ success: true });
});

app.get('/api/admin/check', requireAuth, (req, res) => {
  res.json({ authenticated: true });
});

// ── ADMIN ROUTES ──────────────────────────────────────────────

app.get('/api/admin/produtos', requireAuth, async (req, res) => {
  try {
    const products = await db.getProducts();
    res.json(products.map(formatProduct));
  } catch (e) { res.status(500).json({ error: 'Erro' }); }
});

app.post('/api/admin/produtos', requireAuth, upload.single('imagem'), async (req, res) => {
  try {
    const { nome, descricao, preco, categoria, tamanhos, estoque } = req.body;
    if (!nome || !preco || !categoria)
      return res.status(400).json({ error: 'Preencha todos os campos obrigatórios' });
    const imagem   = req.file ? req.file.path : '';
    const imagemId = req.file ? req.file.filename : '';
    const tamanhosList = tamanhos ? tamanhos.split(',').map(t => t.trim()).filter(Boolean) : [];
    const p = await db.createProduct({
      nome, descricao, preco: parseFloat(preco), categoria,
      tamanhos: tamanhosList, estoque: parseInt(estoque) || 0,
      imagem, imagemId,
    });
    res.status(201).json(formatProduct(p));
  } catch (e) { console.error(e); res.status(500).json({ error: 'Erro ao criar produto' }); }
});

app.put('/api/admin/produtos/:id', requireAuth, upload.single('imagem'), async (req, res) => {
  try {
    const existing = await db.getProductById(req.params.id);
    if (!existing) return res.status(404).json({ error: 'Produto não encontrado' });
    const { nome, descricao, preco, categoria, tamanhos, estoque, active } = req.body;
    const tamanhosList = tamanhos
      ? tamanhos.split(',').map(t => t.trim()).filter(Boolean)
      : existing.tamanhos;

    let imagem   = existing.imagem;
    let imagemId = existing.imagemId;
    if (req.file) {
      if (imagemId) {
        try { await cloudinary.uploader.destroy(imagemId); } catch {}
      }
      imagem   = req.file.path;
      imagemId = req.file.filename;
    }

    const updated = await db.updateProduct(req.params.id, {
      nome:      nome      || existing.nome,
      descricao: descricao !== undefined ? descricao : existing.descricao,
      preco:     preco     ? parseFloat(preco) : existing.preco,
      categoria: categoria || existing.categoria,
      tamanhos:  tamanhosList,
      estoque:   estoque !== undefined ? parseInt(estoque) : existing.estoque,
      active:    active   !== undefined ? active === 'true' : existing.active,
      imagem, imagemId,
    });
    res.json(formatProduct(updated));
  } catch (e) { console.error(e); res.status(500).json({ error: 'Erro ao atualizar' }); }
});

app.delete('/api/admin/produtos/:id', requireAuth, async (req, res) => {
  try {
    const p = await db.getProductById(req.params.id);
    if (!p) return res.status(404).json({ error: 'Produto não encontrado' });
    if (p.imagemId) {
      try { await cloudinary.uploader.destroy(p.imagemId); } catch {}
    }
    await db.deleteProduct(req.params.id);
    res.json({ success: true });
  } catch (e) { res.status(500).json({ error: 'Erro ao excluir' }); }
});

app.get('/api/admin/pedidos', requireAuth, async (req, res) => {
  try {
    const orders = await db.getOrders();
    res.json(orders.map(formatOrder));
  } catch (e) { res.status(500).json({ error: 'Erro' }); }
});

app.put('/api/admin/pedidos/:id/status', requireAuth, async (req, res) => {
  try {
    const { status } = req.body;
    const order = await db.updateOrderStatus(req.params.id, status);
    if (!order) return res.status(404).json({ error: 'Pedido não encontrado' });
    res.json(formatOrder(order));
  } catch (e) { res.status(500).json({ error: 'Erro' }); }
});

// ── Helpers ───────────────────────────────────────────────────
function formatProduct(p) {
  return { ...p, id: p._id ? p._id.toString() : p.id };
}
function formatOrder(o) {
  return { ...o, id: o._id ? o._id.toString() : o.id };
}

// ── Serve HTML ────────────────────────────────────────────────
app.get('/admin', (req, res) => res.sendFile(path.join(__dirname, 'public', 'admin.html')));
app.get('*', (req, res) => res.sendFile(path.join(__dirname, 'public', 'index.html')));

// ── Start ─────────────────────────────────────────────────────
db.init().then(() => {
  app.listen(PORT, () => {
    console.log(`\n🛍️  Rezende Calçados rodando em http://localhost:${PORT}`);
    console.log(`🔧  Painel Admin em http://localhost:${PORT}/admin\n`);
  });
}).catch(err => {
  console.error('Erro ao conectar ao banco:', err.message);
  process.exit(1);
});
