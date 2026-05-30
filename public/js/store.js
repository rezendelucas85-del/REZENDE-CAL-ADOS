// ── State ──────────────────────────────────────────────────────
let cart = JSON.parse(localStorage.getItem('cart') || '[]');
let allProducts = [];
let currentCategory = '';
let searchTerm = '';
let selectedProductId = null;
let selectedSize = null;

// WhatsApp do lojista — altere para o número correto
const WHATSAPP_NUMBER = '5531985297014';

// ── DOM ────────────────────────────────────────────────────────
const productsGrid = document.getElementById('productsGrid');
const cartBtn = document.getElementById('cartBtn');
const cartSidebar = document.getElementById('cartSidebar');
const cartOverlay = document.getElementById('cartOverlay');
const cartClose = document.getElementById('cartClose');
const cartItemsEl = document.getElementById('cartItems');
const cartFooter = document.getElementById('cartFooter');
const cartCount = document.getElementById('cartCount');
const cartTotalEl = document.getElementById('cartTotal');
const searchInput = document.getElementById('searchInput');
const productModal = document.getElementById('productModal');
const checkoutModal = document.getElementById('checkoutModal');
const checkoutBtn = document.getElementById('checkoutBtn');
const checkoutForm = document.getElementById('checkoutForm');
const toast = document.getElementById('toast');

// ── Utils ──────────────────────────────────────────────────────
function formatPrice(value) {
  return new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(value);
}

function showToast(msg, type = '') {
  toast.textContent = msg;
  toast.className = `toast show ${type}`;
  setTimeout(() => { toast.className = 'toast'; }, 3000);
}

function saveCart() {
  localStorage.setItem('cart', JSON.stringify(cart));
  updateCartUI();
}

// ── Products ───────────────────────────────────────────────────
async function loadProducts(category = '') {
  try {
    const url = '/api/produtos' + (category ? `?categoria=${category}` : '');
    const res = await fetch(url);
    allProducts = await res.json();
    renderProducts(filterProducts());
  } catch {
    productsGrid.innerHTML = '<div class="empty-state"><i class="fas fa-exclamation-circle"></i><p>Erro ao carregar produtos.</p></div>';
  }
}

function filterProducts() {
  let list = [...allProducts];
  if (searchTerm) {
    const s = searchTerm.toLowerCase();
    list = list.filter(p => p.nome.toLowerCase().includes(s) || (p.descricao || '').toLowerCase().includes(s));
  }
  return list;
}

function calcPix(preco) { return preco * 0.95; }
function calcParcela(preco) {
  const parcelas = preco >= 200 ? 7 : preco >= 100 ? 5 : preco >= 60 ? 3 : 0;
  return parcelas ? { n: parcelas, val: preco / parcelas } : null;
}

function renderProducts(products) {
  if (!products.length) {
    productsGrid.innerHTML = '<div class="empty-state"><i class="fas fa-box-open"></i><p>Nenhum produto encontrado.</p></div>';
    return;
  }
  productsGrid.innerHTML = products.map(p => {
    const pix = calcPix(p.preco);
    const parcela = calcParcela(p.preco);
    const imgHtml = p.imagem && p.imagem !== '/img/no-image.png'
      ? `<img class="product-img" src="${p.imagem}" alt="${p.nome}" loading="lazy" />`
      : `<div class="product-img-placeholder"><i class="fas fa-shoe-prints"></i></div>`;
    return `
    <div class="product-card" onclick="openProductModal('${p.id}')">
      <div class="product-img-wrap">
        ${imgHtml}
        <button class="btn-fav" onclick="event.stopPropagation()" title="Favoritar">
          <i class="far fa-heart"></i>
        </button>
        <button class="card-add-btn" onclick="event.stopPropagation(); quickAddToCart('${p.id}')">
          <i class="fas fa-cart-plus"></i> Adicionar
        </button>
      </div>
      <div class="product-info">
        <div class="product-category">${capitalize(p.categoria)}</div>
        <div class="product-name">${p.nome}</div>
        <div class="product-price">${formatPrice(p.preco)}</div>
        <div class="product-pix">ou ${formatPrice(pix)} no <strong>Pix</strong></div>
        ${parcela ? `<div class="product-parcela">em até ${parcela.n}x de ${formatPrice(parcela.val)}</div>` : ''}
      </div>
    </div>`;
  }).join('');
}

function capitalize(s) {
  return s ? s.charAt(0).toUpperCase() + s.slice(1) : s;
}

