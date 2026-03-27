const pool = require('./db');
const nodemailer = require('nodemailer');

async function sendEmails() {
  try {
    const subs = await pool.query(`
      SELECT email
      FROM subscribers
      ORDER BY id ASC
    `);

    if (subs.rows.length === 0) {
      console.log('No hay suscriptores');
      process.exit();
    }

    const ofertas = await pool.query(`
      SELECT
        p.name,
        p.id AS product_id,
        MIN(o.price) AS best_price
      FROM products p
      JOIN offers o ON o.product_id = p.id
      GROUP BY p.id, p.name
      ORDER BY best_price ASC
      LIMIT 5
    `);

    if (ofertas.rows.length === 0) {
      console.log('No hay ofertas para enviar');
      process.exit();
    }

    const transporter = nodemailer.createTransport({
      service: 'gmail',
      auth: {
        user: 'fernanda.dlcm@gmail.com',
        pass: 'bfoimerpsgadrwez'
      }
    });

    for (const sub of subs.rows) {
      const itemsHtml = ofertas.rows.map((o, index) => {
        return `
          <tr>
            <td style="padding:14px;border-bottom:1px solid #e5e7eb;">${index + 1}</td>
            <td style="padding:14px;border-bottom:1px solid #e5e7eb;font-weight:bold;color:#111827;">
              ${o.name}
            </td>
            <td style="padding:14px;border-bottom:1px solid #e5e7eb;color:#059669;font-weight:bold;">
              $${Number(o.best_price).toLocaleString('es-CL')}
            </td>
            <td style="padding:14px;border-bottom:1px solid #e5e7eb;">
              <a
                href="http://localhost:4000/historial/${o.product_id}"
                style="background:#0284c7;color:white;text-decoration:none;padding:10px 14px;border-radius:8px;display:inline-block;font-weight:bold;"
              >
                Ver oferta
              </a>
            </td>
          </tr>
        `;
      }).join('');

      const html = `
        <!DOCTYPE html>
        <html lang="es">
        <head>
          <meta charset="UTF-8" />
          <meta name="viewport" content="width=device-width, initial-scale=1.0" />
          <title>Ofertas destacadas</title>
        </head>
        <body style="margin:0;padding:0;background:#f3f4f6;font-family:Arial,sans-serif;">
          <div style="max-width:700px;margin:0 auto;padding:30px 20px;">
            <div style="background:#ffffff;border-radius:16px;overflow:hidden;box-shadow:0 4px 18px rgba(0,0,0,0.08);">
              
              <div style="background:#0284c7;padding:28px 24px;color:white;">
                <h1 style="margin:0;font-size:28px;">Carrito Inteligente</h1>
                <p style="margin:8px 0 0 0;font-size:15px;">
                  Estas son las ofertas destacadas del día
                </p>
              </div>

              <div style="padding:24px;">
                <p style="margin-top:0;color:#374151;font-size:15px;line-height:1.6;">
                  Hola,<br><br>
                  Aquí tienes una selección de productos con precios atractivos para ayudarte a ahorrar en tus compras.
                </p>

                <table style="width:100%;border-collapse:collapse;margin-top:20px;">
                  <thead>
                    <tr style="background:#f9fafb;">
                      <th style="text-align:left;padding:14px;border-bottom:1px solid #e5e7eb;">#</th>
                      <th style="text-align:left;padding:14px;border-bottom:1px solid #e5e7eb;">Producto</th>
                      <th style="text-align:left;padding:14px;border-bottom:1px solid #e5e7eb;">Mejor precio</th>
                      <th style="text-align:left;padding:14px;border-bottom:1px solid #e5e7eb;">Acción</th>
                    </tr>
                  </thead>
                  <tbody>
                    ${itemsHtml}
                  </tbody>
                </table>

                <div style="margin-top:28px;padding:18px;background:#eff6ff;border-left:4px solid #0284c7;border-radius:10px;">
                  <p style="margin:0;color:#1f2937;font-size:14px;line-height:1.6;">
                    Consejo: revisa el comparador y el historial antes de comprar para ver si realmente estás frente a una buena oportunidad.
                  </p>
                </div>

                <div style="margin-top:30px;text-align:center;">
                  <a
                    href="http://localhost:4000/comparador"
                    style="background:#111827;color:#ffffff;text-decoration:none;padding:14px 20px;border-radius:10px;display:inline-block;font-weight:bold;"
                  >
                    Ver comparador completo
                  </a>
                </div>
              </div>

              <div style="padding:20px 24px;background:#f9fafb;color:#6b7280;font-size:12px;text-align:center;">
                Estás recibiendo este correo porque te suscribiste a Carrito Inteligente.
              </div>
            </div>
          </div>
        </body>
        </html>
      `;

      await transporter.sendMail({
        from: 'Carrito Inteligente <fernanda.dlcm@gmail.com>',
        to: sub.email,
        subject: '🔥 Ofertas destacadas del día - Carrito Inteligente',
        html
      });

      console.log('Correo enviado a:', sub.email);
    }

    console.log('Envío finalizado');
    process.exit();
  } catch (error) {
    console.error('Error enviando correos:', error.message);
    process.exit(1);
  }
}

sendEmails();