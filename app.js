const STORAGE_KEY = 'hpp_umkm_recipes_v1';
const THEME_KEY = 'hpp_umkm_theme_v1';

const LIMITS = {
  nameMaxLen: 80,
  batchYieldMax: 100000,
  qtyMax: 1000000,
  moneyMax: 999999999999,
  feePctMax: 100,
  wasteMax: 90,
  targetMarginMax: 90
};

function makeDefaultRecipe(id = 'kopi-susu', name = 'Es Kopi Susu 250ml') {
  return {
    id,
    productName: name,
    batchYield: 10,
    sellingPrice: 15000,
    overheadBatch: 15000,
    platformFeePct: 0.7,
    platformFeeFlat: 0,
    wastePct: 0,
    targetMarginPct: 30,
    fixedMonthlyCost: 0,
    mpFeePct: 20,
    mpFeeFlat: 1500,
    bundleQty: 3,
    bundleDiscountPct: 10,
    items: [
      { name: 'Biji Kopi (gram)', qty: 180, unitPrice: 220 },
      { name: 'Susu UHT (ml)', qty: 1200, unitPrice: 22 },
      { name: 'Gula Aren (ml)', qty: 200, unitPrice: 45 },
      { name: 'Cup + Tutup + Sedotan', qty: 10, unitPrice: 1100 }
    ]
  };
}

function clampNum(val, min, max) {
  const n = Number(val);
  if (!Number.isFinite(n)) return min;
  return Math.min(max, Math.max(min, n));
}

function loadStore() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      const def = makeDefaultRecipe();
      return { activeId: def.id, recipes: [def] };
    }
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed.recipes) || parsed.recipes.length === 0) {
      const def = makeDefaultRecipe();
      return { activeId: def.id, recipes: [def] };
    }
    const activeExists = parsed.recipes.some((r) => r.id === parsed.activeId);
    return {
      activeId: activeExists ? parsed.activeId : parsed.recipes[0].id,
      recipes: parsed.recipes
    };
  } catch {
    const def = makeDefaultRecipe();
    return { activeId: def.id, recipes: [def] };
  }
}

let store = loadStore();
let statusTimer = null;

let lastSnapshot = null;
function captureSnapshot() {
  lastSnapshot = JSON.stringify(store);
  const btn = el('undoSnapshotBtn');
  if (btn) btn.disabled = false;
}


const el = (id) => document.getElementById(id);
const on = (id, ev, fn) => { const node = el(id); if (node) node.addEventListener(ev, fn); };

function getActiveRecipe() {
  return store.recipes.find((r) => r.id === store.activeId) || store.recipes[0];
}

function saveStore() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(store));
}

function setStatus(msg) {
  const node = el('statusText');
  if (!node) return;
  node.textContent = msg;
  clearTimeout(statusTimer);
  statusTimer = setTimeout(() => { node.textContent = ''; }, 2000);
}

function formatRp(num) {
  const rounded = Math.round(Number.isFinite(num) ? num : 0);
  return 'Rp ' + rounded.toLocaleString('id-ID');
}

function formatPct(num) {
  if (!Number.isFinite(num)) return '0.0%';
  return num.toFixed(1) + '%';
}

