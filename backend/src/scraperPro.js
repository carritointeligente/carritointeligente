const { chromium } = require('playwright');
const pool = require('./db');

const SEARCH_TERMS = [
  'coca cola',
  'pepsi',
  'jugo',
  'agua mineral',
  'arroz',
  'fideos',
  'aceite',
  'detergente'
];

function cleanPrice(text) {
  const match = text.match(/\$\s?[\d\.]+/);
  if (!match) return 0;
  return Number(match[0].replace(/[^\d]/g, ''));
}

async function scrapeTerm(page, term) {
  const url = `https://super.lider.cl/search?q=${encodeURIComponent(term)}`;

  await page.goto(url, {
    waitUntil: 'domcontentloaded',
    timeout: 60000
  });

  await page.waitForTimeout(5000);

  const productos = await page.evaluate(() => {
    const anchors = Array.from(document.querySelectorAll('a'));

    return anchors.map((a) => {
      const text = (a.innerText || '').trim();
      const href = a.href || '';

      return { text, href };
    });
  });

  const filtrados = [];

  for (const item of productos) {
    const text = item.text;
    const href = item.href;

    if (!text || !href) continue;
    if (!href.includes('super.lider.cl')) continue;

    const lines = text
      .split('\n')
      .map(x => x.trim())
      .filter(Boolean);

    if (lines.length < 2) continue;

    const joined = lines.join(' ');
    const price = cleanPrice(joined);
    if (!price) continue;

    // tomar primera línea útil como nombre
    const name = lines.find(x =>
      !x.includes('$') &&
      !x.toLowerCase().includes('agregar') &&
      !x.toLowerCase().includes('despacho') &&
      x.length > 3
    );

    if (!name) continue;

    filtrados.push({
      name,
      price,
      url: href
    });
  }

  // quitar duplicados por nombre + precio
  const unicosMap = new Map();

  for (const p of filtrados) {
    const key = `${p.name}__${p.price}`;
    if (!unicosMap.has(key)) {
      unicosMap.set(key, p);
    }
  }

  return Array.from(unicosMap.values()).slice(0, 12);
}

async function saveProducts(productos) {
  for (const p of productos) {
    let prod = await pool.query(
      `SELECT id FROM products WHERE name = $1`,
      [p.name]
    );

    let productId;

    if (prod.rows.length === 0) {
      const insert = await pool.query(
        `INSERT INTO products (name) VALUES ($1) RETURNING id`,
        [p.name]
      );
      productId = insert.rows[0].id;
      console.log(`Producto creado: ${p.name}`);
    } else {
      productId = prod.rows[0].id;
    }

    // borrar oferta anterior de Lider para ese producto
    await pool.query(
      `DELETE FROM offers WHERE product_id = $1 AND store = 'Lider'`,
      [productId]
    );

    // insertar oferta actual
    await pool.query(
      `
      INSERT INTO offers (product_id, store, price, product_url, updated_at)
      VALUES ($1, 'Lider', $2, $3, NOW())
      `,
      [productId, p.price, p.url]
    );

    // guardar historial
    await pool.query(
      `
      INSERT INTO price_history (product_id, store, price, checked_at)
      VALUES ($1, 'Lider', $2, NOW())
      `,
      [productId, p.price]
    );
  }
}

async function scrape() {
  let browser;

  try {
    console.log('Scraper PRO por búsqueda...');

    browser = await chromium.launch({
      headless: true
    });

    const page = await browser.newPage({
      userAgent:
        'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/138.0.0.0 Safari/537.36'
    });

    page.setDefaultTimeout(60000);
    page.setDefaultNavigationTimeout(60000);

    const todos = [];

    for (const term of SEARCH_TERMS) {
      console.log(`Buscando: ${term}`);
      const encontrados = await scrapeTerm(page, term);
      console.log(`Encontrados para "${term}": ${encontrados.length}`);
      todos.push(...encontrados);
      await page.waitForTimeout(2000);
    }

    // deduplicar globalmente por nombre
    const mapa = new Map();
    for (const p of todos) {
      if (!mapa.has(p.name)) {
        mapa.set(p.name, p);
      }
    }

    const finales = Array.from(mapa.values());
    console.log('Total productos finales:', finales.length);

    if (finales.length === 0) {
      console.log('No se encontraron productos útiles.');
      return;
    }

    await saveProducts(finales);

    console.log('Scraper PRO terminado');
  } catch (error) {
    console.error('Error scraperPro:', error.message);
  } finally {
    if (browser) await browser.close();
    process.exit();
  }
}

scrape();