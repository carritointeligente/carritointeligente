const fs = require('fs');
const path = require('path');
const { exec } = require('child_process');

const folder = path.join(__dirname, '..', 'data');

console.log('👀 Vigilando carpeta CSV...');

fs.watch(folder, (eventType, filename) => {
  if (filename && filename.endsWith('.csv')) {
    console.log(`📥 Nuevo archivo detectado: ${filename}`);

    exec('node src/importCsv.js', (error, stdout, stderr) => {
      if (error) {
        console.error('Error importando CSV:', error.message);
        return;
      }

      console.log(stdout);
      console.log('✅ CSV procesado automáticamente');
    });
  }
});