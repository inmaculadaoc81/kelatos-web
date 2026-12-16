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
    const L = (k, max) => limpiar(b[k], max);
    const PROV = /^[A-Z ]{3,20}$/;
    const dirDe = (pre) => {
      const tipo = L(pre + "tipovia", 20), calle = L(pre + "calle", 80), piso = L(pre + "piso", 30);
      const prov = L(pre + "provincia", 20).toUpperCase(), ciudad = L(pre + "ciudad", 40), cp = L(pre + "cp", 5);
      return { ok: !!(calle && ciudad && /^\d{5}$/.test(cp) && PROV.test(prov)), txt: `${tipo} ${calle}${piso ? ", " + piso : ""}, ${cp} ${ciudad} (${prov})`.replace(/\s+/g, " ").trim() };
    };
    const nombre = `${L("nombre", 50)} ${L("apellidos", 60)}`.trim();
    const dir = dirDe("");
    const misma = b.misma !== "no";
    const fac = misma ? { ok: true, txt: "" } : dirDe("f");
    const doc = L("documento", 16).toUpperCase();
    if (doc && !/^[A-Z0-9]{6,12}$/.test(doc)) return res.status(400).json({ ok: false, error: "El documento no es válido" });
    const d = { n: nombre, t: L("telefono", 20), e: L("email", 100), d: dir.txt, f: L("franja", 30), o: L("observaciones", 120) };
    if (doc) d.x = (L("doctipo", 4) + " " + doc).trim();
    if (!misma) d.b = fac.txt;
    if (!L("nombre", 50) || !L("apellidos", 60) || !d.t || !d.e || !dir.ok || !d.f || !fac.ok) return res.status(400).json({ ok: false, error: "Faltan campos obligatorios" });
    if (!EMAIL_RE.test(d.e)) return res.status(400).json({ ok: false, error: "El correo electrónico no es válido" });
    if (b.legal !== "si") return res.status(400).json({ ok: false, error: "Debes aceptar la política de privacidad y las condiciones" });
    // MerchantData admite 1024 caracteres: si se pasa, se recortan primero las observaciones.
    while (aB64Url(d).length > 1000 && d.o) d.o = d.o.slice(0, Math.max(0, d.o.length - 30));
    if (aB64Url(d).length > 1000) return res.status(400).json({ ok: false, error: "Los datos son demasiado largos" });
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
