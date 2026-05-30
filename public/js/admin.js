// ── State ──────────────────────────────────────────────────────
let allProducts = [];
let editingId = null;

const SIZES_INFANTIL = ['15','16','17','18','19','20','21','22','23','24','25','26','27','28','29','30','31','32','33','34','35'];
const SIZES_ADULTO   = ['33','34','35','36','37','38','39','40','41','42','43','44','45','46'];

function buildSizePicker() {
  const infantilRow = document.getElementById('sizePickerInfantil');
  const adultoRow   = document.getElementById('sizePickerAdulto');
  infantilRow.innerHTML = SIZES_INFANTIL.map(s =>
    `<button type="button" class="size-btn" data-size="${s}" onclick="toggleSize(this)">${s}</button>`
  ).join('');
  adultoRow.innerHTML = SIZES_ADULTO.map(s =>
    `<button type="button" class="size-btn" data-size="${s}" onclick="toggleSize(this)">${s}</button>`
  ).join('');
}

function toggleSize(btn) {
  btn.classList.toggle('selected');
  syncSizeInput();
}

function syncSizeInput() {
  const selected = [...document.querySelectorAll('.size-btn.selected')].map(b => b.dataset.size);
  document.getElementById('fTamanhos').value = selected.join(',');
}

function setSizesSelected(sizes) {
  document.querySelectorAll('.size-btn').forEach(btn => {
    btn.classList.toggle('selected', sizes.includes(btn.dataset.size));
  });
  syncSizeInput();
}

function clearSizes() {
  document.querySelectorAll('.size-btn').forEach(btn => btn.classList.remove('selected'));
  document.getElementById('fTamanhos').value = '';
}

// ── DOM refs ───────────────────────────────────────────────────
const loginScreen = document.getElementById('loginScreen');
const adminApp = document.getElementById('adminApp');
const loginForm = document.getElementById('loginForm');
const loginError = document.getElementById('loginError');
const productFormModal = document.getElementById('productFormModal');
const productForm = document.getElementById('productForm');
const adminToast = document.getElementById('adminToast');
const productsTable = document.getElementById('productsTable');

// ── Utils ──────────────────────────────────────────────────────
function formatPrice(value) {
  return new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(value);
}

function showToast(msg, type = '') {
  adminToast.textContent = msg;
  adminToast.className = `toast show ${type}`;
  setTimeout(() => { adminToast.className = 'toast'; }, 3000);
}

function capitalize(s) {
  return s ? s.charAt(0).toUpperCase() + s.slice(1) : s;
}

function statusLabel(s) {
  const map = { novo: 'Novo', confirmado: 'Confirmado', enviado: 'Enviado', entregue: 'Entregue', cancelado: 'Cancelado' };
  return map[s] || s;
}

// ── Auth ───────────────────────────────────────────────────────
async function checkAuth() {
  try {
    const res = await fetch('/api/admin/check');
    if (res.ok) showApp();
  } catch {}
}

loginForm.addEventListener('submit', async e => {
  e.preventDefault();
  loginError.style.display = 'none';
  const username = document.getElementById('loginUser').value;
  const password = document.getElementById('loginPass').value;
  try {
    const res = await fetch('/api/admin/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username, password })
    });
    if (res.ok) { showApp(); }
    else { loginError.style.display = 'block'; }
  } catch {
    loginError.style.display = 'block';
  }
});

document.getElementById('togglePass').addEventListener('click', () => {
  const p = document.getElementById('loginPass');
  p.type = p.type === 'password' ? 'text' : 'password';
});

document.getElementById('logoutBtn').addEventListener('click', async () => {
  await fetch('/api/admin/logout', { method: 'POST' });
  showLogin();
});

function showApp() {
  loginScreen.style.display = 'none';
  adminApp.style.display = 'grid';
  buildSizePicker();
  loadProducts();
}

function showLogin() {
  loginScreen.style.display = 'flex';
  adminApp.style.display = 'none';
}

// ── Navigation ─────────────────────────────────────────────────
document.querySelectorAll('.nav-item[data-page]').forEach(link => {
  link.addEventListener('click', e => {
    e.preventDefault();
    const page = link.dataset.page;
    document.querySelectorAll('.nav-item').forEach(l => l.classList.remove('active'));
    link.classList.add('active');
    document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
    document.getElementById('page' + capitalize(page)).classList.add('active');
    if (page === 'pedidos') loadOrders();
  });
});

