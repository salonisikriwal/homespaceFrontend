const CART_KEY = "hs_cart_v1";

function loadCart(){ try { return JSON.parse(localStorage.getItem(CART_KEY)) || []; } catch { return []; } }
function saveCart(items){ localStorage.setItem(CART_KEY, JSON.stringify(items)); }
function parsePrice(txt){ const n = (txt||"").replace(/[^\d.]/g,""); return Number(n||0); }
function formatINR(n){ return Number(n||0).toLocaleString("en-IN",{maximumFractionDigits:0}); }

function cartCount(items){ return items.reduce((s,it)=>s+(it.qty||0),0); }
function cartTotal(items){ return items.reduce((s,it)=>s+parsePrice(it.price)*(it.qty||0),0); }

function renderCart(){
  const wrap = document.getElementById("cartItems");
  const totalEl = document.getElementById("cartTotal");
  let items = loadCart();

  if(!items.length){
    wrap.innerHTML = `<div class="cart-empty">Your cart is empty.</div>`;
    totalEl.textContent = "₹0";
    return;
  }

  wrap.innerHTML = items.map(it => {
    const img = it.img || ""; // fallback if old entries
    const unit = parsePrice(it.price);
    const line = unit * (it.qty||0);
    return `
      <div class="cart-row" data-id="${it.id}">
        <img class="cart-thumb" src="${img}" alt="${escapeHTML(it.title)}">
        <div>
          <div class="cart-title">${escapeHTML(it.title)}</div>
          <div class="cart-price">₹${formatINR(unit)}</div>
        </div>
        <div class="qty-pill">
          <button class="qty-btn" data-act="dec">−</button>
          <span class="qty-val">${it.qty}</span>
          <button class="qty-btn" data-act="inc">+</button>
        </div>
        <div class="line-total">₹${formatINR(line)}</div>
        <button class="remove-btn" title="Remove" aria-label="Remove">✕</button>
      </div>
    `;
  }).join("");

  totalEl.textContent = "₹" + formatINR(cartTotal(items));

  // bind actions
  wrap.querySelectorAll(".cart-row").forEach(row => {
    const id = row.getAttribute("data-id");
    const dec = row.querySelector('[data-act="dec"]');
    const inc = row.querySelector('[data-act="inc"]');
    const val = row.querySelector('.qty-val');
    const rmv = row.querySelector('.remove-btn');
    const lineEl = row.querySelector('.line-total');

    dec.addEventListener("click", () => {
      let items = loadCart();
      let it = items.find(x=>x.id===id);
      if(!it) return;
      it.qty = Math.max(0,(it.qty||0)-1);
      if(it.qty===0){ items = items.filter(x=>x.id!==id); saveCart(items); row.remove(); }
      else { saveCart(items); val.textContent = String(it.qty); lineEl.textContent = "₹"+formatINR(parsePrice(it.price)*it.qty); }
      document.getElementById("cartTotal").textContent = "₹"+formatINR(cartTotal(items));
      if(!items.length) renderCart();
      // also keep any index badge in sync if same window (optional event)
      window.dispatchEvent(new StorageEvent('storage',{key:CART_KEY, newValue:JSON.stringify(items)}));
    });

    inc.addEventListener("click", () => {
      const items = loadCart();
      const it = items.find(x=>x.id===id);
      if(!it) return;
      it.qty = (it.qty||0)+1;
      saveCart(items);
      val.textContent = String(it.qty);
      lineEl.textContent = "₹"+formatINR(parsePrice(it.price)*it.qty);
      document.getElementById("cartTotal").textContent = "₹"+formatINR(cartTotal(items));
      window.dispatchEvent(new StorageEvent('storage',{key:CART_KEY, newValue:JSON.stringify(items)}));
    });

    rmv.addEventListener("click", () => {
      const items = loadCart().filter(x=>x.id!==id);
      saveCart(items);
      row.remove();
      document.getElementById("cartTotal").textContent = "₹"+formatINR(cartTotal(items));
      if(!items.length) renderCart();
      window.dispatchEvent(new StorageEvent('storage',{key:CART_KEY, newValue:JSON.stringify(items)}));
    });
  });
}

function escapeHTML(str){
  return String(str)
    .replaceAll("&","&amp;")
    .replaceAll("<","&lt;")
    .replaceAll(">","&gt;")
    .replaceAll('"',"&quot;")
    .replaceAll("'","&#039;");
}

document.getElementById("clearCart").addEventListener("click", () => {
  localStorage.setItem(CART_KEY,"[]");
  renderCart();
  window.dispatchEvent(new StorageEvent('storage',{key:CART_KEY, newValue:"[]"}));
});
document.getElementById("checkoutBtn").addEventListener("click", () => {
  alert("Proceeding to checkout (hook your flow here)");
});

renderCart();