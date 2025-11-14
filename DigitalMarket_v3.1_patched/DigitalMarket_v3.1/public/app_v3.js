const api = '/api';
let products = [];
let cart = JSON.parse(localStorage.getItem('dm_cart') || '[]');

function saveCart(){ localStorage.setItem('dm_cart', JSON.stringify(cart)); }

async function loadProducts(q='', cat=''){
  const params = new URLSearchParams();
  if (q) params.append('q', q);
  if (cat) params.append('cat', cat);
  const res = await fetch(api + '/products' + (params.toString()?('?'+params.toString()):''));
  products = await res.json();
  renderProducts();
  populateCategories();
}

async function getAllProducts(){ const res = await fetch(api + '/products'); return res.json(); }

function renderProducts(){
  const grid = document.getElementById('catalog');
  grid.innerHTML = '';
  const tpl = document.getElementById('product-card');
  products.forEach(p => {
    const node = tpl.content.cloneNode(true);
    const imgEl = node.querySelector('.prod-img');
imgEl.alt = p.name || 'Producto';
imgEl.loading = 'lazy';
imgEl.src = p.image || '/images/placeholder.png';
imgEl.onerror = function() {
  if (this.dataset.fallback) return;
  this.dataset.fallback = '1';
  this.src = '/images/placeholder.png';
};
    node.querySelector('.prod-name').textContent = p.name;
    node.querySelector('.prod-desc').textContent = p.description;
    node.querySelector('.price').textContent = '$' + Number(p.price).toLocaleString();
    node.querySelector('.stock').textContent = 'Stock: ' + p.stock;
    const qty = node.querySelector('.qty');
    qty.value = 1;
    qty.max = p.stock;
    if (p.stock <= 0) {
      node.querySelector('.add').disabled = true;
      qty.disabled = true;
    }
    node.querySelector('.add').addEventListener('click', () => {
      const want = Number(qty.value);
      if (want <= 0) return showToast('Cantidad inválida','danger');
      if (want > p.stock) return showToast('No hay suficiente stock','warning');
      addToCart(p.id, want);
    });
    grid.appendChild(node);
  });
}

function addToCart(id, qty){
  const prod = products.find(p => p.id === id) || null;
  if (!prod) return showToast('Producto no encontrado','danger');
  const existing = cart.find(c=>c.id===id);
  const totalWanted = (existing ? existing.qty : 0) + qty;
  if (totalWanted > prod.stock) return showToast('No puedes añadir más que el stock disponible','warning');
  if (existing) existing.qty += qty;
  else cart.push({id, name: prod.name, price: prod.price, qty});
  saveCart();
  updateCartUI();
  showToast('Producto añadido al carrito','success');
}

function updateCartUI(){
  document.getElementById('cart-count').textContent = cart.reduce((s,i)=>s+i.qty,0);
  const container = document.getElementById('cart-items');
  container.innerHTML = '';
  cart.forEach(item => {
    const el = document.createElement('div');
    el.className = 'cart-item d-flex justify-content-between align-items-center mb-2';
    el.innerHTML = `<div><strong>${item.name}</strong> x ${item.qty}</div><div>$${(item.price*item.qty).toLocaleString()}</div>`;
    container.appendChild(el);
  });
  document.getElementById('cart-total').textContent = cart.reduce((s,i)=>s+i.price*i.qty,0);
}

document.getElementById('view-cart').addEventListener('click', ()=>{
  document.getElementById('cart-panel').classList.toggle('hidden');
});
document.getElementById('close-cart').addEventListener('click', ()=>{
  document.getElementById('cart-panel').classList.add('hidden');
});

document.getElementById('search').addEventListener('input', (e)=>{ loadProducts(e.target.value, document.getElementById('category-filter').value); });

document.getElementById('btn-login').addEventListener('click', ()=>{ window.location.href = '/login.html'; });