// ── Product Modal ──────────────────────────────────────────────
async function openProductModal(id) {
  try {
    const res = await fetch(`/api/produtos/${id}`);
    const p = await res.json();
    selectedProductId = id;
    selectedSize = null;

    const imgHtml = p.imagem && p.imagem !== '/img/no-image.png'
      ? `<img class="modal-img" src="${p.imagem}" alt="${p.nome}" onerror="this.outerHTML='<div class=modal-img-placeholder><i class=fas fa-shoe-prints></i></div>'" />`
      : `<div class="modal-img-placeholder"><i class="fas fa-shoe-prints"></i></div>`;

    const sizesHtml = p.tamanhos && p.tamanhos.length
      ? `<div class="size-selector">
           <label>Tamanho</label>
           <div class="size-options">
             ${p.tamanhos.map(t => `<button class="size-option" onclick="selectSize('${t}', this)">${t}</button>`).join('')}
           </div>
         </div>` : '';

    document.getElementById('modalContent').innerHTML = `
      ${imgHtml}
      <div class="modal-details">
        <div class="product-category">${capitalize(p.categoria)}</div>
        <h3>${p.nome}</h3>
        <div class="product-price">${formatPrice(p.preco)}</div>
        ${p.descricao ? `<p>${p.descricao}</p>` : ''}
        ${sizesHtml}
        <button class="btn-add-cart" id="modalAddBtn" onclick="addToCartFromModal('${p.id}')">
          <i class="fas fa-cart-plus"></i> Adicionar ao Carrinho
        </button>
      </div>
    `;
    productModal.style.display = 'flex';
    document.body.style.overflow = 'hidden';
  } catch {
    showToast('Erro ao carregar produto', 'error');
  }
}

function selectSize(size, btn) {
  document.querySelectorAll('.size-option').forEach(b => b.classList.remove('selected'));
  btn.classList.add('selected');
  selectedSize = size;
}

function addToCartFromModal(id) {
  const product = allProducts.find(p => p.id === id);
  if (!product) return;
  const hasSizes = product.tamanhos && product.tamanhos.length > 0;
  if (hasSizes && !selectedSize) {
    showToast('Selecione um tamanho', 'error');
    return;
  }
  addToCart(product, selectedSize);
  closeProductModal();
}

function quickAddToCart(id) {
  const product = allProducts.find(p => p.id === id);
  if (!product) return;
  const hasSizes = product.tamanhos && product.tamanhos.length > 0;
  if (hasSizes) {
    openProductModal(id);
    return;
  }
  addToCart(product, null);
}

function closeProductModal() {
  productModal.style.display = 'none';
  document.body.style.overflow = '';
}

document.getElementById('modalClose').addEventListener('click', closeProductModal);
productModal.addEventListener('click', e => { if (e.target === productModal) closeProductModal(); });

// ── Cart ───────────────────────────────────────────────────────
function addToCart(product, size) {
  const key = `${product.id}_${size || 'unico'}`;
  const existing = cart.find(i => i.key === key);
  if (existing) {
    existing.qty++;
  } else {
    cart.push({ key, id: product.id, nome: product.nome, preco: product.preco, imagem: product.imagem, tamanho: size, qty: 1 });
  }
  saveCart();
  showToast(`${product.nome} adicionado!`, 'success');
  openCart();
}

function removeFromCart(key) {
  cart = cart.filter(i => i.key !== key);
  saveCart();
}

function changeQty(key, delta) {
  const item = cart.find(i => i.key === key);
  if (!item) return;
  item.qty = Math.max(1, item.qty + delta);
  saveCart();
}

function getCartTotal() {
  return cart.reduce((sum, i) => sum + i.preco * i.qty, 0);
}

function updateCartUI() {
  const total = getCartTotal();
  const count = cart.reduce((s, i) => s + i.qty, 0);
  cartCount.textContent = count;

  if (cart.length === 0) {
    cartItemsEl.innerHTML = '<div class="cart-empty"><i class="fas fa-box-open"></i><p>Seu carrinho está vazio</p></div>';
    cartFooter.style.display = 'none';
    return;
  }

  cartItemsEl.innerHTML = cart.map(item => `
    <div class="cart-item">
      ${item.imagem && item.imagem !== '/img/no-image.png'
        ? `<img src="${item.imagem}" alt="${item.nome}" onerror="this.style.display='none'" />`
        : `<div style="width:70px;height:70px;background:var(--light-gray);border-radius:8px;display:flex;align-items:center;justify-content:center;font-size:1.8rem;color:var(--border)"><i class="fas fa-shoe-prints"></i></div>`}
      <div class="cart-item-info">
        <div class="cart-item-name">${item.nome}</div>
        <div class="cart-item-meta">${item.tamanho ? `Tamanho: ${item.tamanho}` : ''}</div>
        <div class="cart-item-controls">
          <button class="qty-btn" onclick="changeQty('${item.key}', -1)">−</button>
          <span class="qty-num">${item.qty}</span>
          <button class="qty-btn" onclick="changeQty('${item.key}', 1)">+</button>
          <button class="cart-item-remove" onclick="removeFromCart('${item.key}')"><i class="fas fa-trash"></i></button>
        </div>
      </div>
      <div class="cart-item-price">${formatPrice(item.preco * item.qty)}</div>
    </div>
  `).join('');

  cartTotalEl.textContent = formatPrice(total);
  cartFooter.style.display = 'block';
}

function openCart() {
  cartSidebar.classList.add('open');
  cartOverlay.classList.add('active');
  document.body.style.overflow = 'hidden';
}

function closeCart() {
  cartSidebar.classList.remove('open');
  cartOverlay.classList.remove('active');
  document.body.style.overflow = '';
}

