const nodemailer = require("../_correo.js");
const { CFG, firmaValida, decodificar, deB64Url } = require("../../lib/redsys.js");

// Redsys llama aquí (servidor a servidor). Solo esta notificación firmada da el pedido por pagado, nunca la URL OK.
module.exports = async (req, res) => {
  if (req.method !== "POST") { res.setHeader("Allow", "POST"); return res.status(405).end(); }
  const c = CFG();
  try {
    const b = req.body || {};
    const mp = b.Ds_MerchantParameters, firma = b.Ds_Signature;
    if (!c.key || !mp || !firma || !firmaValida(mp, firma, c.key)) {
      console.error("Redsys notificacion: firma no válida");
      return res.status(400).end();
    }
    const p = decodificar(mp);
    const resp = parseInt(p.Ds_Response, 10);
    const pagado = Number.isFinite(resp) && resp >= 0 && resp <= 99;
    let d = {};
    try { d = deB64Url(p.Ds_MerchantData || ""); } catch {}
    const importe = (Number(p.Ds_Amount || 0) / 100).toFixed(2).replace(".", ",");
    const metodo = p.Ds_PayMethod === "z" ? "Bizum" : "Tarjeta";
    const fecha = new Date().toLocaleString("es-ES", { timeZone: "Europe/Madrid" });
    const texto =
      `${pagado ? "PAGO CONFIRMADO" : "PAGO DENEGADO"} (código ${p.Ds_Response})\n` +
      `Pedido: ${p.Ds_Order}\nImporte: ${importe} €\nMétodo: ${metodo}\nFecha: ${fecha}\n\n` +
      `Nombre: ${d.n || "-"}\nTeléfono: ${d.t || "-"}\nEmail: ${d.e || "-"}\n` +
      `Documento: ${d.x || "-"}\nDirección de recogida: ${d.d || "-"}\nDirección de facturación: ${d.b || "la misma"}\nFranja horaria: ${d.f || "-"}\nObservaciones: ${d.o || "-"}\n`;
    if (pagado) {
      const port = Number(process.env.SMTP_PORT || 465);
      const tr = nodemailer.createTransport({ host: process.env.SMTP_HOST, port, secure: String(process.env.SMTP_SECURE ?? "true") === "true", auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS } });
      try {
        await tr.sendMail({ from: `"Kelatos Informática" <${process.env.SMTP_USER || "web@kelatos.com"}>`, to: process.env.CONTACT_EMAIL || process.env.SMTP_USER, replyTo: d.e || undefined, subject: `Recogida pagada ${p.Ds_Order} - ${d.n || ""}`, text: texto });
      } catch (e) { console.error("Redsys notificacion: no se pudo enviar el correo", e); }
    }
    console.log("Redsys", p.Ds_Order, p.Ds_Response, pagado ? "pagado" : "denegado");
    return res.status(200).end("OK");
  } catch (e) {
    console.error("Redsys notificacion:", e);
    return res.status(500).end();
  }
};
