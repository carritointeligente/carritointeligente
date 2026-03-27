const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');

function sleep(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

function cleanText(value) {
  if (value === null || value === undefined) return '';
  return String(value).replace(/\s+/g, ' ').trim();
}

function normalizePrice(value) {
  if (value === null || value === undefined) return null;

  if (typeof value === 'number') {
    return Number.isFinite(value) ? Math.round(value) : null;
  }

  const str = String(value).replace(/[^\d.,-]/g, '').trim();
  if (!str) return null;

  const onlyDigits = str.replace(/[^\d]/g, '');
  if (!onlyDigits) return null;

  const num = Number(onlyDigits);
  return Number.isFinite(num) ? num : null;
}

function csvEscape(value) {
  if (value === null || value === undefined) return '';
  const str = String(value);
  if (str.includes('"') || str.includes(',') || str.includes('\n')) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function saveCsv(rows, outputPath) {
  const headers = [
    'source',
    'store',
    'store_url',
    'product_name',
    'brand',
    'sku',
    'ean',
    'price',
    'normal_price',
    'unit_price',
    'promo_text',
    'category',
    'image_url',
    'product_url',
    'scraped_at'
  ];

  const lines = [headers.join(',')];

  for (const row of rows) {
    lines.push([
      csvEscape(row.source),
      csvEscape(row.store),
      csvEscape(row.store_url),
      csvEscape(row.product_name),
      csvEscape(row.brand),
      csvEscape(row.sku),
      csvEscape(row.ean),
      csvEscape(row.price),
      csvEscape(row.normal_price),
      csvEscape(row.unit_price),
      csvEscape(row.promo_text),
      csvEscape(row.category),
      csvEscape(row.image_url),
      csvEscape(row.product_url),
      csvEscape(row.scraped_at)
    ].join(','));
  }

  fs.mkdirSync(path.dirname(outputPath), { recursive: true });
  fs.writeFileSync(outputPath, lines.join('\n'), 'utf8');
}

function pick(obj, paths) {
  for (const p of paths) {
    const parts = p.split('.');
    let cur = obj;
    let ok = true;

    for (const part of parts) {
      if (cur && Object.prototype.hasOwnProperty.call(cur, part)) {
        cur = cur[part];
      } else {
        ok = false;
        break;
      }
    }

    if (ok && cur !== undefined && cur !== null && cur !== '') {
      return cur;
    }
  }
  return null;
}

function toProductUrl(base, maybePath) {
  if (!maybePath) return '';
  const value = String(maybePath).trim();
  if (!value) return '';
  if (value.startsWith('http://') || value.startsWith('https://')) return value;
  if (value.startsWith('/')) return `${base}${value}`;
  return `${base}/${value}`;
}

function normalizeCandidate(item, meta = {}) {
  const productName = cleanText(
    pick(item, [
      'name',
      'productName',
      'displayName',
      'product.name',
      'item.name',
      'title'
    ])
  );

  const brand = cleanText(
    pick(item, [
      'brand',
      'brandName',
      'product.brand',
      'item.brand'
    ])
  );

  const sku = cleanText(
    pick(item, [
      'sku',
      'id',
      'productId',
      'product.id',
      'itemId'
    ])
  );

  const ean = cleanText(
    pick(item, [
      'ean',
      'gtin',
      'barcode',
      'product.ean'
    ])
  );

  const price = normalizePrice(
    pick(item, [
      'price',
      'prices.price',
      'bestPrice',
      'offers.price',
      'commertialOffer.Price',
      'seller.price',
      'salePrice'
    ])
  );

  const normalPrice = normalizePrice(
    pick(item, [
      'listPrice',
      'prices.listPrice',
      'normalPrice',
      'commertialOffer.ListPrice',
      'seller.listPrice',
      'referencePrice'
    ])
  );

  const unitPrice = cleanText(
    pick(item, [
      'unitPrice',
      'pricePerUnit',
      'measurementUnitPrice'
    ])
  );

  const promoText = cleanText(
    pick(item, [
      'promotion',
      'promoText',
      'discountBadge',
      'benefit'
    ])
  );

  const category = cleanText(
    pick(item, [
      'category',
      'department',
      'categoryName',
      'breadcrumb.0.name'
    ]) || meta.category || ''
  );

  const imageUrl = cleanText(
    pick(item, [
      'image',
      'imageUrl',
      'images.0.url',
      'product.image'
    ])
  );

  const productUrl = toProductUrl(
    'https://www.lider.cl',
    pick(item, [
      'url',
      'link',
      'productUrl',
      'detailUrl',
      'slug'
    ])
  );

  if (!productName || !price) return null;

  return {
    source: 'lider',
    store: 'Lider',
    store_url: meta.pageUrl || 'https://www.lider.cl',
    product_name: productName,
    brand,
    sku,
    ean,
    price,
    normal_price: normalPrice,
    unit_price: unitPrice,
    promo_text: promoText,
    category,
    image_url: imageUrl,
    product_url: productUrl,
    scraped_at: new Date().toISOString()
  };
}

function deepCollectProducts(node, meta = {}, out = []) {
  if (!node) return out;

  if (Array.isArray(node)) {
    for (const item of node) deepCollectProducts(item, meta, out);
    return out;
  }

  if (typeof node !== 'object') return out;

  const candidate = normalizeCandidate(node, meta);
  if (candidate) out.push(candidate);

  for (const key of Object.keys(node)) {
    deepCollectProducts(node[key], meta, out);
  }

  return out;
}

function dedupeProducts(rows) {
  const map = new Map();

  for (const row of rows) {
    const key = [
      (row.product_name || '').toLowerCase(),
      row.price || '',
      row.product_url || '',
      row.sku || ''
    ].join('|');

    if (!map.has(key)) {
      map.set(key, row);
    }
  }

  return Array.from(map.values());
}

async function autoScroll(page) {
  for (let i = 0; i < 15; i++) {
    await page.mouse.wheel(0, 2000);
    await page.waitForTimeout(1200 + Math.random() * 800);
  }
}

function extractProductsFromKnownApi(json, pageUrl) {
  let items = [];

  if (json?.data?.productSearch?.products && Array.isArray(json.data.productSearch.products)) {
    items = json.data.productSearch.products;
  } else if (json?.products && Array.isArray(json.products)) {
    items = json.products;
  } else if (json?.data?.products && Array.isArray(json.data.products)) {
    items = json.data.products;
  } else if (Array.isArray(json)) {
    items = json;
  }

  if (items.length === 0) return [];

  return items.map(p => {
    try {
      const productName = cleanText(p.productName || p.name || '');
      const brand = cleanText(p.brand || p.brandName || '');
      const sku = cleanText(p.productId || p.id || p.itemId || '');
      const price = normalizePrice(
        p.priceRange?.sellingPrice?.lowPrice ??
        p.items?.[0]?.sellers?.[0]?.commertialOffer?.Price ??
        p.items?.[0]?.sellers?.[0]?.commertialOffer?.spotPrice ??
        p.price
      );
      const normalPrice = normalizePrice(
        p.priceRange?.listPrice?.lowPrice ??
        p.items?.[0]?.sellers?.[0]?.commertialOffer?.ListPrice ??
        p.listPrice
      );
      const imageUrl = cleanText(
        p.items?.[0]?.images?.[0]?.imageUrl ||
        p.image ||
        p.imageUrl ||
        ''
      );
      const productUrl = p.link
        ? `https://www.lider.cl${p.link}`
        : toProductUrl('https://www.lider.cl', p.productReference || p.url || p.slug || '');
      const category = cleanText(
        p.categoryTree?.[0]?.name ||
        p.category ||
        p.department ||
        ''
      );

      if (!productName || !price) return null;

      return {
        source: 'lider',
        store: 'Lider',
        store_url: pageUrl,
        product_name: productName,
        brand,
        sku,
        ean: '',
        price,
        normal_price: normalPrice,
        unit_price: '',
        promo_text: '',
        category,
        image_url: imageUrl,
        product_url: productUrl,
        scraped_at: new Date().toISOString()
      };
    } catch {
      return null;
    }
  }).filter(Boolean);
}

async function scrapeLiderCategory({
  url,
  headless = true,
  debug = false
}) {
  const browser = await chromium.launch({
    headless,
    channel: 'chrome',
    args: [
      '--disable-blink-features=AutomationControlled',
      '--no-sandbox'
    ]
  });

  const context = await browser.newContext({
    viewport: { width: 1366, height: 900 },
    userAgent:
      'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/122.0.0.0 Safari/537.36',
    locale: 'es-CL',
    javaScriptEnabled: true
  });

  const page = await context.newPage();

  const collected = [];
  const seenResponseUrls = new Set();

 page.on('response', async (response) => {
  try {
    const req = response.request();
    const resourceType = req.resourceType();
    const resUrl = response.url();
    const lowerUrl = resUrl.toLowerCase();

   // 🔥 SOLO APIs reales de productos (MUY ESTRICTO)
const isRealApi =
  lowerUrl.includes('lider.cl/api') ||
  lowerUrl.includes('vtexcommercestable') ||
  lowerUrl.includes('productsearch') ||
  lowerUrl.includes('_v/segment') ||
  lowerUrl.includes('/pub/products/search');

if (!isRealApi) return;

    // Excluir tracking / analytics
    const isTracking =
      lowerUrl.includes('googletagmanager') ||
      lowerUrl.includes('google-analytics') ||
      lowerUrl.includes('analytics') ||
      lowerUrl.includes('doubleclick') ||
      lowerUrl.includes('tiktok') ||
      lowerUrl.includes('facebook') ||
      lowerUrl.includes('meta') ||
      lowerUrl.includes('hotjar') ||
      lowerUrl.includes('segment') ||
      lowerUrl.includes('datadog') ||
      lowerUrl.includes('sentry') ||
      lowerUrl.includes('pixel');

    if (isTracking) return;

    const contentType = (response.headers()['content-type'] || '').toLowerCase();

    const isLikelyData =
      resourceType === 'xhr' ||
      resourceType === 'fetch' ||
      contentType.includes('application/json');

    if (!isLikelyData) return;
    if (response.status() < 200 || response.status() >= 300) return;
    if (seenResponseUrls.has(resUrl)) return;

    seenResponseUrls.add(resUrl);

    console.log('🛒 POSIBLE API PRODUCTOS:', resUrl);

    let json;
    try {
      json = await response.json();
    } catch {
      return;
    }

    if (debug) {
      console.log('🧪 URL JSON:', resUrl);

      if (Array.isArray(json)) {
        console.log('🧪 JSON es array, largo:', json.length);
        if (json.length > 0) {
          console.log('🧪 Primer item:', JSON.stringify(json[0], null, 2).slice(0, 3000));
        }
      } else if (json && typeof json === 'object') {
        console.log('🧪 Claves raíz:', Object.keys(json).slice(0, 20));
        console.log('🧪 JSON muestra:', JSON.stringify(json, null, 2).slice(0, 3000));
      } else {
        console.log('🧪 JSON tipo raro:', typeof json);
      }
    }

    let extracted = extractProductsFromKnownApi(json, url);

    if (extracted.length === 0) {
      extracted = deepCollectProducts(json, { pageUrl: url });
    }

    if (extracted.length > 0) {
      collected.push(...extracted);

      if (debug) {
        console.log(`JSON útil: ${resUrl}`);
        console.log(`Productos detectados: ${extracted.length}`);
      }
    }
  } catch (err) {
    if (debug) {
      console.log('Error leyendo response:', err.message);
    }
  }
});

  try {
   console.log('🌐 Abriendo página:', url);

await page.goto(url, {
  waitUntil: 'domcontentloaded',
  timeout: 90000
});

console.log('✅ DOM cargado');
await page.waitForTimeout(8000);
console.log('⏳ Espera extra completada');

    await page.waitForTimeout(8000);

    const possibleButtons = [
      'button:has-text("Aceptar")',
      'button:has-text("Acepto")',
      'button:has-text("Entendido")',
      'button:has-text("Continuar")'
    ];

    for (const selector of possibleButtons) {
      try {
        const btn = page.locator(selector).first();
        if (await btn.isVisible({ timeout: 1500 })) {
          await btn.click({ timeout: 1500 });
          await sleep(1000);
          break;
        }
      } catch {}
    }
await sleep(3000);
console.log('🖱️ Iniciando scroll...');
await autoScroll(page);
console.log('✅ Scroll terminado');
await sleep(3000);

if (collected.length === 0) {
  console.log('⚠️ Sin JSON útil. Intentando fallback DOM...');

  const domRows = await page.evaluate(() => {
    const text = (v) => (v || '').replace(/\s+/g, ' ').trim();

    const priceToNumber = (v) => {
      const digits = String(v || '').replace(/[^\d]/g, '');
      return digits ? Number(digits) : null;
    };

    const selectors = [
      'article',
      '[data-testid*="product"]',
      '[class*="product"]',
      '[class*="Product"]',
      '[class*="card"]',
      '[class*="Card"]',
      'li',
      'section > div'
    ];

    const blocks = [];
    const seenNodes = new Set();

    for (const selector of selectors) {
      const found = Array.from(document.querySelectorAll(selector));
      for (const el of found) {
        if (!seenNodes.has(el)) {
          seenNodes.add(el);
          blocks.push(el);
        }
      }
    }

    const rows = [];
    const seenRows = new Set();

    for (const el of blocks) {
      const blockText = text(el.innerText || el.textContent || '');
      if (!blockText) continue;

      const priceMatches = blockText.match(/\$\s?[\d.]+/g);
      if (!priceMatches || priceMatches.length === 0) continue;

      const price = priceToNumber(priceMatches[0]);
      if (!price || price < 100) continue;

      const linkEl = el.querySelector('a[href]') || el.closest('a[href]');
      const href = linkEl?.getAttribute('href') || '';

      const lines = blockText
        .split('\n')
        .map(s => s.trim())
        .filter(Boolean)
        .filter(s =>
          !s.includes('$') &&
          !/agregar/i.test(s) &&
          !/añadir/i.test(s) &&
          !/despacho/i.test(s) &&
          !/retiro/i.test(s) &&
          !/oferta/i.test(s) &&
          !/ver más/i.test(s) &&
          !/sku/i.test(s) &&
          s.length > 2
        );

      const productName = lines.slice(0, 4).join(' ').trim();
      if (!productName || productName.length < 4) continue;

      const fullUrl = href
        ? (href.startsWith('http') ? href : `https://www.lider.cl${href}`)
        : location.href;

      const key = `${productName}__${price}`;
      if (seenRows.has(key)) continue;
      seenRows.add(key);

      rows.push({
        source: 'lider',
        store: 'Lider',
        store_url: location.href,
        product_name: productName,
        brand: '',
        sku: '',
        ean: '',
        price,
        normal_price: null,
        unit_price: '',
        promo_text: '',
        category: '',
        image_url: '',
        product_url: fullUrl,
        scraped_at: new Date().toISOString()
      });
    }

    return rows;
  });

  console.log(`🧺 DOM fallback capturó: ${domRows.length}`);
  collected.push(...domRows);
}
    

    const finalRows = dedupeProducts(collected);
    return finalRows;
  } finally {
    await browser.close();
  }
}

module.exports = {
  scrapeLiderCategory,
  saveCsv
};