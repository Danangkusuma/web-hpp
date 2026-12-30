/* === HPP & MARGIN UMKM === */
(function () {
  "use strict";

  const STORAGE_KEY = "hpp_umkm_store_v2";
  const THEME_KEY = "hpp_theme";
  const LIMITS = {
    nameMaxLen: 60,
    batchYieldMax: 100000,
    moneyMax: 1000000000,
    qtyMax: 100000,
    wasteMax: 95,
    pctMax: 90
  };

  const PRESETS = {
    kopi: {
      id: "preset-kopi",
      productName: "Es Kopi Susu 250ml",
      batchYield: 1,
      sellingPrice: 18000,
      wastePct: 3,
      targetMarginPct: 45,
      fixedMonthlyCost: 2500000,
      qrisFeePct: 0.7,
      mpFeePct: 20,
      mpExtraCost: 1000,
      bundleQty: 2,
      bundleDiscountPct: 10,
      items: [
        { name: "Espresso 30ml", qty: 1, unitPrice: 2800 },
        { name: "Susu UHT 120ml", qty: 1, unitPrice: 2400 },
        { name: "Gula Aren 25ml", qty: 1, unitPrice: 900 },
        { name: "Es Batu", qty: 1, unitPrice: 500 },
        { name: "Cup, Tutup & Sedotan", qty: 1, unitPrice: 1200 }
      ]
    },
    nasi: {
      id: "preset-nasi",
      productName: "Nasi Box Ayam Bakar",
      batchYield: 10,
      sellingPrice: 28000,
      wastePct: 5,
      targetMarginPct: 35,
      fixedMonthlyCost: 3000000,
      qrisFeePct: 0.7,
      mpFeePct: 18,
      mpExtraCost: 1500,
      bundleQty: 5,
      bundleDiscountPct: 5,
      items: [
        { name: "Beras", qty: 1, unitPrice: 15000 },
        { name: "Ayam 10 potong", qty: 10, unitPrice: 8500 },
        { name: "Bumbu & Kecap", qty: 1, unitPrice: 18000 },
        { name: "Lalapan & Sambal", qty: 10, unitPrice: 2000 },
        { name: "Box & Sendok", qty: 10, unitPrice: 2200 }
      ]
    },
    online: {
      id: "preset-online",
      productName: "Kaos Polos Cotton",
      batchYield: 1,
      sellingPrice: 79000,
      wastePct: 1,
      targetMarginPct: 35,
      fixedMonthlyCost: 1500000,
      qrisFeePct: 0.7,
      mpFeePct: 12,
      mpExtraCost: 2500,
      bundleQty: 2,
      bundleDiscountPct: 8,
      items: [
        { name: "Kaos Polos Mentah", qty: 1, unitPrice: 36000 },
        { name: "Hangtag & Label", qty: 1, unitPrice: 2000 },
        { name: "Plastik Polymailer", qty: 1, unitPrice: 1500 }
      ]
    }
  };

  let store = null;
  let lastSnapshot = null;

  const el = (id) => document.getElementById(id);
  const on = (id, evt, fn) => {
    const node = el(id);
    if (node) node.addEventListener(evt, fn);
  };

  function clampNum(v, min, max) {
    const n = Number(v);
    if (!Number.isFinite(n)) return min;
    return Math.min(max, Math.max(min, n));
  }

  function parseMoney(v) {
    const s = String(v ?? "").replace(/[^0-9]/g, "");
    return s ? Number(s) : 0;
  }
  function formatMoneyInput(v) {
    const n = parseMoney(v);
    return n > 0 ? n.toLocaleString("id-ID") : (String(v ?? "").trim() === "0" ? "0" : "");
  }

  function formatRp(n) {
    const val = Math.round(Number(n) || 0);
    return (val < 0 ? "-Rp" : "Rp") + Math.abs(val).toLocaleString("id-ID");
  }

  function formatPct(n) {
    return (Number.isFinite(n) ? n : 0).toFixed(1).replace(".", ",") + "%";
  }

  function clone(obj) {
    return JSON.parse(JSON.stringify(obj));
  }

  function makeRecipeFromPreset(key) {
    const base = PRESETS[key] || PRESETS.kopi;
    const copy = clone(base);
    copy.id = "r-" + Date.now() + "-" + Math.floor(Math.random() * 1000);
    return copy;
  }

  function loadStore() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && Array.isArray(parsed.recipes) && parsed.recipes.length > 0) {
          return parsed;
        }
      }
    } catch (e) {}
    const initial = makeRecipeFromPreset("kopi");
    return { activeId: initial.id, recipes: [initial] };
  }

  function saveStore() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(store));
      setStatus("Tersimpan");
    } catch (e) {
      setStatus("Gagal simpan lokal");
    }
  }

  function setStatus(msg) {
    const node = el("statusText");
    if (node) node.textContent = msg;
  }

  function getActiveRecipe() {
    let found = store.recipes.find((r) => r.id === store.activeId);
    if (!found) {
      found = store.recipes[0];
      store.activeId = found.id;
    }
    return found;
  }

  function captureSnapshot() {
    lastSnapshot = clone(store);
    const btn = el("undoSnapshotBtn");
    if (btn) btn.disabled = false;
  }

  function computeMetrics(r) {
    const rawBatch = (r.items || []).reduce((sum, it) => sum + (Number(it.qty) || 0) * (Number(it.unitPrice) || 0), 0);
    const wastePct = clampNum(r.wastePct, 0, LIMITS.wasteMax);
    const effectiveBatch = rawBatch * (1 + wastePct / 100);
    const batchYield = Math.max(1, clampNum(r.batchYield, 1, LIMITS.batchYieldMax));
    const hpp = effectiveBatch / batchYield;
    const price = clampNum(r.sellingPrice, 0, LIMITS.moneyMax);
    const grossProfit = price - hpp;
    const grossMargin = price > 0 ? (grossProfit / price) * 100 : 0;
    const markup = hpp > 0 ? (grossProfit / hpp) * 100 : 0;

    const qrisFeePct = clampNum(r.qrisFeePct, 0, 50);
    const qrisNetPrice = price * (1 - qrisFeePct / 100);
    const netProfit = qrisNetPrice - hpp;
    const netMargin = price > 0 ? (netProfit / price) * 100 : 0;

    const mpFeePct = clampNum(r.mpFeePct, 0, 80);
    const mpExtra = clampNum(r.mpExtraCost, 0, LIMITS.moneyMax);
    const mpProfit = price * (1 - mpFeePct / 100) - mpExtra - hpp;
    const mpMargin = price > 0 ? (mpProfit / price) * 100 : 0;

    const targetMargin = clampNum(r.targetMarginPct, 0, LIMITS.pctMax);
    const denom = 1 - targetMargin / 100 - qrisFeePct / 100;
    const recommendedPrice = denom > 0.01 ? hpp / denom : 0;

    const fixed = clampNum(r.fixedMonthlyCost, 0, LIMITS.moneyMax);
    const bepUnits = netProfit > 0 ? Math.ceil(fixed / netProfit) : 0;
    const bepRevenue = bepUnits * price;

    const bQty = Math.max(1, clampNum(r.bundleQty, 1, 50));
    const bDisc = clampNum(r.bundleDiscountPct, 0, 90);
    const bundlePrice = price * bQty * (1 - bDisc / 100);
    const bundleProfit = bundlePrice * (1 - qrisFeePct / 100) - hpp * bQty;

    return {
      rawBatch, effectiveBatch, hpp, price,
      grossProfit, grossMargin, markup,
      netProfit, netMargin,
      mpProfit, mpMargin,
      recommendedPrice, bepUnits, bepRevenue,
      bundlePrice, bundleProfit, bQty, bDisc, wastePct
    };
  }

  /* === THEME & MOBILE NAV === */
  function initThemeAndNav() {
    on("themeToggle", "click", () => {
      const next = document.documentElement.getAttribute("data-theme") === "dark" ? "light" : "dark";
      document.documentElement.setAttribute("data-theme", next);
      try { localStorage.setItem(THEME_KEY, next); } catch (e) {}
    });

    const menuBtn = el("menuToggle");
    const drawer = el("mobileDrawer");
    if (menuBtn && drawer) {
      menuBtn.addEventListener("click", () => {
        const open = drawer.hidden;
        drawer.hidden = !open;
        menuBtn.setAttribute("aria-expanded", String(open));
      });
      drawer.querySelectorAll("a").forEach((a) => {
        a.addEventListener("click", () => {
          drawer.hidden = true;
          menuBtn.setAttribute("aria-expanded", "false");
        });
      });
    }
  }

  /* === RENDERING === */
  function renderRecipeSelect() {
    const sel = el("recipeSelect");
    if (!sel) return;
    sel.innerHTML = "";
    store.recipes.forEach((r) => {
      const opt = document.createElement("option");
      opt.value = r.id;
      opt.textContent = r.productName || "Tanpa Nama";
      if (r.id === store.activeId) opt.selected = true;
      sel.appendChild(opt);
    });
    const delBtn = el("deleteRecipeBtn");
    if (delBtn) delBtn.disabled = store.recipes.length <= 1;
  }

  function syncInputs() {
    const r = getActiveRecipe();
    const map = [
      "productName", "batchYield", "sellingPrice", "wastePct",
      "targetMarginPct", "fixedMonthlyCost", "qrisFeePct",
      "mpFeePct", "mpExtraCost", "bundleQty", "bundleDiscountPct"
    ];
    map.forEach((k) => {
      const node = el(k);
      if (node) {
        node.value = node.hasAttribute("data-money") ? formatMoneyInput(r[k]) : (r[k] ?? "");
      }
    });
  }

  function renderIngredients() {
    const tbody = el("ingredientsBody");
    if (!tbody) return;
    const r = getActiveRecipe();
    tbody.innerHTML = "";
    r.items.forEach((it, idx) => {
      const tr = document.createElement("tr");
      const sub = (Number(it.qty) || 0) * (Number(it.unitPrice) || 0);
      tr.innerHTML =
        '<td><input type="text" maxlength="60" data-field="name" data-idx="' + idx + '" value="' + escapeAttr(it.name) + '" placeholder="Nama bahan" /></td>' +
        '<td class="num"><input type="number" min="0" step="any" inputmode="decimal" data-field="qty" data-idx="' + idx + '" value="' + (it.qty ?? 0) + '" /></td>' +
        '<td class="num"><input type="text" inputmode="numeric" data-money="1" data-field="unitPrice" data-idx="' + idx + '" value="' + formatMoneyInput(it.unitPrice ?? 0) + '" /></td>' +
        '<td class="num mono" data-sub="' + idx + '">' + formatRp(sub) + '</td>' +
        '<td class="no-print"><button type="button" class="row-del-btn" data-del="' + idx + '" aria-label="Hapus baris">&times;</button></td>';
      tbody.appendChild(tr);
    });
  }

  function escapeAttr(s) {
    return String(s || "").replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");
  }

  function renderCompareTable() {
    const tbody = el("compareBody");
    if (!tbody) return;
    tbody.innerHTML = "";
    store.recipes.forEach((r) => {
      const m = computeMetrics(r);
      const tr = document.createElement("tr");
      tr.className = "compare-row" + (r.id === store.activeId ? " is-active" : "");
      const mClass = m.netProfit < 0 ? "negative" : "positive";
      tr.innerHTML =
        '<td>' + escapeAttr(r.productName || "Tanpa Nama") + '</td>' +
        '<td class="num mono">' + formatRp(m.hpp) + '</td>' +
        '<td class="num mono">' + formatRp(m.price) + '</td>' +
        '<td class="num mono ' + mClass + '">' + formatPct(m.netMargin) + '</td>';
      tr.addEventListener("click", () => {
        store.activeId = r.id;
        saveStore();
        renderAll();
      });
      tbody.appendChild(tr);
    });
  }

  function buildSummaryText(r, m) {
    return [
      "Ringkasan HPP: " + (r.productName || "Tanpa Nama"),
      "HPP/porsi (termasuk susut " + m.wastePct + "%): " + formatRp(m.hpp),
      "Harga jual: " + formatRp(m.price),
      "Laba bersih (QRIS): " + formatRp(m.netProfit) + " (" + formatPct(m.netMargin) + ")",
      "Laba Marketplace: " + formatRp(m.mpProfit) + " (" + formatPct(m.mpMargin) + ")",
      "Harga min. target margin: " + formatRp(m.recommendedPrice),
      "BEP bulanan: " + (m.netProfit > 0 ? m.bepUnits + " porsi (" + formatRp(m.bepRevenue) + ")" : "Belum impas (laba minus)")
    ].join("\n");
  }

  function calculate() {
    const r = getActiveRecipe();
    const m = computeMetrics(r);

    const set = (id, text, cls) => {
      const n = el(id);
      if (!n) return;
      n.textContent = text;
      if (cls !== undefined) n.className = cls;
    };

    set("rawBatchTotal", formatRp(m.rawBatch));
    set("effectiveBatchTotal", formatRp(m.effectiveBatch));
    set("hppPerUnit", formatRp(m.hpp));
    set("sumSellingPrice", formatRp(m.price));
    set("summaryProductBadge", r.productName || "Produk");
    set("grossProfit", formatRp(m.grossProfit) + " (" + formatPct(m.grossMargin) + ")", "mono " + (m.grossProfit < 0 ? "negative" : ""));
    set("netProfit", formatRp(m.netProfit) + " (" + formatPct(m.netMargin) + ")", "mono " + (m.netProfit < 0 ? "negative" : "positive"));
    set("markupPct", formatPct(m.markup));
    set("recommendedPrice", formatRp(m.recommendedPrice));
    set("bepUnits", m.netProfit > 0 ? m.bepUnits + " porsi" : "Rugi");
    set("bepRevenue", m.netProfit > 0 ? formatRp(m.bepRevenue) : "-");

    set("qrisProfit", formatRp(m.netProfit), "mono " + (m.netProfit < 0 ? "negative" : "positive"));
    set("qrisMargin", formatPct(m.netMargin));
    set("mpProfit", formatRp(m.mpProfit), "mono " + (m.mpProfit < 0 ? "negative" : "positive"));
    set("mpMargin", formatPct(m.mpMargin));
    set("bundlePrice", formatRp(m.bundlePrice));
    set("bundleProfit", "Laba " + formatRp(m.bundleProfit), "muted mono " + (m.bundleProfit < 0 ? "negative" : ""));

    const warn = el("warningBanner");
    if (warn) {
      const msgs = [];
      if (m.price > 0 && m.netProfit < 0) msgs.push("Harga jual di bawah HPP + fee QRIS (rugi " + formatRp(Math.abs(m.netProfit)) + "/porsi).");
      if (m.price > 0 && m.mpProfit < 0) msgs.push("Penjualan di Marketplace minus " + formatRp(Math.abs(m.mpProfit)) + "/porsi.");
      if (m.wastePct >= 40) msgs.push("Susut bahan " + m.wastePct + "% cukup tinggi, cek lagi angkanya.");
      if (msgs.length > 0) {
        warn.textContent = msgs.join(" ");
        warn.hidden = false;
      } else {
        warn.hidden = true;
      }
    }

    const waBtn = el("waShareBtn");
    if (waBtn) {
      waBtn.href = "https://wa.me/?text=" + encodeURIComponent(buildSummaryText(r, m));
    }

    renderCompareTable();
  }

  function renderAll() {
    renderRecipeSelect();
    syncInputs();
    renderIngredients();
    calculate();
  }

  /* === CONVERTER === */
  function calcConverter() {
    const buy = clampNum(el("convBuyPrice") ? parseMoney(el("convBuyPrice").value) : 0, 0, LIMITS.moneyMax);
    const pack = clampNum(el("convPackSize") ? el("convPackSize").value : 0, 0, LIMITS.qtyMax);
    const use = clampNum(el("convUseQty") ? el("convUseQty").value : 0, 0, LIMITS.qtyMax);
    const res = pack > 0 ? (buy / pack) * use : 0;
    const node = el("convResult");
    if (node) node.textContent = "Hasil: " + formatRp(res);
    return Math.round(res);
  }

  /* === CSV EXPORT & IMPORT === */
  function csvCell(v) {
    const s = String(v ?? "");
    return /[",;\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
  }

  function exportCsv() {
    const r = getActiveRecipe();
    const lines = [
      ["Produk", r.productName].map(csvCell).join(","),
      ["Porsi per Batch", r.batchYield].join(","),
      ["Harga Jual", r.sellingPrice].join(","),
      ["Susut (%)", r.wastePct].join(","),
      "",
      ["Bahan", "Jumlah", "Harga Satuan", "Subtotal"].join(",")
    ];
    r.items.forEach((it) => {
      const sub = (Number(it.qty) || 0) * (Number(it.unitPrice) || 0);
      lines.push([it.name, it.qty, it.unitPrice, sub].map(csvCell).join(","));
    });
    downloadFile(
      (r.productName || "hpp").toLowerCase().replace(/[^a-z0-9]+/g, "-") + ".csv",
      lines.join("\n"),
      "text/csv;charset=utf-8"
    );
    setStatus("CSV diekspor");
  }

  function parseCsvLine(line, delimiter) {
    const cells = [];
    let cur = "";
    let inQuotes = false;
    for (let i = 0; i < line.length; i++) {
      const ch = line[i];
      if (ch === '"') {
        if (inQuotes && line[i + 1] === '"') {
          cur += '"';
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
    const reader = new FileReader();
    reader.onload = () => {
      const raw = String(reader.result || "").replace(/^\uFEFF/, "");
      const nonEmpty = raw.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
      if (nonEmpty.length === 0) {
        setStatus("CSV kosong");
        return;
      }
      const sample = nonEmpty.slice(0, 5).join(" ");
      const delim = sample.split(";").length > sample.split(",").length ? ";" : ",";
      const rows = nonEmpty.map((l) => parseCsvLine(l, delim));
      const parseNum = (v) => {
        const s = String(v || "").replace(/[^0-9.,-]/g, "").replace(/,/g, ".");
        const n = Number(s);
        return Number.isFinite(n) ? n : 0;
      };
      let itemStart = -1;
      for (let i = 0; i < rows.length; i++) {
        const c0 = (rows[i][0] || "").toLowerCase();
        if (c0 === "bahan" || c0 === "nama bahan") {
          itemStart = i + 1;
          break;
        }
      }
      const meta = {};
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
      renderAll();
      setStatus("CSV diimpor (" + items.length + " bahan)");
    };
    reader.readAsText(file, "UTF-8");
  }

  function downloadFile(filename, content, mime) {
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  }

  /* === WORKSPACE INIT === */
  function initWorkspace() {
    store = loadStore();

    const params = new URLSearchParams(window.location.search);
    const presetParam = params.get("preset");
    if (presetParam && PRESETS[presetParam]) {
      const p = makeRecipeFromPreset(presetParam);
      store.recipes.unshift(p);
      store.activeId = p.id;
      saveStore();
      window.history.replaceState({}, "", "app.html");
    }

    renderAll();

    on("recipeSelect", "change", (e) => {
      store.activeId = e.target.value;
      saveStore();
      renderAll();
    });

    on("addRecipeBtn", "click", () => {
      const nr = {
        id: "r-" + Date.now(),
        productName: "Resep Baru " + (store.recipes.length + 1),
        batchYield: 1,
        sellingPrice: 15000,
        wastePct: 2,
        targetMarginPct: 40,
        fixedMonthlyCost: 1000000,
        qrisFeePct: 0.7,
        mpFeePct: 15,
        mpExtraCost: 1000,
        bundleQty: 2,
        bundleDiscountPct: 5,
        items: [{ name: "Bahan Utama", qty: 1, unitPrice: 5000 }]
      };
      store.recipes.push(nr);
      store.activeId = nr.id;
      saveStore();
      renderAll();
      setStatus("Resep baru dibuat");
    });

    on("duplicateRecipeBtn", "click", () => {
      const copy = clone(getActiveRecipe());
      copy.id = "r-" + Date.now();
      copy.productName = (copy.productName || "Resep") + " (Salinan)";
      store.recipes.push(copy);
      store.activeId = copy.id;
      saveStore();
      renderAll();
      setStatus("Resep diduplikasi");
    });

    on("deleteRecipeBtn", "click", () => {
      if (store.recipes.length <= 1) return;
      captureSnapshot();
      store.recipes = store.recipes.filter((r) => r.id !== store.activeId);
      store.activeId = store.recipes[0].id;
      saveStore();
      renderAll();
      setStatus("Resep dihapus (bisa batal 1x)");
    });

    on("undoSnapshotBtn", "click", () => {
      if (!lastSnapshot) return;
      store = lastSnapshot;
      lastSnapshot = null;
      const btn = el("undoSnapshotBtn");
      if (btn) btn.disabled = true;
      saveStore();
      renderAll();
      setStatus("Perubahan dibatalkan");
    });

    on("resetBtn", "click", () => {
      captureSnapshot();
      const fresh = makeRecipeFromPreset("kopi");
      store = { activeId: fresh.id, recipes: [fresh] };
      saveStore();
      renderAll();
      setStatus("Data direset (bisa batal 1x)");
    });

    document.querySelectorAll("[data-preset]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const key = btn.getAttribute("data-preset");
        if (!PRESETS[key]) return;
        const p = makeRecipeFromPreset(key);
        store.recipes.push(p);
        store.activeId = p.id;
        saveStore();
        renderAll();
        setStatus("Contoh dimuat");
      });
    });

    const fieldKeys = [
      "productName", "batchYield", "sellingPrice", "wastePct",
      "targetMarginPct", "fixedMonthlyCost", "qrisFeePct",
      "mpFeePct", "mpExtraCost", "bundleQty", "bundleDiscountPct"
    ];
    fieldKeys.forEach((k) => {
      on(k, "input", (e) => {
        const r = getActiveRecipe();
        if (k === "productName") {
          r[k] = e.target.value.slice(0, LIMITS.nameMaxLen);
          renderRecipeSelect();
        } else if (e.target.hasAttribute("data-money")) {
          r[k] = parseMoney(e.target.value);
        } else {
          r[k] = Number(e.target.value) || 0;
        }
        saveStore();
        calculate();
      });
    });

    on("addItemBtn", "click", () => {
      getActiveRecipe().items.push({ name: "Bahan Baru", qty: 1, unitPrice: 0 });
      saveStore();
      renderIngredients();
      calculate();
    });

    const tbody = el("ingredientsBody");
    if (tbody) {
      tbody.addEventListener("input", (e) => {
        const t = e.target;
        const idx = Number(t.getAttribute("data-idx"));
        const field = t.getAttribute("data-field");
        if (!Number.isInteger(idx) || !field) return;
        const r = getActiveRecipe();
        if (!r.items[idx]) return;
        r.items[idx][field] = field === "name" ? t.value.slice(0, LIMITS.nameMaxLen) : (field === "unitPrice" ? parseMoney(t.value) : (Number(t.value) || 0));
        const subCell = tbody.querySelector("[data-sub=\"" + idx + "\"]");
        if (subCell) {
          subCell.textContent = formatRp((Number(r.items[idx].qty) || 0) * (Number(r.items[idx].unitPrice) || 0));
        }
        saveStore();
        calculate();
      });
      tbody.addEventListener("click", (e) => {
        const btn = e.target.closest("[data-del]");
        if (!btn) return;
        const idx = Number(btn.getAttribute("data-del"));
        const r = getActiveRecipe();
        if (r.items.length <= 1) {
          r.items[0] = { name: "", qty: 0, unitPrice: 0 };
        } else {
          r.items.splice(idx, 1);
        }
        saveStore();
        renderIngredients();
        calculate();
      });
    }

    ["convBuyPrice", "convPackSize", "convUseQty"].forEach((id) => on(id, "input", calcConverter));
    on("convAddBtn", "click", () => {
      const cost = calcConverter();
      const name = (el("convName").value || "Bahan Konversi").trim();
      const use = el("convUseQty").value || 0;
      const unit = el("convUnit").value || "";
      getActiveRecipe().items.push({
        name: (name + " (" + use + " " + unit + ")").slice(0, LIMITS.nameMaxLen),
        qty: 1,
        unitPrice: cost
      });
      saveStore();
      renderIngredients();
      calculate();
      setStatus("Hasil konversi ditambahkan");
    });

    on("round500Btn", "click", () => {
      const r = getActiveRecipe();
      r.sellingPrice = Math.ceil((Number(r.sellingPrice) || 0) / 500) * 500;
      saveStore();
      syncInputs();
      calculate();
    });
    on("round1000Btn", "click", () => {
      const r = getActiveRecipe();
      r.sellingPrice = Math.ceil((Number(r.sellingPrice) || 0) / 1000) * 1000;
      saveStore();
      syncInputs();
      calculate();
    });
    on("useRecommendedBtn", "click", () => {
      const r = getActiveRecipe();
      const m = computeMetrics(r);
      if (m.recommendedPrice > 0) {
        r.sellingPrice = Math.ceil(m.recommendedPrice / 500) * 500;
        saveStore();
        syncInputs();
        calculate();
      }
    });

    on("copySummaryBtn", "click", () => {
      const r = getActiveRecipe();
      const text = buildSummaryText(r, computeMetrics(r));
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).then(() => setStatus("Ringkasan disalin")).catch(() => setStatus("Gagal salin"));
      }
    });

    on("printBtn", "click", () => window.print());
    on("exportCsvBtn", "click", exportCsv);
    on("importCsvInput", "change", (e) => {
      const file = e.target.files && e.target.files[0];
      if (file) importCsv(file);
      e.target.value = "";
    });

    on("exportJsonBtn", "click", () => {
      downloadFile("backup-hpp-umkm.json", JSON.stringify(store, null, 2), "application/json");
      setStatus("JSON disimpan");
    });
    on("importJsonInput", "change", (e) => {
      const file = e.target.files && e.target.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        try {
          const parsed = JSON.parse(String(reader.result || "{}"));
          if (!parsed || !Array.isArray(parsed.recipes) || parsed.recipes.length === 0) {
            setStatus("JSON tidak valid");
            return;
          }
          captureSnapshot();
          store = parsed;
          saveStore();
          renderAll();
          setStatus("JSON dibuka");
        } catch (err) {
          setStatus("Gagal baca JSON");
        }
      };
      reader.readAsText(file, "UTF-8");
      e.target.value = "";
    });

    /* Modal CSV */
    function setModalOpen(open) {
      const modal = el("csvFormatModal");
      const btn = el("csvFormatInfoBtn");
      if (!modal) return;
      modal.hidden = !open;
      if (btn) btn.setAttribute("aria-expanded", String(open));
      document.body.style.overflow = open ? "hidden" : "";
    }

    document.addEventListener("click", (e) => {
      const t = e.target;
      if (!(t instanceof Element)) return;
      if (t.closest("#csvFormatInfoBtn")) {
        e.preventDefault();
        const modal = el("csvFormatModal");
        if (modal) setModalOpen(modal.hidden);
        return;
      }
      if (t.closest("#csvFormatCloseBtn") || t.closest("#csvModalOkBtn") || t.id === "csvFormatModal") {
        setModalOpen(false);
      }
    });

    document.addEventListener("keydown", (e) => {
      const modal = el("csvFormatModal");
      if (e.key === "Escape" && modal && !modal.hidden) setModalOpen(false);
    });
  }

  initThemeAndNav();
  if (document.body.getAttribute("data-page") === "workspace") {
    initWorkspace();
  }
})();

