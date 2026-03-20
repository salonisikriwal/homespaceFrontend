function smoothScrollTo(id) {
  const el = document.querySelector(id);
  if (el) el.scrollIntoView({ behavior: "smooth", block: "start" });
}

function throttle(fn, wait = 100) {
  let last = 0;
  return (...args) => {
    const now = Date.now();
    if (now - last >= wait) {
      last = now;
      fn.apply(null, args);
    }
  };
}

(function initNav() {
  const nav = document.getElementById("mainNav");
  const links = nav ? nav.querySelectorAll(".nav-link[href^='#']") : [];
  links.forEach((a) => {
    a.addEventListener("click", (e) => {
      const href = a.getAttribute("href");
      if (href && href.startsWith("#")) {
        e.preventDefault();
        smoothScrollTo(href);
        const navContent = document.getElementById("navContent");
        if (navContent && navContent.classList.contains("show")) {
          navContent.classList.remove("show");
        }
      }
    });
  });
  const sections = Array.from(links).map(a => document.querySelector(a.getAttribute("href"))).filter(Boolean);
  const onScroll = throttle(() => {
    const offset = 120;
    const scrollPos = window.scrollY + offset;
    let currentId = "";
    sections.forEach((sec) => { if (sec.offsetTop <= scrollPos) currentId = `#${sec.id}`; });
    links.forEach((a) => { a.classList.toggle("active", a.getAttribute("href") === currentId); });
    if (nav) { if (window.scrollY > 20) nav.classList.add("scrolled"); else nav.classList.remove("scrolled"); }
  }, 100);
  window.addEventListener("scroll", onScroll);
  onScroll();
})();

(function initReveal() {
  const els = document.querySelectorAll(".reveal");
  if (!els.length) return;
  if (!("IntersectionObserver" in window)) { els.forEach(el => el.classList.add("revealed")); return; }
  const io = new IntersectionObserver((entries) => {
    entries.forEach((e) => { if (e.isIntersecting){ e.target.classList.add("revealed"); io.unobserve(e.target);} });
  }, { threshold: 0.15 });
  els.forEach(el => io.observe(el));
})();

function makeSimpleCarousel(wrapperSelector, options = {}) {
  const { intervalMs = 3000, pauseOnHover = true } = options;
  const wrap = document.querySelector(wrapperSelector);
  if (!wrap) return;
  const inner = wrap.querySelector(".carousel-inner");
  const items = inner ? inner.querySelectorAll(".carousel-item") : [];
  if (!items || items.length <= 1) return;
  const indicators = wrap.querySelectorAll(".carousel-indicators [data-bs-slide-to]");
  let index = Array.from(items).findIndex(it => it.classList.contains("active"));
  if (index < 0) index = 0;
  let timer = null;
  function goTo(i){ items[index].classList.remove("active"); index = (i + items.length) % items.length; items[index].classList.add("active");
    indicators.forEach((btn,bi)=>{ btn.classList.toggle("active", bi===index); if(bi===index) btn.setAttribute("aria-current","true"); else btn.removeAttribute("aria-current"); });
  }
  function next(){ goTo(index+1); }
  function start(){ stop(); timer = setInterval(next, intervalMs); }
  function stop(){ if (timer) clearInterval(timer); timer = null; }
  const prevBtn = wrap.querySelector("[data-bs-slide='prev']");
  const nextBtn = wrap.querySelector("[data-bs-slide='next']");
  if (prevBtn) prevBtn.addEventListener("click", e => { e.preventDefault(); goTo(index-1); });
  if (nextBtn) nextBtn.addEventListener("click", e => { e.preventDefault(); goTo(index+1); });
  indicators.forEach((btn,bi)=> btn.addEventListener("click", e => { e.preventDefault(); goTo(bi); }));
  if (pauseOnHover){ wrap.addEventListener("mouseenter", stop); wrap.addEventListener("mouseleave", start); }
  start();
}

makeSimpleCarousel("#heroCarousel", { intervalMs: 2000, pauseOnHover: true });
makeSimpleCarousel("#aboutCarousel", { intervalMs: 3000, pauseOnHover: false });

const CART_STORAGE_KEY = "hs_cart_v1";

function loadCart() { try { return JSON.parse(localStorage.getItem(CART_STORAGE_KEY)) || []; } catch { return []; } }
function saveCart(cart) { localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(cart)); }
function getCartCount() { return loadCart().reduce((s, it) => s + (it.qty||0), 0); }
function parsePrice(txt){ const n=(txt||"").replace(/[^\d.]/g,""); return Number(n||0); }
function formatMoney(n){ return n.toLocaleString("en-IN",{maximumFractionDigits:0}); }

function updateCartBadge() {
  const badge = document.getElementById("hs-cart-badge");
  if (badge) badge.textContent = String(getCartCount());
}

function addItemQty(id, title, price, img, delta) {
  let cart = loadCart();
  let it = cart.find(x => x.id === id);
  if (!it && delta > 0) { it = { id, title, price, img: img || "", qty: 0 }; cart.push(it); }
  if (!it) return;
  it.qty += delta;
  if (it.qty <= 0) cart = cart.filter(x => x.id !== id);
  saveCart(cart);
  updateCartBadge();
  try { window.dispatchEvent(new StorageEvent('storage',{key:CART_STORAGE_KEY, newValue:JSON.stringify(cart)})); } catch {}
}