cartBtn.addEventListener('click', openCart);
cartClose.addEventListener('click', closeCart);
cartOverlay.addEventListener('click', closeCart);

// ── Checkout ───────────────────────────────────────────────────
checkoutBtn.addEventListener('click', () => {
  if (cart.length === 0) return;
  closeCart();
  renderOrderSummary();
  checkoutModal.style.display = 'flex';
  document.body.style.overflow = 'hidden';
});

document.getElementById('checkoutClose').addEventListener('click', () => {
  checkoutModal.style.display = 'none';
  document.body.style.overflow = '';
});
checkoutModal.addEventListener('click', e => {
  if (e.target === checkoutModal) {
    checkoutModal.style.display = 'none';
    document.body.style.overflow = '';
  }
});

function renderOrderSummary() {
  const summary = document.getElementById('orderSummary');
  const total = getCartTotal();
  summary.innerHTML = `
    <h4>Resumo do Pedido</h4>
    ${cart.map(i => `
      <div class="order-item">
        <span>${i.nome}${i.tamanho ? ` (${i.tamanho})` : ''} × ${i.qty}</span>
        <strong>${formatPrice(i.preco * i.qty)}</strong>
      </div>
    `).join('')}
    <div class="order-total"><span>Total</span><strong>${formatPrice(total)}</strong></div>
  `;
}

// WhatsApp order
checkoutForm.addEventListener('submit', async e => {
  e.preventDefault();
  await submitOrder(true);
});

document.getElementById('confirmOrderBtn').addEventListener('click', async () => {
  await submitOrder(false);
});

async function submitOrder(sendWhatsApp) {
  const nome = document.getElementById('nome').value.trim();
  const telefone = document.getElementById('telefone').value.trim();
  const email = document.getElementById('email').value.trim();
  const endereco = document.getElementById('endereco').value.trim();
  const observacao = document.getElementById('observacao').value.trim();

  if (!nome || !telefone || !endereco) {
    showToast('Preencha todos os campos obrigatórios', 'error');
    return;
  }

  const total = getCartTotal();
  const payload = {
    nome, telefone, email, endereco, observacao,
    items: cart.map(i => ({ nome: i.nome, tamanho: i.tamanho, qty: i.qty, preco: i.preco })),
    total
  };

  try {
    const res = await fetch('/api/pedidos', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });
    if (!res.ok) throw new Error();

    if (sendWhatsApp) {
      const msg = buildWhatsAppMessage(nome, cart, total, endereco, observacao);
      window.open(`https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(msg)}`, '_blank');
    }

    cart = [];
    saveCart();
    checkoutModal.style.display = 'none';
    document.body.style.overflow = '';
    checkoutForm.reset();
    showToast('Pedido realizado com sucesso!', 'success');
  } catch {
    showToast('Erro ao enviar pedido. Tente novamente.', 'error');
  }
}

function buildWhatsAppMessage(nome, items, total, endereco, obs) {
  let msg = `*🛍️ Novo Pedido - Rezende Calçados*\n\n`;
  msg += `*Cliente:* ${nome}\n`;
  msg += `*Endereço:* ${endereco}\n\n`;
  msg += `*Itens:*\n`;
  items.forEach(i => {
    msg += `• ${i.nome}${i.tamanho ? ` (${i.tamanho})` : ''} × ${i.qty} = ${formatPrice(i.preco * i.qty)}\n`;
  });
  msg += `\n*Total: ${formatPrice(total)}*`;
  if (obs) msg += `\n\n*Observação:* ${obs}`;
  return msg;
}

// ── Category Filter ────────────────────────────────────────────
document.querySelectorAll('.nav-cat').forEach(btn => {
  btn.addEventListener('click', e => {
    e.preventDefault();
    document.querySelectorAll('.nav-cat').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    currentCategory = btn.dataset.cat;
    loadProducts(currentCategory);
  });
});

// ── Search ─────────────────────────────────────────────────────
searchInput.addEventListener('input', () => {
  searchTerm = searchInput.value;
  renderProducts(filterProducts());
});

// ── Atacado WhatsApp links ─────────────────────────────────────
function openAtacadoWhatsApp(e) {
  e.preventDefault();
  const msg = `Olá! Tenho interesse em comprar no atacado. Pode me enviar informações sobre valores e condições?`;
  window.open(`https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(msg)}`, '_blank');
}
['atacadoBtn','atacadoBtnBanner','whatsappFloat'].forEach(id => {
  const el = document.getElementById(id);
  if (el) el.addEventListener('click', openAtacadoWhatsApp);
});

// Categorias rápidas
document.querySelectorAll('.cat-card').forEach(card => {
  card.addEventListener('click', e => {
    e.preventDefault();
    const cat = card.dataset.cat;
    currentCategory = cat;
    document.querySelectorAll('.nav-cat').forEach(b => b.classList.remove('active'));
    document.querySelector(`.nav-cat[data-cat="${cat}"]`)?.classList.add('active');
    loadProducts(cat);
    document.getElementById('produtos').scrollIntoView({ behavior: 'smooth' });
  });
});

// ── Init ───────────────────────────────────────────────────────
updateCartUI();
loadProducts();