/* === NUMBER INPUT GUARD & MAXLENGTH === */
(function attachNumberGuards() {
  function getRule(input) {
    const id = input.id || "";
    const field = input.getAttribute("data-field") || "";
    if (["wastePct", "targetMarginPct", "qrisFeePct", "mpFeePct", "bundleDiscountPct"].includes(id)) {
      return { maxLen: 5, allowDecimal: true };
    }
    if (["batchYield", "bundleQty"].includes(id)) {
      return { maxLen: 6, allowDecimal: false };
    }
    if (["convPackSize", "convUseQty"].includes(id) || field === "qty") {
      return { maxLen: 8, allowDecimal: true };
    }
    if (["sellingPrice", "fixedMonthlyCost", "mpExtraCost", "convBuyPrice"].includes(id) || field === "unitPrice") {
      return { maxLen: 12, allowDecimal: false };
    }
    return { maxLen: 10, allowDecimal: true };
  }

  function sanitizeValue(raw, rule) {
    let s = String(raw || "").replace(/,/g, ".");
    if (rule.allowDecimal) {
      s = s.replace(/[^0-9.]/g, "");
      const dot = s.indexOf(".");
      if (dot !== -1) {
        s = s.slice(0, dot + 1) + s.slice(dot + 1).replace(/\./g, "");
      }
    } else {
      s = s.replace(/[^0-9]/g, "");
    }
    return s.slice(0, rule.maxLen);
  }

  document.addEventListener("keydown", (e) => {
    const t = e.target;
    if (!(t instanceof HTMLInputElement) || t.type !== "number") return;
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const nav = ["Backspace", "Delete", "ArrowLeft", "ArrowRight", "Tab", "Home", "End", "Enter"];
    if (nav.includes(e.key)) return;
    const rule = getRule(t);
    if (["e", "E", "+", "-"].includes(e.key)) {
      e.preventDefault();
      return;
    }
    if ((e.key === "." || e.key === ",") && (!rule.allowDecimal || t.value.includes("."))) {
      e.preventDefault();
      return;
    }
    if (!/^[0-9.,]$/.test(e.key)) {
      e.preventDefault();
      return;
    }
    if (t.value.length >= rule.maxLen) {
      e.preventDefault();
    }
  }, true);

  document.addEventListener("paste", (e) => {
    const t = e.target;
    if (!(t instanceof HTMLInputElement) || t.type !== "number") return;
    const text = (e.clipboardData || window.clipboardData).getData("text");
    const rule = getRule(t);
    const clean = sanitizeValue(text, rule);
    e.preventDefault();
    if (clean === "") return;
    t.value = clean;
    t.dispatchEvent(new Event("input", { bubbles: true }));
  }, true);

  document.addEventListener("input", (e) => {
    const t = e.target;
    if (!(t instanceof HTMLInputElement) || t.type !== "number") return;
    const rule = getRule(t);
    const clean = sanitizeValue(t.value, rule);
    if (t.value !== clean) {
      t.value = clean;
    }
  }, true);
})();