function refreshUserUI(){
  const user = getCurrentUser();
  if (user){
    document.getElementById('user-name').textContent = user.name;
    document.getElementById('user-info').classList.remove('d-none');
    document.getElementById('btn-login').classList.add('d-none');
    document.getElementById('customer-name').value = user.name;
  } else {
    document.getElementById('user-info').classList.add('d-none');
    document.getElementById('btn-login').classList.remove('d-none');
  }
}
document.getElementById('logout').addEventListener('click', ()=>{ logoutUser(); refreshUserUI(); });

async function populateCategories(){
  const all = await getAllProducts();
  const cats = Array.from(new Set(all.map(p=>p.category)));
  const ul = document.getElementById('cats');
  ul.innerHTML = '';
  const sel = document.getElementById('category-filter');
  sel.innerHTML = '<option value="">Todas</option>';
  cats.forEach(c=>{
    const li = document.createElement('li');
    li.textContent = c;
    li.style.cursor='pointer';
    li.addEventListener('click', ()=> loadProducts('',c));
    ul.appendChild(li);
    const opt = document.createElement('option');
    opt.value = c;
    opt.textContent = c;
    sel.appendChild(opt);
  });
  sel.onchange = ()=> loadProducts(document.getElementById('search').value, sel.value);
}

document.getElementById('checkout').addEventListener('click', async ()=>{
  if (!cart.length) return showToast('El carrito está vacío','warning');
  const user = getCurrentUser();
  if (!user) { if (!confirm('Debes iniciar sesión para completar la compra. Ir a login?')) return; window.location.href='/login.html'; return; }
  const name = document.getElementById('customer-name').value || user.name;
  const address = document.getElementById('customer-address').value || '';
  const date = document.getElementById('date').value;
  const time = document.getElementById('time').value;
  const deliveryType = document.querySelector('input[name="deliveryType"]:checked').value;
  const paymentMethod = document.getElementById('payment-method').value;

  // Validation: domicilio requires address
  if (deliveryType === 'delivery' && (!address || address.trim().length < 5)){
    return showToast('Para domicilio debes indicar una dirección válida','danger');
  }

  // Validate quantities against latest stock
  const resProd = await fetch(api + '/products');
  const latest = await resProd.json();
  for (let it of cart){
    const p = latest.find(x=>x.id===it.id);
    if (!p) return showToast('Algún producto no está disponible','danger');
    if (p.stock < it.qty) return showToast(`Stock insuficiente para ${p.name}`,'danger');
  }

  const payload = { cart, user, delivery: {type:deliveryType,date,time,address}, payment: {method: paymentMethod} };
  const res = await fetch(api + '/cart/checkout', {
    method: 'POST',
    headers: {'Content-Type':'application/json'},
    body: JSON.stringify(payload)
  });
  const data = await res.json();
  if (data.ok){
    showToast('Pedido confirmado. ID: ' + data.orderId,'success');
    // clear cart and persist
    cart = [];
    saveCart();
    updateCartUI();
    // redirect to thank you page after short delay
    setTimeout(()=> location.href = '/thankyou.html?order=' + data.orderId, 900);
  } else {
    showToast(data.error || 'Error en el pago simulado','danger');
  }
});

function showToast(message, level='info'){
  const container = document.getElementById('toast-container');
  const id = 't' + Date.now();
  const toastHtml = `<div id="${id}" class="toast align-items-center text-bg-${level==='danger'?'danger':(level==='warning'?'warning':(level==='success'?'success':'primary'))} border-0" role="alert" aria-live="assertive" aria-atomic="true">
    <div class="d-flex">
      <div class="toast-body">${message}</div>
      <button type="button" class="btn-close btn-close-white me-2 m-auto" data-bs-dismiss="toast" aria-label="Close"></button>
    </div>
  </div>`;
  container.insertAdjacentHTML('beforeend', toastHtml);
  const el = document.getElementById(id);
  const bs = new bootstrap.Toast(el, {delay: 3000});
  bs.show();
  el.addEventListener('hidden.bs.toast', ()=> el.remove());
}

(function init(){
  document.getElementById('date').value = new Date().toISOString().slice(0,10);
  refreshUserUI();
  updateCartUI();
  loadProducts();
})();