function getQtyInCart(id){ const it = loadCart().find(x=>x.id===id); return it?it.qty:0; }

function initCartUI() {
  updateCartBadge();
  window.addEventListener("storage", (e) => { if (e.key === CART_STORAGE_KEY) updateCartBadge(); });
  const cartBtn = document.getElementById("hs-cart-btn");
  if (cartBtn && !cartBtn.getAttribute("href")) {
    cartBtn.addEventListener("click", (e) => { e.preventDefault(); window.location.href = "cart.html"; });
  }
}

(function initProductButtons() {
  document.querySelectorAll(".product-card").forEach((card, idx) => {
    const titleEl = card.querySelector(".card-title");
    const title = titleEl?.textContent?.trim() || `Item-${idx+1}`;
    const priceText = card.querySelector(".price")?.textContent?.trim() || "₹0";
    const id = titleEl?.getAttribute("data-id") || slugify(title);
    const img = card.querySelector(".product-img-wrap img")?.getAttribute("src") || "";

    let ctaRow = card.querySelector(".card-body .d-flex.align-items-center.justify-content-between");
    let cta = card.querySelector(".product-cta");
    if (!cta) { cta = document.createElement("div"); cta.className = "product-cta"; ctaRow?.appendChild(cta); }

    const oldAdd = ctaRow?.querySelector(".btn.btn-accent, .btn.btn-sm.btn-accent");
    if (oldAdd) oldAdd.style.display = "none";

    function renderPill(q) {
      cta.innerHTML = "";
      const pill = document.createElement("div");
      pill.className = "hs-qty-pill";
      const dec = document.createElement("button");
      dec.className = "hs-pill-btn"; dec.textContent = "−";
      const val = document.createElement("span");
      val.className = "hs-pill-val"; val.textContent = String(q);
      const inc = document.createElement("button");
      inc.className = "hs-pill-btn"; inc.textContent = "+";

      dec.addEventListener("click", () => {
        const cur = getQtyInCart(id);
        const nxt = cur - 1;
        addItemQty(id, title, priceText, img, -1);
        val.textContent = String(Math.max(0, nxt));
      });
      inc.addEventListener("click", () => {
        addItemQty(id, title, priceText, img, +1);
        val.textContent = String(getQtyInCart(id));
        showToast(`Added 1 × ${title}`);
      });

      pill.append(dec, val, inc);
      cta.appendChild(pill);
    }

    const initial = getQtyInCart(id);
    renderPill(initial > 0 ? initial : 0);

    const qvBtn = card.querySelector(".btn.btn-sm.btn-outline-dark");
    if (qvBtn) qvBtn.addEventListener("click", () => showToast(`Quick view: ${title}`));
  });

  initCartUI();
})();

(function initSubscribe() {
  const form = document.querySelector("#contact form");
  if (!form) return;
  form.addEventListener("submit", (e) => {
    e.preventDefault();
    const email = form.querySelector('input[type="email"]')?.value?.trim();
    if (email) console.log(`📧 Subscribe request: ${email}`);
    else console.log("📧 Subscribe: empty email");
  });
})();

(function initFooterConsoleInput() {
  const footer = document.querySelector("footer.footer");
  if (!footer) return;
  const container = footer.querySelector(".container") || footer;
  const box = document.createElement("div");
  box.style.display = "flex"; box.style.alignItems = "center"; box.style.gap = "10px"; box.style.marginTop = "10px";
  const label = document.createElement("span");
  label.textContent = "Type a footer message:"; label.style.fontSize = ".95rem"; label.style.opacity = ".85";
  const input = document.createElement("input");
  input.type = "text"; input.placeholder = "Enter message and press Enter";
  input.style.flex = "1 1 auto"; input.style.maxWidth = "360px"; input.style.padding = "10px 14px";
  input.style.borderRadius = "999px"; input.style.border = "1px solid #d7c7bc"; input.style.background = "#fff"; input.style.color = "#2e2a27";
  box.appendChild(label); box.appendChild(input); container.appendChild(box);
  input.addEventListener("keydown", (e) => { if (e.key === "Enter") { const msg = input.value.trim(); if (msg) { console.log(`📝 Footer message: ${msg}`); input.value = ""; } } });
})();

function slugify(s){ return String(s).toLowerCase().replace(/[^a-z0-9]+/g,"-").replace(/(^-|-$)/g,""); }
function escapeHTML(str){
  return String(str)
    .replaceAll("&","&amp;")
    .replaceAll("<","&lt;")
    .replaceAll(">","&gt;")
    .replaceAll('"',"&quot;")
    .replaceAll("'","&#039;");
}

function ensureToastHost() {
  let host = document.getElementById("hs-toast-host");
  if (!host) { host = document.createElement("div"); host.id = "hs-toast-host"; host.className = "hs-toast-host"; document.body.appendChild(host); }
  return host;
}
function showToast(msg = "Done", timeout = 1500) {
  const host = ensureToastHost();
  const t = document.createElement("div");
  t.className = "hs-toast";
  t.textContent = msg;
  host.appendChild(t);
  requestAnimationFrame(() => t.classList.add("show"));
  setTimeout(() => { t.classList.remove("show"); setTimeout(() => t.remove(), 250); }, timeout);
}