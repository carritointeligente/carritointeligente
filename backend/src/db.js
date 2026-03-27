const { Pool } = require('pg');

const pool = new Pool({
  user: 'postgres',
  host: 'localhost',
  database: 'carritointeligente',
  password: 'Avellano2109.',
  port: 5432,
});

module.exports = pool;