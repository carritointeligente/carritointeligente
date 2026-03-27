const express = require('express');
const http = require('http');
const WebSocket = require('ws');
const pool = require('./db');
const cors = require("cors");
const app = express();
app.use(cors());
const PORT = 4000;

let onlineUsers = 0;

// Para leer formularios tipo POST
app.use(express.urlencoded({ extended: true }));

// ---------- TRACKING ----------
app.get('/go/:id', async (req, res) => {
  try {
    const result = await pool.query(`
      SELECT o.product_id, o.store, o.product_url
      FROM offers o
      WHERE o.id = $1
    `, [req.params.id]);

    if (result.rows.length === 0) {
      return res.send('Oferta no encontrada');
    }

    const offer = result.rows[0];

    await pool.query(`
      INSERT INTO clicks (product_id, store)
      VALUES ($1, $2)
    `, [offer.product_id, offer.store]);

    res.redirect(offer.product_url);

  } catch (error) {
    console.error('Error tracking click:', error.message);
    res.send('Error redireccionando');
  }
});

// ---------- HOME ----------
app.get('/', async (req, res) => {
  try {
    const visits = await pool.query('SELECT COUNT(*) FROM visits');
    const clicks = await pool.query('SELECT COUNT(*) FROM clicks');
    const last = await pool.query('SELECT MAX(updated_at) AS last FROM offers');

    const totalVisits = visits.rows[0].count;
    const totalClicks = clicks.rows[0].count;
    const lastUpdate = last.rows[0].last
      ? new Date(last.rows[0].last).toLocaleString('es-CL')
      : 'Sin datos';

    res.send(`
      <!DOCTYPE html>
      <html lang="es">
      <head>
        <meta charset="UTF-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1.0" />
        <title>Carrito Inteligente</title>
        <style>
          body {
            font-family: Arial, sans-serif;
            background: #f4f6f8;
            margin: 0;
            padding: 40px;
            color: #222;
          }
          .contenedor {
            max-width: 900px;
            margin: 0 auto;
            background: white;
            border-radius: 16px;
            padding: 30px;
            box-shadow: 0 4px 16px rgba(0,0,0,0.08);
          }
          h1 {
            margin-top: 0;
          }
          .bloque {
            margin-top: 20px;
            padding: 14px;
            background: #f8fafc;
            border-radius: 10px;
          }
          a {
            color: #0284c7;
            text-decoration: none;
            font-weight: bold;
          }
          a:hover {
            text-decoration: underline;
          }
          input[type="email"] {
            padding: 12px;
            width: 260px;
            border: 1px solid #cbd5e1;
            border-radius: 8px;
            margin-right: 8px;
          }
          button {
            padding: 12px 18px;
            border: none;
            background: #0284c7;
            color: white;
            border-radius: 8px;
            font-weight: bold;
            cursor: pointer;
          }
        </style>
      </head>
      <body>
        <div class="contenedor">
          <h1>Carrito Inteligente</h1>
          <p>Comparador de ofertas y precios de supermercados chilenos.</p>

          <div class="bloque">
            <p><strong>Visitas:</strong> ${totalVisits}</p>
            <p><strong>Clics registrados:</strong> ${totalClicks}</p>
            <p><strong>Usuarios online:</strong> <span id="online">0</span></p>
            <p><strong>Última actualización:</strong> ${lastUpdate}</p>
          </div>

          <div class="bloque">
            <h2>Recibe ofertas en tu correo</h2>
            <form method="POST" action="/subscribe">
              <input type="email" name="email" placeholder="Tu correo" required />
              <button type="submit">Suscribirme</button>
            </form>
          </div>

          <div class="bloque">
            <a href="/destacadas">🔥 Ofertas destacadas</a><br><br>
            <a href="/comparador">Comparador</a><br><br>
            <a href="/admin">Panel Admin</a>
          </div>
        </div>

        <script>
          const ws = new WebSocket('ws://localhost:4000');
          ws.onmessage = (event) => {
            const data = JSON.parse(event.data);
            document.getElementById('online').innerText = data.online;
          };
        </script>
      </body>
      </html>
    `);
  } catch (error) {
    console.error('Error en home:', error.message);
    res.send('Error cargando inicio');
  }
});

// ---------- PASO 4: SUSCRIPCIÓN ----------
app.post('/subscribe', async (req, res) => {
  try {
    const email = req.body.email;

    if (!email) {
      return res.send('Correo no válido');
    }

    await pool.query(`
      INSERT INTO subscribers (email)
      VALUES ($1)
      ON CONFLICT (email) DO NOTHING
    `, [email]);

    res.send(`
      <body style="font-family:Arial;padding:30px;background:#f4f6f8;">
        <div style="max-width:700px;margin:0 auto;background:white;padding:30px;border-radius:16px;">
          <h1>Suscripción exitosa</h1>
          <p>Tu correo quedó guardado correctamente.</p>
          <a href="/">Volver al inicio</a>
        </div>
      </body>
    `);
  } catch (error) {
    console.error('Error guardando correo:', error.message);
    res.send('Error guardando correo');
  }
});