// ── Products ───────────────────────────────────────────────────
async function loadProducts() {
  try {
    const res = await fetch('/api/admin/produtos');
    allProducts = await res.json();
    renderProductsTable(allProducts);
    updateStats(allProducts);
  } catch {
    productsTable.innerHTML = '<div class="table-empty"><i class="fas fa-exclamation-circle"></i><p>Erro ao carregar produtos</p></div>';
  }
}

function updateStats(products) {
  document.getElementById('statTotal').textContent = products.length;
  document.getElementById('statAtivo').textContent = products.filter(p => p.active).length;
  document.getElementById('statCats').textContent = new Set(products.map(p => p.categoria)).size;
}

function buildProductRow(p) {
  const tr = document.createElement('tr');

  // Foto
  const tdFoto = document.createElement('td');
  if (p.imagem && p.imagem !== '/img/no-image.png') {
    const img = document.createElement('img');
    img.className = 'prod-thumb';
    img.src = p.imagem;
    img.alt = p.nome;
    img.onerror = function() {
      const ph = document.createElement('div');
      ph.className = 'prod-thumb-placeholder';
      ph.innerHTML = '<i class="fas fa-shoe-prints"></i>';
      this.parentNode.replaceChild(ph, this);
    };
    tdFoto.appendChild(img);
  } else {
    tdFoto.innerHTML = '<div class="prod-thumb-placeholder"><i class="fas fa-shoe-prints"></i></div>';
  }

  // Nome + tamanhos
  const tdNome = document.createElement('td');
  let nomeHtml = '<strong>' + p.nome + '</strong>';
  if (p.tamanhos && p.tamanhos.length) {
    nomeHtml += '<br><small style="color:#6b7280">Tam: ' + p.tamanhos.join(', ') + '</small>';
  }
  tdNome.innerHTML = nomeHtml;

  // Categoria
  const tdCat = document.createElement('td');
  tdCat.innerHTML = '<span class="badge badge-cat">' + capitalize(p.categoria) + '</span>';

  // Preço
  const tdPreco = document.createElement('td');
  tdPreco.innerHTML = '<strong>' + formatPrice(p.preco) + '</strong>';

  // Estoque
  const tdEstoque = document.createElement('td');
  tdEstoque.textContent = p.estoque != null ? p.estoque : '—';

  // Status
  const tdStatus = document.createElement('td');
  tdStatus.innerHTML = '<span class="badge ' + (p.active ? 'badge-green' : 'badge-gray') + '">' + (p.active ? 'Ativo' : 'Inativo') + '</span>';

  // Ações
  const tdAcoes = document.createElement('td');
  const div = document.createElement('div');
  div.className = 'action-btns';

  const btnEdit = document.createElement('button');
  btnEdit.className = 'btn-action btn-edit';
  btnEdit.innerHTML = '<i class="fas fa-edit"></i> Editar';
  btnEdit.onclick = function() { openEditForm(p.id); };

  const btnDel = document.createElement('button');
  btnDel.className = 'btn-action btn-delete';
  btnDel.innerHTML = '<i class="fas fa-trash"></i> Excluir';
  btnDel.onclick = function() { confirmDelete(p.id, p.nome); };

  div.appendChild(btnEdit);
  div.appendChild(btnDel);
  tdAcoes.appendChild(div);

  tr.append(tdFoto, tdNome, tdCat, tdPreco, tdEstoque, tdStatus, tdAcoes);
  return tr;
}

function renderProductsTable(products) {
  productsTable.innerHTML = '';

  if (!products.length) {
    const empty = document.createElement('div');
    empty.className = 'table-empty';
    empty.innerHTML = '<i class="fas fa-box-open"></i><p>Nenhum produto cadastrado</p>';
    productsTable.appendChild(empty);
    return;
  }

  const table = document.createElement('table');
  table.className = 'products-table';
  table.innerHTML = '<thead><tr><th>Foto</th><th>Nome</th><th>Categoria</th><th>Preço</th><th>Estoque</th><th>Status</th><th>Ações</th></tr></thead>';

  const tbody = document.createElement('tbody');
  products.forEach(p => tbody.appendChild(buildProductRow(p)));
  table.appendChild(tbody);
  productsTable.appendChild(table);
}

// Search & filter
document.getElementById('adminSearch').addEventListener('input', applyFilters);
document.getElementById('adminFilter').addEventListener('change', applyFilters);

