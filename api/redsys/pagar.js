const { CFG, firmar, nuevoPedido, aB64Url } = require("../../lib/redsys.js");
const limpiar = (v, max) => String(v ?? "").replace(/[<>%"\\\u0000-\u001f]/g, " ").replace(/\s+/g, " ").trim().slice(0, max);
const EMAIL_RE = /^[^\s@"(),:;<>[\]\\]+@[^\s@"(),:;<>[\]\\]+\.[a-z]{2,}$/i;

module.exports = async (req, res) => {
  const c = CFG();
  res.setHeader("Cache-Control", "no-store");
  if (req.method === "GET") return res.status(200).json({ ok: true, precio: c.precioCents / 100 });
  if (req.method !== "POST") { res.setHeader("Allow", "GET, POST"); return res.status(405).json({ ok: false, error: "Método no permitido" }); }
  try {
    if (!c.key) return res.status(500).json({ ok: false, error: "Pago no configurado" });
    const b = req.body || {};
    if (limpiar(b.website, 50)) return res.status(200).json({ ok: true });
    const d = {
      n: limpiar(b.nombre, 120), t: limpiar(b.telefono, 30), e: limpiar(b.email, 160),
      d: limpiar(b.direccion, 220), f: limpiar(b.franja, 60), o: limpiar(b.observaciones, 200),
    };
    if (!d.n || !d.t || !d.e || !d.d || !d.f) return res.status(400).json({ ok: false, error: "Faltan campos obligatorios" });
    if (!EMAIL_RE.test(d.e)) return res.status(400).json({ ok: false, error: "El correo electrónico no es válido" });
    if (b.legal !== "si") return res.status(400).json({ ok: false, error: "Debes aceptar la política de privacidad y las condiciones" });
    const metodo = b.metodo === "bizum" ? "bizum" : "tarjeta";
    const order = nuevoPedido();
    const params = {
      DS_MERCHANT_AMOUNT: String(c.precioCents),
      DS_MERCHANT_ORDER: order,
      DS_MERCHANT_MERCHANTCODE: c.merchantCode,
      DS_MERCHANT_CURRENCY: c.currency,
      DS_MERCHANT_TRANSACTIONTYPE: "0",
      DS_MERCHANT_TERMINAL: c.terminal,
      DS_MERCHANT_MERCHANTURL: c.site + "/api/redsys/notificacion",
      DS_MERCHANT_URLOK: c.site + "/pago-ok",
      DS_MERCHANT_URLKO: c.site + "/pago-ko",
      DS_MERCHANT_PRODUCTDESCRIPTION: "Recogida a domicilio",
      DS_MERCHANT_MERCHANTNAME: "Kelatos",
      DS_MERCHANT_CONSUMERLANGUAGE: "001",
      DS_MERCHANT_PAYMETHODS: metodo === "bizum" ? "z" : "C",
      DS_MERCHANT_MERCHANTDATA: aB64Url(d),
    };
    const Ds_MerchantParameters = Buffer.from(JSON.stringify(params), "utf8").toString("base64");
    return res.status(200).json({
      ok: true, url: c.url,
      Ds_SignatureVersion: "HMAC_SHA256_V1",
      Ds_MerchantParameters,
      Ds_Signature: firmar(Ds_MerchantParameters, order, c.key),
    });
  } catch (e) {
    console.error("Redsys pagar:", e);
    return res.status(500).json({ ok: false, error: "No se pudo iniciar el pago" });
  }
};