// ---------- DESTACADAS ----------
app.get('/destacadas', async (req, res) => {
  try {
    const result = await pool.query(`
      SELECT p.id, p.name, o.id as offer_id, o.store, o.price
      FROM products p
      JOIN offers o ON o.product_id = p.id
      ORDER BY p.name, o.price ASC
    `);

    const productos = {};

    result.rows.forEach(r => {
      if (!productos[r.id]) {
        productos[r.id] = { name: r.name, offers: [] };
      }
      productos[r.id].offers.push(r);
    });

    const html = Object.values(productos).map(p => {
      const precios = p.offers.map(o => Number(o.price));
      const ahorro = Math.max(...precios) - Math.min(...precios);

      if (ahorro <= 0) return '';

      const mejor = p.offers[0];

      return `
        <div style="background:white;padding:20px;margin-bottom:20px;border-radius:12px">
          <h2>${p.name}</h2>
          <p style="color:green;font-weight:bold">🔥 Ahorra $${ahorro.toLocaleString('es-CL')}</p>
          <p>Mejor precio en <strong>${mejor.store}</strong> - $${Number(mejor.price).toLocaleString('es-CL')}</p>
          <a href="/go/${mejor.offer_id}">Ir a comprar</a>
        </div>
      `;
    }).join('');

    res.send(`
      <body style="font-family:Arial;background:#f4f6f8;padding:30px">
        <h1>🔥 Ofertas destacadas</h1>
        ${html || '<p>No hay ofertas destacadas aún</p>'}
        <a href="/">Volver</a>
      </body>
    `);
  } catch (error) {
    console.error('Error en destacadas:', error.message);
    res.send('Error cargando destacadas');
  }
});

// ---------- COMPARADOR ----------
app.get('/comparador', async (req, res) => {
  try {
    const result = await pool.query(`
      SELECT p.id, p.name, o.id as offer_id, o.store, o.price
      FROM products p
      JOIN offers o ON o.product_id = p.id
      ORDER BY p.name, o.price ASC
    `);

    const productos = {};

    result.rows.forEach(r => {
      if (!productos[r.id]) {
        productos[r.id] = { name: r.name, offers: [] };
      }
      productos[r.id].offers.push(r);
    });

    const html = Object.values(productos).map(p => {
      const precios = p.offers.map(o => Number(o.price));
      const ahorro = Math.max(...precios) - Math.min(...precios);

      const filas = p.offers.map((o, i) => `
        <tr style="${i === 0 ? 'background:#d1fae5' : ''}">
          <td>${i === 0 ? '🔥 Mejor precio' : ''}</td>
          <td>${o.store}</td>
          <td>$${Number(o.price).toLocaleString('es-CL')}</td>
          <td><a href="/go/${o.offer_id}">Ir</a></td>
        </tr>
      `).join('');

      return `
        <div style="background:white;padding:20px;margin-bottom:20px;border-radius:12px">
          <h2>${p.name}</h2>
          <p>Ahorro: $${ahorro.toLocaleString('es-CL')}</p>
          <table width="100%">${filas}</table>
        </div>
      `;
    }).join('');

    res.send(`
      <body style="font-family:Arial;background:#f4f6f8;padding:30px">
        <h1>Comparador</h1>
        ${html}
        <a href="/">Volver</a>
      </body>
    `);
  } catch (error) {
    console.error('Error en comparador:', error.message);
    res.send('Error cargando comparador');
  }
});

// ---------- ADMIN ----------
app.get('/admin', async (req, res) => {
  try {
    const totalClicks = await pool.query('SELECT COUNT(*) FROM clicks');
    const totalSubs = await pool.query('SELECT COUNT(*) FROM subscribers');

    res.send(`
      <body style="font-family:Arial;padding:30px">
        <h1>Panel Admin</h1>
        <p>Total clics: ${totalClicks.rows[0].count}</p>
        <p>Suscriptores: ${totalSubs.rows[0].count}</p>

        <a href="/destacadas">Destacadas</a><br>
        <a href="/comparador">Comparador</a><br>
        <a href="/">Inicio</a>
      </body>
    `);
  } catch (error) {
    console.error('Error en admin:', error.message);
    res.send('Error cargando admin');
  }
});
// ---------- API OFERTAS (JSON PARA FRONTEND) ----------
app.get('/offers', async (req, res) => {
  try {
    const result = await pool.query(`
      SELECT 
        p.name,
        o.store,
        o.price,
        o.id as offer_id
      FROM products p
      JOIN offers o ON o.product_id = p.id
      ORDER BY o.price ASC
      LIMIT 50
    `);

    const data = result.rows.map(r => ({
      title: r.name,
      supermarket: r.store,
      price: r.price,
      normal_price: null, // por ahora
      url: `http://localhost:4000/go/${r.offer_id}`
    }));

    res.json(data);

  } catch (error) {
    console.error('Error en /offers:', error.message);
    res.status(500).json({ error: error.message });
  }
});
// ---------- WEBSOCKET ----------
const server = http.createServer(app);
const wss = new WebSocket.Server({ server });

wss.on('connection', ws => {
  onlineUsers++;
  broadcast();

  ws.on('close', () => {
    onlineUsers--;
    broadcast();
  });
});

function broadcast() {
  const data = JSON.stringify({ online: onlineUsers });
  wss.clients.forEach(c => {
    if (c.readyState === WebSocket.OPEN) c.send(data);
  });
}

server.listen(PORT, () => {
  console.log('Servidor corriendo en http://localhost:' + PORT);
});