function applyFilters() {
  const search = document.getElementById('adminSearch').value.toLowerCase();
  const cat = document.getElementById('adminFilter').value;
  let list = allProducts;
  if (search) list = list.filter(p => p.nome.toLowerCase().includes(search) || p.categoria.toLowerCase().includes(search));
  if (cat) list = list.filter(p => p.categoria === cat);
  renderProductsTable(list);
}

// ── Product Form ───────────────────────────────────────────────
document.getElementById('newProductBtn').addEventListener('click', openNewForm);

function openNewForm() {
  editingId = null;
  productForm.reset();
  document.getElementById('editId').value = '';
  document.getElementById('formTitle').innerHTML = '<i class="fas fa-plus-circle"></i> Novo Produto';
  resetImgPreview();
  clearSizes();
  document.getElementById('formError').style.display = 'none';
  productFormModal.style.display = 'flex';
  document.body.style.overflow = 'hidden';
}

function openEditForm(id) {
  const product = allProducts.find(p => p.id === id);
  if (!product) return;
  editingId = id;
  document.getElementById('editId').value = id;
  document.getElementById('formTitle').innerHTML = '<i class="fas fa-edit"></i> Editar Produto';
  document.getElementById('fNome').value = product.nome;
  document.getElementById('fCategoria').value = product.categoria;
  document.getElementById('fDescricao').value = product.descricao || '';
  document.getElementById('fPreco').value = product.preco;
  document.getElementById('fEstoque').value = product.estoque || '';
  setSizesSelected(product.tamanhos ? product.tamanhos.map(String) : []);

  if (product.imagem && product.imagem !== '/img/no-image.png') {
    document.getElementById('imgPreview').innerHTML = `<img class="img-preview" src="${product.imagem}" />`;
  } else {
    resetImgPreview();
  }
  document.getElementById('formError').style.display = 'none';
  productFormModal.style.display = 'flex';
  document.body.style.overflow = 'hidden';
}

function closeFormModal() {
  productFormModal.style.display = 'none';
  document.body.style.overflow = '';
}

document.getElementById('formModalClose').addEventListener('click', closeFormModal);
document.getElementById('cancelFormBtn').addEventListener('click', closeFormModal);
productFormModal.addEventListener('click', e => { if (e.target === productFormModal) closeFormModal(); });

// Image upload
const imgUploadArea = document.getElementById('imgUploadArea');
const fImagem = document.getElementById('fImagem');
imgUploadArea.addEventListener('click', () => fImagem.click());
fImagem.addEventListener('change', () => {
  const file = fImagem.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = e => {
    document.getElementById('imgPreview').innerHTML = `<img class="img-preview" src="${e.target.result}" />`;
  };
  reader.readAsDataURL(file);
});

function resetImgPreview() {
  document.getElementById('imgPreview').innerHTML = `
    <i class="fas fa-cloud-upload-alt"></i>
    <p>Clique para selecionar uma imagem</p>
    <span>JPG, PNG, WEBP — máx 5MB</span>
  `;
}

// Submit product
productForm.addEventListener('submit', async e => {
  e.preventDefault();
  const formError = document.getElementById('formError');
  formError.style.display = 'none';

  const formData = new FormData();
  formData.append('nome', document.getElementById('fNome').value.trim());
  formData.append('categoria', document.getElementById('fCategoria').value);
  formData.append('descricao', document.getElementById('fDescricao').value.trim());
  formData.append('preco', document.getElementById('fPreco').value);
  formData.append('estoque', document.getElementById('fEstoque').value || '0');
  formData.append('tamanhos', document.getElementById('fTamanhos').value);

  if (fImagem.files[0]) formData.append('imagem', fImagem.files[0]);

  const saveBtn = document.getElementById('saveProductBtn');
  saveBtn.disabled = true;
  saveBtn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Salvando...';

  try {
    const url = editingId ? `/api/admin/produtos/${editingId}` : '/api/admin/produtos';
    const method = editingId ? 'PUT' : 'POST';
    const res = await fetch(url, { method, body: formData });
    if (!res.ok) {
      const err = await res.json();
      throw new Error(err.error || 'Erro ao salvar');
    }
    closeFormModal();
    await loadProducts();
    showToast(editingId ? 'Produto atualizado!' : 'Produto criado!', 'success');
  } catch (err) {
    formError.textContent = err.message;
    formError.style.display = 'block';
  } finally {
    saveBtn.disabled = false;
    saveBtn.innerHTML = '<i class="fas fa-save"></i> Salvar';
  }
});

