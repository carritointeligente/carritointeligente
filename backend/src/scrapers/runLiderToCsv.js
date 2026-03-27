const path = require('path');
const { scrapeLiderCategory, saveCsv } = require('./liderScraperStable');
console.log("🔥 INICIANDO SCRAPER LIDER...");
async function main() {console.log("👉 Entrando a main()");
  try {
    const urls = [
      'https://super.lider.cl/v/productos-de-despensa-y-abarrotes',
      //'https://super.lider.cl/v/lacteos-y-huevos',
      //'https://super.lider.cl/v/frutas-y-verduras',
      //'https://super.lider.cl/v/carnes-y-pescados',
      //'https://super.lider.cl/v/panaderia-y-pasteleria',
      //'https://super.lider.cl/v/bebidas-y-licores',
      //'https://super.lider.cl/v/limpieza',
      //'https://super.lider.cl/v/cuidado-personal'
    ];

    let all = [];

    for (const url of urls) {
      console.log(`\nScrapeando: ${url}`);
      const rows = await scrapeLiderCategory({
        url,
        //headless: true,
        headless: false,
        debug: true
      });
      console.log(`Productos obtenidos: ${rows.length}`);
      all.push(...rows);
    }

    // Deduplicación final por nombre/precio/url/sku
    const unique = [];
    const seen = new Set();

    for (const row of all) {
      const key = [
        (row.product_name || '').toLowerCase(),
        row.price || '',
        row.product_url || '',
        row.sku || ''
      ].join('|');

      if (!seen.has(key)) {
        seen.add(key);
        unique.push(row);
      }
    }

    const outputPath = path.resolve(__dirname, '../../data/lider_offers.csv');
    saveCsv(unique, outputPath);

    console.log('\n===================================');
    console.log(`Total final: ${unique.length}`);
    console.log(`CSV generado en: ${outputPath}`);
    console.log('===================================\n');
  } catch (error) {
    console.error('Error en runLiderToCsv:', error);
    process.exit(1);
  }
}

main();