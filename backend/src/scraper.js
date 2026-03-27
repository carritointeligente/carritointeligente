const axios = require('axios');
const cheerio = require('cheerio');
const pool = require('./db');

async function scrapeLider() {
  try {
    console.log('Iniciando scraper Lider...');

    const url = 'https://www.lider.cl/supermercado/category/Bebidas';

    const { data } = await axios.get(url, {
      headers: {
        'User-Agent': 'Mozilla/5.0'
      }
    });

    const $ = cheerio.load(data);

    const productos = [];

    $('.product-card').each((i, el) => {
      if (i >= 10) return false;

      const name = $(el).find('.product-card__title').text().trim();
      const priceText = $(el).find('.price').first().text().replace(/\D/g, '');
      const price = Number(priceText);

      const link = $(el).find('a').attr('href');

      if (name && price) {
        productos.push({
          name,
          price,
          store: 'Lider',
          url: 'https://www.lider.cl' + link
        });
      }
    });

    console.log(`Productos encontrados: ${productos.length}`);

    for (const p of productos) {
      let prod = await pool.query(
        `SELECT id FROM products WHERE name=$1`,
        [p.name]
      );

      let productId;

      if (prod.rows.length === 0) {
        const insert = await pool.query(
          `INSERT INTO products (name) VALUES ($1) RETURNING id`,
          [p.name]
        );
        productId = insert.rows[0].id;
      } else {
        productId = prod.rows[0].id;
      }

      await pool.query(
        `INSERT INTO offers (product_id, store, price, product_url, updated_at)
         VALUES ($1,$2,$3,$4,NOW())`,
        [productId, p.store, p.price, p.url]
      );

      await pool.query(
        `INSERT INTO price_history (product_id, store, price)
         VALUES ($1,$2,$3)`,
        [productId, p.store, p.price]
      );
    }

    console.log('Scraper finalizado');
    process.exit();

  } catch (error) {
    console.error('Error scraper:', error.message);
    process.exit(1);
  }
}

scrapeLider();