// Utilidades Redsys (HMAC_SHA256_V1). Solo servidor: la clave nunca sale de aquí.
const crypto = require("crypto");

const CFG = () => ({
  merchantCode: process.env.REDSYS_MERCHANT_CODE || "357651330",
  terminal: process.env.REDSYS_TERMINAL || "1",
  currency: "978",
  // Pruebas por defecto. En producción: REDSYS_URL=https://sis.redsys.es/sis/realizarPago
  url: process.env.REDSYS_URL || "https://sis-t.redsys.es:25443/sis/realizarPago",
  key: process.env.REDSYS_SECRET_KEY || "",
  site: (process.env.SITE_URL || "https://www.kelatos.com").replace(/\/$/, ""),
  precioCents: Number(process.env.RECOGIDA_PRECIO_CENTS || 1500),
});

function derivar(order, keyB64) {
  const key = Buffer.from(keyB64, "base64");
  const cipher = crypto.createCipheriv("des-ede3-cbc", key, Buffer.alloc(8, 0));
  cipher.setAutoPadding(false);
  const padded = Buffer.alloc(Math.ceil(order.length / 8) * 8, 0);
  padded.write(order, "utf8");
  return Buffer.concat([cipher.update(padded), cipher.final()]);
}

function firmar(parametrosB64, order, keyB64) {
  return crypto.createHmac("sha256", derivar(order, keyB64)).update(parametrosB64).digest("base64");
}

const urlSafe = (s) => String(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");

function decodificar(parametrosB64) {
  const b64 = String(parametrosB64).replace(/-/g, "+").replace(/_/g, "/");
  return JSON.parse(Buffer.from(b64, "base64").toString("utf8"));
}

function firmaValida(parametrosB64, firmaRecibida, keyB64) {
  const p = decodificar(parametrosB64);
  const order = p.Ds_Order || p.DS_ORDER;
  if (!order) return false;
  const esperada = urlSafe(firmar(parametrosB64, order, keyB64));
  const recibida = urlSafe(firmaRecibida || "");
  const a = Buffer.from(esperada), b = Buffer.from(recibida);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

// 4 primeros dígitos numéricos + 6 alfanuméricos = 10 caracteres, único en la práctica.
function nuevoPedido() {
  const num = String(Date.now() % 10000).padStart(4, "0");
  const letras = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let s = "";
  for (const byte of crypto.randomBytes(6)) s += letras[byte % letras.length];
  return num + s;
}

const aB64Url = (obj) => Buffer.from(JSON.stringify(obj), "utf8").toString("base64").replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const deB64Url = (s) => JSON.parse(Buffer.from(String(s).replace(/-/g, "+").replace(/_/g, "/"), "base64").toString("utf8"));

module.exports = { CFG, firmar, firmaValida, decodificar, nuevoPedido, aB64Url, deB64Url };