async function toggleActive(id, current) {
  try {
    const formData = new FormData();
    formData.append('active', (!current).toString());
    await fetch(`/api/admin/produtos/${id}`, { method: 'PUT', body: formData });
    await loadProducts();
    showToast(current ? 'Produto desativado' : 'Produto ativado', 'success');
  } catch {
    showToast('Erro ao atualizar status', 'error');
  }
}

let pendingDeleteId = null;

function confirmDelete(id, nome) {
  pendingDeleteId = id;
  document.getElementById('confirmDeleteName').textContent = nome;
  document.getElementById('confirmDeleteModal').style.display = 'flex';
}

function closeConfirmDelete() {
  pendingDeleteId = null;
  document.getElementById('confirmDeleteModal').style.display = 'none';
}

async function deleteProduct() {
  if (!pendingDeleteId) return;
  const id = pendingDeleteId;
  closeConfirmDelete();
  try {
    const res = await fetch(`/api/admin/produtos/${id}`, { method: 'DELETE' });
    if (!res.ok) throw new Error();
    await loadProducts();
    showToast('Produto excluído com sucesso!', 'success');
  } catch {
    showToast('Erro ao excluir produto', 'error');
  }
}

// ── Orders ─────────────────────────────────────────────────────
async function loadOrders() {
  const container = document.getElementById('ordersContent');
  container.innerHTML = '<div style="padding:40px;text-align:center;color:var(--gray)"><i class="fas fa-spinner fa-spin"></i> Carregando...</div>';
  try {
    const res = await fetch('/api/admin/pedidos');
    const orders = await res.json();
    if (!orders.length) {
      container.innerHTML = '<div class="table-empty" style="background:#fff;border-radius:12px;padding:60px"><i class="fas fa-clipboard-list"></i><p>Nenhum pedido ainda</p></div>';
      return;
    }
    container.innerHTML = orders.map(o => `
      <div class="order-card">
        <div class="order-card-header">
          <div>
            <div class="order-id">Pedido #${o.id}</div>
            <div class="order-client">${o.nome}</div>
          </div>
          <div style="display:flex;align-items:center;gap:12px">
            <strong style="color:var(--primary)">${formatPrice(o.total)}</strong>
            <span class="badge badge-${o.status}">${statusLabel(o.status)}</span>
            <select class="status-select" onchange="updateStatus('${o.id}', this.value)">
              <option value="novo" ${o.status === 'novo' ? 'selected' : ''}>Novo</option>
              <option value="confirmado" ${o.status === 'confirmado' ? 'selected' : ''}>Confirmado</option>
              <option value="enviado" ${o.status === 'enviado' ? 'selected' : ''}>Enviado</option>
              <option value="entregue" ${o.status === 'entregue' ? 'selected' : ''}>Entregue</option>
              <option value="cancelado" ${o.status === 'cancelado' ? 'selected' : ''}>Cancelado</option>
            </select>
          </div>
        </div>
        <div class="order-card-body">
          <div class="order-meta">
            <div class="order-meta-item"><strong>Telefone</strong>${o.telefone}</div>
            ${o.email ? `<div class="order-meta-item"><strong>E-mail</strong>${o.email}</div>` : ''}
            <div class="order-meta-item"><strong>Endereço</strong>${o.endereco}</div>
            <div class="order-meta-item"><strong>Data</strong>${new Date(o.createdAt).toLocaleString('pt-BR')}</div>
          </div>
          <ul class="order-items-list">
            ${o.items.map(i => `<li>${i.nome}${i.tamanho ? ` (${i.tamanho})` : ''} × ${i.qty} — ${formatPrice(i.preco * i.qty)}</li>`).join('')}
          </ul>
          ${o.observacao ? `<p style="font-size:0.85rem;color:var(--gray)"><strong>Obs:</strong> ${o.observacao}</p>` : ''}
        </div>
      </div>
    `).join('');
  } catch {
    container.innerHTML = '<div class="table-empty"><i class="fas fa-exclamation-circle"></i><p>Erro ao carregar pedidos</p></div>';
  }
}

async function updateStatus(id, status) {
  try {
    await fetch(`/api/admin/pedidos/${id}/status`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status })
    });
    showToast('Status atualizado!', 'success');
  } catch {
    showToast('Erro ao atualizar status', 'error');
  }
}

// ── Init ───────────────────────────────────────────────────────
checkAuth();