/* === MONEY THOUSAND FORMATTER === */
(function attachMoneyFormatter() {
  const MAX_DIGITS = 12;
  function applyFormat(input) {
    const digits = String(input.value || "").replace(/[^0-9]/g, "").slice(0, MAX_DIGITS);
    if (!digits) {
      input.value = "";
      return;
    }
    const formatted = Number(digits).toLocaleString("id-ID");
    if (input.value !== formatted) {
      input.value = formatted;
    }
  }
  document.addEventListener("keydown", (e) => {
    const t = e.target;
    if (!(t instanceof HTMLInputElement) || !t.hasAttribute("data-money")) return;
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const nav = ["Backspace", "Delete", "ArrowLeft", "ArrowRight", "Tab", "Home", "End", "Enter"];
    if (nav.includes(e.key)) return;
    if (!/^[0-9]$/.test(e.key)) {
      e.preventDefault();
      return;
    }
    const curDigits = t.value.replace(/[^0-9]/g, "");
    if (curDigits.length >= MAX_DIGITS && t.selectionStart === t.selectionEnd) {
      e.preventDefault();
    }
  }, true);
  document.addEventListener("paste", (e) => {
    const t = e.target;
    if (!(t instanceof HTMLInputElement) || !t.hasAttribute("data-money")) return;
    const raw = (e.clipboardData || window.clipboardData).getData("text");
    const digits = String(raw || "").replace(/[^0-9]/g, "").slice(0, MAX_DIGITS);
    e.preventDefault();
    if (!digits) return;
    t.value = Number(digits).toLocaleString("id-ID");
    t.dispatchEvent(new Event("input", { bubbles: true }));
  }, true);
  document.addEventListener("input", (e) => {
    const t = e.target;
    if (!(t instanceof HTMLInputElement) || !t.hasAttribute("data-money")) return;
    applyFormat(t);
  }, true);
})();
