const { exec } = require('child_process');

function runScraper() {
  console.log('Iniciando scraper pro...');

  exec('node src/scraperPro.js', (error, stdout, stderr) => {
    if (error) {
      console.error('Error ejecutando scraperPro:', error.message);
      return;
    }

    if (stderr) {
      console.error('stderr:', stderr);
    }

    console.log(stdout);
    console.log('Actualización finalizada');
  });
}

// Ejecutar una vez al iniciar
runScraper();

// Ejecutar cada 6 horas
setInterval(runScraper, 6 * 60 * 60 * 1000);