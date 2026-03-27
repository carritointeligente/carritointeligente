const pool = require('./db');

const data = [
  {
    name: 'Coca-Cola Zero',
    brand: 'Coca-Cola',
    format: '1.5L',
    category: 'Bebidas',
    offers: [
      {
        store: 'Lider',
        price: 1790,
        normal_price: 1990,
        unit_price: '$1193/L',
        product_url: 'https://ejemplo.cl/coca-lider'
      },
      {
        store: 'Jumbo',
        price: 1890,
        normal_price: 2190,
        unit_price: '$1260/L',
        product_url: 'https://ejemplo.cl/coca-jumbo'
      }
    ]
  },
  {
    name: 'Arroz Grado 2',
    brand: 'Tucapel',
    format: '1kg',
    category: 'Abarrotes',
    offers: [
      {
        store: 'Santa Isabel',
        price: 1490,
        normal_price: 1690,
        unit_price: '$1490/kg',
        product_url: 'https://ejemplo.cl/arroz-santaisabel'
      }
    ]
  }
];

async function loadPrices() {
  try {
    for (const product of data) {
      // 1. Buscar si el producto ya existe
      let productResult = await pool.query(
        `
        SELECT id
        FROM products
        WHERE name = $1 AND brand = $2 AND format = $3
        `,
        [product.name, product.brand, product.format]
      );

      let productId;

      // 2. Si no existe, insertarlo
      if (productResult.rows.length === 0) {
        const insertProduct = await pool.query(
          `
          INSERT INTO products (name, brand, format, category)
          VALUES ($1, $2, $3, $4)
          RETURNING id
          `,
          [product.name, product.brand, product.format, product.category]
        );

        productId = insertProduct.rows[0].id;
        console.log(`Producto creado: ${product.name}`);
      } else {
        productId = productResult.rows[0].id;
        console.log(`Producto ya existe: ${product.name}`);
      }

      // 3. Para cada oferta, borrar la oferta actual de esa tienda y volver a insertar
      for (const offer of product.offers) {
        await pool.query(
          `
          DELETE FROM offers
          WHERE product_id = $1 AND store = $2
          `,
          [productId, offer.store]
        );

        await pool.query(
          `
          INSERT INTO offers (product_id, store, price, normal_price, unit_price, product_url, updated_at)
          VALUES ($1, $2, $3, $4, $5, $6, NOW())
          `,
          [
            productId,
            offer.store,
            offer.price,
            offer.normal_price,
            offer.unit_price,
            offer.product_url
          ]
        );

        await pool.query(
          `
          INSERT INTO price_history (product_id, store, price, checked_at)
          VALUES ($1, $2, $3, NOW())
          `,
          [productId, offer.store, offer.price]
        );

        console.log(`Oferta cargada: ${product.name} - ${offer.store}`);
      }
    }

    console.log('Carga de precios finalizada');
  } catch (error) {
    console.error('Error cargando precios:', error.message);
  } finally {
    await pool.end();
  }
}

loadPrices();