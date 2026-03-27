const fs = require('fs');
const path = require('path');
const csv = require('csv-parser');
const pool = require('./db');

const results = [];
const csvPath = path.join(__dirname, '..', 'data', 'prices.csv');

fs.createReadStream(csvPath)
  .pipe(csv())
  .on('data', (data) => {
    results.push(data);
  })
  .on('end', async () => {
    try {
      for (const row of results) {
        let productResult = await pool.query(
          `
          SELECT id
          FROM products
          WHERE name = $1 AND brand = $2 AND format = $3
          `,
          [row.name, row.brand, row.format]
        );

        let productId;

        if (productResult.rows.length === 0) {
          const insertProduct = await pool.query(
            `
            INSERT INTO products (name, brand, format, category)
            VALUES ($1, $2, $3, $4)
            RETURNING id
            `,
            [row.name, row.brand, row.format, row.category]
          );

          productId = insertProduct.rows[0].id;
          console.log(`Producto creado: ${row.name}`);
        } else {
          productId = productResult.rows[0].id;
          console.log(`Producto ya existe: ${row.name}`);
        }

        await pool.query(
          `
          DELETE FROM offers
          WHERE product_id = $1 AND store = $2
          `,
          [productId, row.store]
        );

        await pool.query(
          `
          INSERT INTO offers (product_id, store, price, normal_price, unit_price, product_url, updated_at)
          VALUES ($1, $2, $3, $4, $5, $6, NOW())
          `,
          [
            productId,
            row.store,
            Number(row.price),
            Number(row.normal_price),
            row.unit_price,
            row.product_url
          ]
        );

        await pool.query(
          `
          INSERT INTO price_history (product_id, store, price, checked_at)
          VALUES ($1, $2, $3, NOW())
          `,
          [productId, row.store, Number(row.price)]
        );

        console.log(`Oferta importada: ${row.name} - ${row.store}`);
      }

      console.log('Importación CSV finalizada');
    } catch (error) {
      console.error('Error importando CSV:', error.message);
    } finally {
      await pool.end();
    }
  });