function escapeAttr(val) {
  return String(val ?? '')
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function isDecimalInput(input) {
  return (
    input.getAttribute('inputmode') === 'decimal' ||
    ['platformFeePct', 'wastePct', 'targetMarginPct', 'mpFeePct', 'bundleDiscountPct'].includes(input.id) ||
    input.dataset.key === 'qty'
  );
}


function attachNavPressFeedback() {
  const selector = '.topbar .nav-link, .topbar .btn-sm, .topbar .brand';
  document.addEventListener('pointerdown', (e) => {
    const item = e.target.closest(selector);
    if (!item) return;
    item.classList.remove('is-pressed');
    void item.offsetWidth;
    item.classList.add('is-pressed');
    window.setTimeout(() => item.classList.remove('is-pressed'), 220);
  });
}


function attachSmoothAnchors() {
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (reduceMotion) return;

  document.addEventListener('click', (e) => {
    const link = e.target.closest('a[href^="#"]');
    if (!link) return;
    const hash = link.getAttribute('href');
    if (!hash || hash === '#') return;
    const target = document.querySelector(hash);
    if (!target) return;

    e.preventDefault();
    const topbar = document.querySelector('.topbar');
    const offset = topbar ? topbar.getBoundingClientRect().height + 16 : 80;
    const top = target.getBoundingClientRect().top + window.scrollY - offset;

    window.scrollTo({ top: Math.max(0, top), behavior: 'smooth' });
    history.replaceState(null, '', hash);
  });
}

function attachNumberGuards() {
  document.addEventListener('beforeinput', (e) => {
    const target = e.target;
    if (!(target instanceof HTMLInputElement) || target.type !== 'number' || !e.data) return;
    const allowDecimal = isDecimalInput(target);
    const ok = allowDecimal ? /^[0-9.,]+$/.test(e.data) : /^[0-9]+$/.test(e.data);
    if (!ok) e.preventDefault();
  });

  document.addEventListener('keydown', (e) => {
    const target = e.target;
    if (!(target instanceof HTMLInputElement) || target.type !== 'number') return;
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const ctrl = ['Backspace', 'Delete', 'Tab', 'Escape', 'Enter', 'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Home', 'End'];
    if (ctrl.includes(e.key) || /^[0-9]$/.test(e.key)) return;
    if (isDecimalInput(target) && (e.key === '.' || e.key === ',')) {
      if (target.value.includes('.') || target.value.includes(',')) e.preventDefault();
      return;
    }
    e.preventDefault();
  });

  document.addEventListener('paste', (e) => {
    const target = e.target;
    if (!(target instanceof HTMLInputElement) || target.type !== 'number') return;
    const pasted = (e.clipboardData || window.clipboardData).getData('text') || '';
    const allowDecimal = isDecimalInput(target);
    const cleaned = allowDecimal ? pasted.replace(/,/g, '.').replace(/[^0-9.]/g, '') : pasted.replace(/[^0-9]/g, '');
    if (!cleaned || cleaned === '.') { e.preventDefault(); return; }
    e.preventDefault();
    target.value = allowDecimal ? cleaned.replace(/(\..*)\./g, '$1') : cleaned;
    target.dispatchEvent(new Event('input', { bubbles: true }));
  });

  document.addEventListener('blur', (e) => {
    const target = e.target;
    if (!(target instanceof HTMLInputElement) || target.type !== 'number' || target.value === '') return;
    target.value = String(clampNum(target.value, Number(target.min || 0), Number(target.max || LIMITS.moneyMax)));
  }, true);
}

function computeMetrics(r) {
  const batchYield = clampNum(r.batchYield, 1, LIMITS.batchYieldMax);
  const sellingPrice = clampNum(r.sellingPrice, 0, LIMITS.moneyMax);
  const overheadBatch = clampNum(r.overheadBatch, 0, LIMITS.moneyMax);
  const feePct = clampNum(r.platformFeePct, 0, LIMITS.feePctMax);
  const feeFlat = clampNum(r.platformFeeFlat, 0, LIMITS.moneyMax);
  const wastePct = clampNum(r.wastePct, 0, LIMITS.wasteMax);
  const targetMarginPct = clampNum(r.targetMarginPct, 0, LIMITS.targetMarginMax);
  const fixedMonthlyCost = clampNum(r.fixedMonthlyCost, 0, LIMITS.moneyMax);

  const rawMaterial = r.items.reduce((sum, it) => sum + (Number(it.qty) || 0) * (Number(it.unitPrice) || 0), 0);
  const batchMaterial = rawMaterial * (1 + wastePct / 100);
  const batchTotal = batchMaterial + overheadBatch;
  const hppBaseUnit = batchMaterial / batchYield;
  const hppTotalUnit = batchTotal / batchYield;

  const grossProfit = sellingPrice - hppBaseUnit;
  const grossMarginPct = sellingPrice > 0 ? (grossProfit / sellingPrice) * 100 : 0;

  const feePerUnit = sellingPrice * (feePct / 100) + feeFlat;
  const netProfit = sellingPrice - hppTotalUnit - feePerUnit;
  const netMarginPct = sellingPrice > 0 ? (netProfit / sellingPrice) * 100 : 0;

  const denom = 1 - targetMarginPct / 100 - feePct / 100;
  const recPrice = denom > 0 ? (hppTotalUnit + feeFlat) / denom : 0;

  const contributionUnit = sellingPrice - hppTotalUnit - feePerUnit;
  const bepUnits = fixedMonthlyCost > 0 && contributionUnit > 0 ? Math.ceil(fixedMonthlyCost / contributionUnit) : 0;

  return {
    batchYield, sellingPrice, overheadBatch, feePct, feeFlat, wastePct, targetMarginPct, fixedMonthlyCost,
    batchMaterial, batchTotal, hppBaseUnit, hppTotalUnit, grossProfit, grossMarginPct, feePerUnit,
    netProfit, netMarginPct, recPrice, bepUnits
  };
}

let lastMetrics = computeMetrics(getActiveRecipe());

function renderHome() {
  // Beranda statis: ringkasan resep dikelola di app.html
}

function renderRecipeSelect() {
  const select = el('recipeSelect');
  if (!select) return;
  select.innerHTML = '';
  store.recipes.forEach((r, i) => {
    const opt = document.createElement('option');
    opt.value = r.id;
    opt.textContent = r.productName || `Resep ${i + 1}`;
    opt.selected = r.id === store.activeId;
    select.appendChild(opt);
  });
  if (el('delRecipeBtn')) el('delRecipeBtn').disabled = store.recipes.length <= 1;
}

function renderIngredients() {
  const tbody = el('ingredientBody');
  if (!tbody) return;
  const r = getActiveRecipe();
  tbody.innerHTML = '';
  r.items.forEach((item, index) => {
    const tr = document.createElement('tr');
    const subtotal = (Number(item.qty) || 0) * (Number(item.unitPrice) || 0);
    tr.innerHTML = `
      <td><input type="text" maxlength="${LIMITS.nameMaxLen}" data-idx="${index}" data-key="name" value="${escapeAttr(item.name)}" placeholder="Nama bahan" /></td>
      <td><input type="number" min="0" max="${LIMITS.qtyMax}" step="any" inputmode="decimal" data-idx="${index}" data-key="qty" value="${item.qty}" /></td>
      <td><input type="number" min="0" max="${LIMITS.moneyMax}" step="10" inputmode="numeric" data-idx="${index}" data-key="unitPrice" value="${item.unitPrice}" /></td>
      <td class="num mono">${formatRp(subtotal)}</td>
      <td class="actions"><button type="button" class="btn btn-danger" data-remove="${index}">Hapus</button></td>
    `;
    tbody.appendChild(tr);
  });
}

function syncInputs() {
  const r = getActiveRecipe();
  ['productName', 'batchYield', 'sellingPrice', 'overheadBatch', 'platformFeePct', 'platformFeeFlat', 'wastePct', 'targetMarginPct', 'fixedMonthlyCost', 'mpFeePct', 'mpFeeFlat', 'bundleQty', 'bundleDiscountPct']
    .forEach((id) => {
      const node = el(id);
      if (node) node.value = r[id] ?? (id === 'targetMarginPct' ? 30 : 0);
    });
}

function calculate() {
  const r = getActiveRecipe();
  const m = computeMetrics(r);
  lastMetrics = m;

  if (!el('dashProductName')) return;

  el('dashProductName').textContent = r.productName || 'Produk Tanpa Nama';
  el('dashHppTotal').textContent = formatRp(m.hppTotalUnit);
  el('dashYieldNote').textContent = `${m.batchYield} porsi / batch`;
  el('dashSellingPrice').textContent = formatRp(m.sellingPrice);
  el('dashItemCount').textContent = `${r.items.length} item bahan`;

  const dg = el('dashGrossMargin');
  dg.textContent = formatPct(m.grossMarginPct);
  dg.className = 'stat-value mono ' + (m.grossProfit >= 0 ? 'positive' : 'negative');

  const dn = el('dashNetMargin');
  dn.textContent = formatPct(m.netMarginPct);
  dn.className = 'stat-value mono ' + (m.netProfit >= 0 ? 'positive' : 'negative');

  el('dashBep').textContent = m.fixedMonthlyCost > 0
    ? (m.bepUnits > 0 ? `BEP: ${m.bepUnits.toLocaleString('id-ID')} porsi` : 'BEP: belum tercapai')
    : 'BEP: tidak diatur';

  el('outHppBase').textContent = formatRp(m.hppBaseUnit);
  el('outHppTotal').textContent = formatRp(m.hppTotalUnit);
  el('outGross').textContent = `${formatRp(m.grossProfit)} (${formatPct(m.grossMarginPct)})`;
  el('outNet').textContent = `${formatRp(m.netProfit)} (${formatPct(m.netMarginPct)})`;
  el('outBatchMaterial').textContent = formatRp(m.batchMaterial);
  el('outBatchTotal').textContent = formatRp(m.batchTotal);
  el('outFeePerUnit').textContent = formatRp(m.feePerUnit);
  el('outRecLabel').textContent = `Harga Minimal (Target ${m.targetMarginPct}%)`;
  el('outRecPrice').textContent = m.recPrice > 0 ? formatRp(m.recPrice) : 'Fee/target terlalu besar';
  el('outBep').textContent = m.fixedMonthlyCost > 0
    ? (m.bepUnits > 0 ? `${m.bepUnits.toLocaleString('id-ID')} porsi / bulan` : 'Margin belum menutup biaya tetap')
    : 'Tidak diatur';

  const mpFeePct = clampNum(r.mpFeePct, 0, 95);
  const mpFeeFlat = clampNum(r.mpFeeFlat, 0, LIMITS.moneyMax);
  const mpFeeUnit = m.sellingPrice * (mpFeePct / 100) + mpFeeFlat;
  const mpNet = m.sellingPrice - m.hppTotalUnit - mpFeeUnit;
  const mpMargin = m.sellingPrice > 0 ? (mpNet / m.sellingPrice) * 100 : 0;

  if (el('outCurrentChannel')) {
    el('outCurrentChannel').textContent = `${formatRp(m.netProfit)} (${formatPct(m.netMarginPct)})`;
    el('outMpChannel').textContent = `${formatRp(mpNet)} (${formatPct(mpMargin)})`;
    const diff = m.netProfit - mpNet;
    const diffEl = el('outChannelDiff');
    diffEl.textContent = (diff >= 0 ? '+' : '') + formatRp(diff);
    diffEl.className = 'mono stat-value ' + (diff >= 0 ? 'positive' : 'negative');
  }

  const bundleQty = clampNum(r.bundleQty, 2, 1000);
  const bundleDisc = clampNum(r.bundleDiscountPct, 0, 80);
  const bundlePrice = m.sellingPrice * bundleQty * (1 - bundleDisc / 100);
  const bundleCost = m.hppTotalUnit * bundleQty + m.feePerUnit * bundleQty;
  const bundleProfit = bundlePrice - bundleCost;
  const bundleMargin = bundlePrice > 0 ? (bundleProfit / bundlePrice) * 100 : 0;
  if (el('outBundleSummary')) {
    const bEl = el('outBundleSummary');
    bEl.textContent = `${formatRp(bundlePrice)} (${formatPct(bundleMargin)})`;
    bEl.className = 'mono stat-value ' + (bundleProfit >= 0 ? 'positive' : 'negative');
  }
}

function copySummary() {
  const r = getActiveRecipe();
  const m = lastMetrics;
  const text = [
    `Ringkasan HPP: ${r.productName || 'Produk'}`,
    `- Batch: ${m.batchYield} porsi | Susut: ${m.wastePct}%`,
    `- HPP Bahan/porsi: ${formatRp(m.hppBaseUnit)}`,
    `- Total HPP/porsi: ${formatRp(m.hppTotalUnit)}`,
    `- Harga Jual: ${formatRp(m.sellingPrice)}`,
    `- Margin Kotor: ${formatPct(m.grossMarginPct)} (${formatRp(m.grossProfit)})`,
    `- Margin Bersih: ${formatPct(m.netMarginPct)} (${formatRp(m.netProfit)})`,
    `- Harga Minimal (${m.targetMarginPct}%): ${m.recPrice > 0 ? formatRp(m.recPrice) : '-'}`
  ].join('\n');
  navigator.clipboard?.writeText(text).then(() => setStatus('Tersalin'), () => setStatus('Gagal salin'));
}

function exportCsv() {
  const r = getActiveRecipe();
  const m = lastMetrics;
  const rows = [
    ['Produk', r.productName],
    ['Porsi per Batch', m.batchYield],
    ['Harga Jual', m.sellingPrice],
    ['Susut (%)', m.wastePct],
    ['HPP Bahan / Porsi', Math.round(m.hppBaseUnit)],
    ['Total HPP / Porsi', Math.round(m.hppTotalUnit)],
    ['Margin Kotor (%)', m.grossMarginPct.toFixed(1)],
    ['Margin Bersih (%)', m.netMarginPct.toFixed(1)],
    [],
    ['Bahan', 'Jumlah', 'Harga Satuan', 'Subtotal']
  ];
  r.items.forEach((it) => {
    const qty = Number(it.qty) || 0;
    const price = Number(it.unitPrice) || 0;
    rows.push([it.name, qty, price, qty * price]);
  });
  const csv = rows.map((row) => row.map((v) => `"${String(v ?? '').replace(/"/g, '""')}"`).join(',')).join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `${(r.productName || 'resep-hpp').toLowerCase().replace(/[^a-z0-9]+/g, '-')}.csv`;
  a.click();
  URL.revokeObjectURL(a.href);
  setStatus('CSV siap');
}

function exportJson() {
  const blob = new Blob([JSON.stringify(store, null, 2)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = 'kalkulator-hpp-backup.json';
  a.click();
  URL.revokeObjectURL(a.href);
  setStatus('JSON siap');
}

function importJson(file) {
  const reader = new FileReader();
  reader.onload = () => {
    try {
      const parsed = JSON.parse(String(reader.result || ''));
      if (!Array.isArray(parsed.recipes) || parsed.recipes.length === 0) { setStatus('JSON tidak valid'); return; }
      captureSnapshot();
      const normalized = parsed.recipes.map((item, idx) => {
        const base = makeDefaultRecipe(item.id || `resep-${Date.now()}-${idx}`, item.productName || `Resep ${idx + 1}`);
        return {
          ...base,
          ...item,
          items: Array.isArray(item.items) ? item.items : base.items
        };
      });
      store = { activeId: normalized.some((r) => r.id === parsed.activeId) ? parsed.activeId : normalized[0].id, recipes: normalized };
      saveStore();
      renderRecipeSelect();
      syncInputs();
      renderIngredients();
      calculate();
      setStatus('Dipulihkan');
    } catch {
      setStatus('Gagal baca JSON');
    }
  };
  reader.readAsText(file);
}

function applyTheme(theme) {
  document.documentElement.setAttribute('data-theme', theme);
  const btn = el('themeToggle');
  if (btn) {
    btn.setAttribute('aria-label', theme === 'dark' ? 'Aktifkan mode terang' : 'Aktifkan mode gelap');
    btn.setAttribute('title', theme === 'dark' ? 'Mode Terang' : 'Mode Gelap');
  }
  localStorage.setItem(THEME_KEY, theme);
}

function toggleThemeWithRipple(event) {
  const current = document.documentElement.getAttribute('data-theme');
  const next = current === 'dark' ? 'light' : 'dark';
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (!document.startViewTransition || reduceMotion) { applyTheme(next); return; }
  const rect = event.currentTarget.getBoundingClientRect();
  const x = rect.left + rect.width / 2;
  const y = rect.top + rect.height / 2;
  const maxRadius = Math.hypot(Math.max(x, window.innerWidth - x), Math.max(y, window.innerHeight - y));
  const transition = document.startViewTransition(() => applyTheme(next));
  transition.ready.then(() => {
    document.documentElement.animate(
      { clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${maxRadius}px at ${x}px ${y}px)`] },
      { duration: 420, easing: 'cubic-bezier(0.22, 1, 0.36, 1)', pseudoElement: '::view-transition-new(root)' }
    );
  });
}

const FIELD_LIMITS = {
  batchYield: [1, LIMITS.batchYieldMax],
  sellingPrice: [0, LIMITS.moneyMax],
  overheadBatch: [0, LIMITS.moneyMax],
  platformFeePct: [0, LIMITS.feePctMax],
  platformFeeFlat: [0, LIMITS.moneyMax],
  wastePct: [0, LIMITS.wasteMax],
  targetMarginPct: [0, LIMITS.targetMarginMax],
  fixedMonthlyCost: [0, LIMITS.moneyMax],
  mpFeePct: [0, 95],
  mpFeeFlat: [0, LIMITS.moneyMax],
  bundleQty: [2, 1000],
  bundleDiscountPct: [0, 80]
};

Object.keys(FIELD_LIMITS).forEach((id) => {
  on(id, 'input', (e) => {
    const r = getActiveRecipe();
    const [min, max] = FIELD_LIMITS[id];
    const clamped = clampNum(e.target.value, min, max);
    if (e.target.value !== '' && Number(e.target.value) > max) e.target.value = String(max);
    r[id] = clamped;
    saveStore();
    calculate();
  });
});

on('productName', 'input', (e) => {
  const r = getActiveRecipe();
  const trimmed = e.target.value.slice(0, LIMITS.nameMaxLen);
  if (trimmed !== e.target.value) e.target.value = trimmed;
  r.productName = trimmed;
  saveStore();
  renderRecipeSelect();
  calculate();
});

on('ingredientBody', 'input', (e) => {
  const r = getActiveRecipe();
  const idx = Number(e.target.dataset.idx);
  const key = e.target.dataset.key;
  if (Number.isNaN(idx) || !key || !r.items[idx]) return;
  if (key === 'name') {
    const trimmed = e.target.value.slice(0, LIMITS.nameMaxLen);
    if (trimmed !== e.target.value) e.target.value = trimmed;
    r.items[idx].name = trimmed;
  } else {
    const max = key === 'qty' ? LIMITS.qtyMax : LIMITS.moneyMax;
    const clamped = clampNum(e.target.value, 0, max);
    if (e.target.value !== '' && Number(e.target.value) > max) e.target.value = String(max);
    r.items[idx][key] = clamped;
  }
  saveStore();
  const row = e.target.closest('tr');
  if (row) {
    const subtotal = (Number(r.items[idx].qty) || 0) * (Number(r.items[idx].unitPrice) || 0);
    row.querySelector('.num').textContent = formatRp(subtotal);
  }
  calculate();
});

on('ingredientBody', 'click', (e) => {
  const removeIdx = e.target.dataset.remove;
  if (removeIdx === undefined) return;
  const r = getActiveRecipe();
  r.items.splice(Number(removeIdx), 1);
  saveStore();
  renderIngredients();
  calculate();
});

on('addItemBtn', 'click', () => {
  const r = getActiveRecipe();
  r.items.push({ name: '', qty: 1, unitPrice: 0 });
  saveStore();
  renderIngredients();
  calculate();
});

on('recipeSelect', 'change', (e) => {
  store.activeId = e.target.value;
  saveStore();
  syncInputs();
  renderIngredients();
  calculate();
});

on('newRecipeBtn', 'click', () => {
  const id = 'resep-' + Date.now();
  const r = makeDefaultRecipe(id, `Produk Baru ${store.recipes.length + 1}`);
  store.recipes.push(r);
  store.activeId = id;
  saveStore();
  renderRecipeSelect();
  syncInputs();
  renderIngredients();
  calculate();
  setStatus('Resep dibuat');
});

on('dupRecipeBtn', 'click', () => {
  const src = getActiveRecipe();
  const id = 'resep-' + Date.now();
  const copy = structuredClone(src);
  copy.id = id;
  copy.productName = `${src.productName || 'Resep'} (Salinan)`.slice(0, LIMITS.nameMaxLen);
  store.recipes.push(copy);
  store.activeId = id;
  saveStore();
  renderRecipeSelect();
  syncInputs();
  renderIngredients();
  calculate();
  setStatus('Diduplikat');
});

on('delRecipeBtn', 'click', () => {
  if (store.recipes.length <= 1) return;
  captureSnapshot();
  store.recipes = store.recipes.filter((r) => r.id !== store.activeId);
  store.activeId = store.recipes[0].id;
  saveStore();
  renderRecipeSelect();
  syncInputs();
  renderIngredients();
  calculate();
  setStatus('Dihapus');
});

['round500Btn', 'round1000Btn'].forEach((btnId) => {
  const step = btnId === 'round500Btn' ? 500 : 1000;
  on(btnId, 'click', () => {
    const r = getActiveRecipe();
    r.sellingPrice = clampNum(Math.round((Number(r.sellingPrice) || 0) / step) * step, 0, LIMITS.moneyMax);
    saveStore();
    syncInputs();
    calculate();
    setStatus(`Bulat ${step}`);
  });
});

on('resetBtn', 'click', () => {
  captureSnapshot();
  const r = getActiveRecipe();
  Object.assign(r, makeDefaultRecipe(r.id, r.productName));
  saveStore();
  syncInputs();
  renderIngredients();
  calculate();
  setStatus('Direset');
});

on('exportCsvBtn', 'click', exportCsv);
on('exportJsonBtn', 'click', exportJson);
on('importJsonInput', 'change', (e) => {
  const file = e.target.files?.[0];
  if (file) importJson(file);
  e.target.value = '';
});
on('copySummaryBtn', 'click', copySummary);
on('undoSnapshotBtn', 'click', () => {
  if (!lastSnapshot) return;
  store = JSON.parse(lastSnapshot);
  lastSnapshot = null;
  el('undoSnapshotBtn').disabled = true;
  saveStore();
  renderRecipeSelect();
  syncInputs();
  renderIngredients();
  calculate();
  setStatus('Snapshot dipulihkan');
});
on('printBtn', 'click', () => window.print());

on('copyCalcSummaryBtn', 'click', copySummary);
on('themeToggle', 'click', toggleThemeWithRipple);

attachNumberGuards();

attachSmoothAnchors();
attachScrollSpy();
attachNavPressFeedback();
applyTheme(localStorage.getItem(THEME_KEY) || 'light');

if (document.body.dataset.page === 'home') {
  renderHome(lastMetrics);
} else {
  renderRecipeSelect();
  syncInputs();
  renderIngredients();
  calculate();
}


function attachScrollSpy() {
  if (document.body.dataset.page !== 'home') return;
  const links = Array.from(document.querySelectorAll('.topbar .nav-link[href^="#"]'));
  const sections = links
    .map((a) => ({ link: a, el: document.querySelector(a.getAttribute('href')) }))
    .filter((item) => item.el);
  if (!sections.length || !('IntersectionObserver' in window)) return;

  const observer = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        const id = '#' + entry.target.id;
        links.forEach((a) => a.classList.toggle('active', a.getAttribute('href') === id));
      });
    },
    { rootMargin: '-25% 0px -55% 0px', threshold: 0.1 }
  );

  sections.forEach(({ el }) => observer.observe(el));
}

function attachMobileMenu() {
  const btn = el('mobileMenuBtn');
  const drawer = el('mobileDrawer');
  if (!btn || !drawer) return;
  const iconMenu = btn.querySelector('.icon-menu');
  const iconClose = btn.querySelector('.icon-close');

  function setOpen(open) {
    drawer.classList.toggle('open', open);
    btn.setAttribute('aria-expanded', String(open));
    btn.setAttribute('aria-label', open ? 'Tutup menu' : 'Buka menu');
    if (iconMenu) iconMenu.style.display = open ? 'none' : 'block';
    if (iconClose) iconClose.style.display = open ? 'block' : 'none';
  }

  btn.addEventListener('click', () => setOpen(!drawer.classList.contains('open')));
  drawer.querySelectorAll('a').forEach((a) => a.addEventListener('click', () => setOpen(false)));
  window.addEventListener('resize', () => {
    if (window.innerWidth > 640) setOpen(false);
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') setOpen(false);
  });
}
attachMobileMenu();

/* === CSV IMPORT HANDLER === */
function parseCsvLine(line, delimiter) {
  const cells = [];
  let cur = "";
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === "\"") {
      if (inQuotes && line[i + 1] === "\"") {
        cur += "\"";
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === delimiter && !inQuotes) {
      cells.push(cur.trim());
      cur = "";
    } else {
      cur += ch;
    }
  }
  cells.push(cur.trim());
  return cells;
}

function importCsv(file) {
  const nameLower = (file.name || "").toLowerCase();
  if (!nameLower.endsWith(".csv") && file.type && !file.type.includes("csv")) {
    setStatus("Harus file .csv");
    return;
  }
  const reader = new FileReader();
  reader.onload = () => {
    const raw = String(reader.result || "").replace(/^\uFEFF/, "");
    const lines = raw.split(/\r?\n/).map((l) => l.trim());
    const nonEmpty = lines.filter((l) => l.length > 0);
    if (nonEmpty.length === 0) {
      setStatus("CSV kosong");
      return;
    }
    const sample = nonEmpty.slice(0, 5).join(" ");
    const delim = (sample.split(";").length > sample.split(",").length) ? ";" : ",";
    const rows = nonEmpty.map((l) => parseCsvLine(l, delim));
    const meta = {};
    let itemStart = -1;
    for (let i = 0; i < rows.length; i++) {
      const c0 = (rows[i][0] || "").toLowerCase();
      if (c0 === "bahan" || c0 === "nama bahan") {
        itemStart = i + 1;
        break;
      }
    }
    const parseNum = (v) => {
      const s = String(v || "").replace(/[^0-9.,-]/g, "").replace(/,/g, ".");
      const n = Number(s);
      return Number.isFinite(n) ? n : 0;
    };
    if (itemStart > 0) {
      for (let i = 0; i < itemStart - 1; i++) {
        const k = (rows[i][0] || "").toLowerCase();
        const v = rows[i][1];
        if (k === "produk" && v) meta.productName = v.slice(0, LIMITS.nameMaxLen);
        if (k === "porsi per batch") meta.batchYield = clampNum(parseNum(v), 1, LIMITS.batchYieldMax);
        if (k === "harga jual") meta.sellingPrice = clampNum(parseNum(v), 0, LIMITS.moneyMax);
        if (k === "susut (%)") meta.wastePct = clampNum(parseNum(v), 0, LIMITS.wasteMax);
      }
    } else {
      itemStart = 0;
    }
    const items = [];
    for (let i = itemStart; i < rows.length; i++) {
      const row = rows[i];
      if (row.length < 3 || !row[0]) continue;
      items.push({
        name: row[0].slice(0, LIMITS.nameMaxLen),
        qty: clampNum(parseNum(row[1]), 0, LIMITS.qtyMax),
        unitPrice: clampNum(parseNum(row[2]), 0, LIMITS.moneyMax)
      });
    }
    if (items.length === 0) {
      setStatus("Format CSV tidak sesuai");
      return;
    }
    captureSnapshot();
    const r = getActiveRecipe();
    Object.assign(r, meta);
    r.items = items;
    saveStore();
    renderRecipeSelect();
    syncInputs();
    renderIngredients();
    calculate();
    setStatus("CSV diimpor (" + items.length + " bahan)");
  };
  reader.onerror = () => setStatus("Gagal baca CSV");
  reader.readAsText(file, "UTF-8");
}

on("importCsvInput", "change", (e) => {
  const file = e.target.files && e.target.files[0];
  if (file) importCsv(file);
  e.target.value = "";
});

(function attachCsvInfoModal() {
  function setOpen(open) {
    const modal = el("csvFormatModal");
    const btn = el("csvFormatInfoBtn");
    if (!modal) return;
    modal.hidden = !open;
    if (btn) btn.setAttribute("aria-expanded", String(open));
    document.body.style.overflow = open ? "hidden" : "";
  }
  document.addEventListener("click", (e) => {
    const target = e.target;
    if (!(target instanceof Element)) return;
    if (target.closest("#csvFormatInfoBtn")) {
      e.preventDefault();
      const modal = el("csvFormatModal");
      if (modal) setOpen(modal.hidden);
      return;
    }
    if (target.closest("#csvFormatCloseBtn") || target.closest("#csvModalOkBtn")) {
      setOpen(false);
      return;
    }
    if (target.id === "csvFormatModal") {
      setOpen(false);
    }
  });
  document.addEventListener("keydown", (e) => {
    const modal = el("csvFormatModal");
    if (e.key === "Escape" && modal && !modal.hidden) setOpen(false);
  });
})();
