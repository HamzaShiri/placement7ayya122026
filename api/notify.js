// Fonction serveur Vercel (/api/notify) : envoie une alerte Telegram à chaque visite / clic WhatsApp.
// Le token du bot n'est JAMAIS dans la page : il est lu depuis les variables d'environnement Vercel
//   TELEGRAM_TOKEN   = token du bot (BotFather)
//   TELEGRAM_CHAT_ID = votre identifiant Telegram

const esc = (s) => String(s || "").slice(0, 200)
  .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

function device(ua) {
  if (/iPhone/i.test(ua)) return "📱 iPhone";
  if (/iPad/i.test(ua)) return "📱 iPad";
  if (/Android/i.test(ua)) return /Mobile/i.test(ua) ? "📱 Android" : "📱 Tablette Android";
  if (/Windows/i.test(ua)) return "💻 PC Windows";
  if (/Macintosh/i.test(ua)) return "💻 Mac";
  return "🖥️ Autre appareil";
}

function source(ref, ua) {
  if (/FBAN|FBAV|FB_IAB/i.test(ua)) return "Facebook / Messenger";
  if (/Instagram/i.test(ua)) return "Instagram";
  if (!ref) return "Lien direct (WhatsApp, SMS…)";
  try { return new URL(ref).hostname; } catch { return "Inconnue"; }
}

function decode(v) { try { return decodeURIComponent(v || ""); } catch { return v || ""; } }

export default async function handler(req, res) {
  if (req.method !== "POST") return res.status(405).end();

  const token = process.env.TELEGRAM_TOKEN;
  const chatId = process.env.TELEGRAM_CHAT_ID;
  if (!token || !chatId) return res.status(500).send("not configured");

  let body = req.body || {};
  if (typeof body === "string") { try { body = JSON.parse(body); } catch { body = {}; } }

  const ua = req.headers["user-agent"] || "";
  if (/bot|crawl|spider|preview|facebookexternalhit|WhatsApp\/\d/i.test(ua) && !/FBAN|FBAV/i.test(ua)) {
    return res.status(204).end(); // ignore les robots / aperçus de lien
  }

  const city = decode(req.headers["x-vercel-ip-city"]);
  const country = req.headers["x-vercel-ip-country"] || "";
  const lieu = [city, country].filter(Boolean).join(", ") || "Inconnue";
  const heure = new Date().toLocaleString("fr-FR", { timeZone: "Africa/Tunis" });

  const titre = body.type === "whatsapp"
    ? "🟢 <b>Un client a cliqué sur WhatsApp !</b>\nIl va vous écrire, gardez votre téléphone à portée de main."
    : "👀 <b>Nouvelle visite sur la page 7ayya</b>";

  const text = [
    titre,
    "",
    `🕒 ${esc(heure)}`,
    `📍 ${esc(lieu)}`,
    device(ua),
    `🔗 Source : ${esc(source(body.ref, ua))}`,
    body.type === "whatsapp" && body.detail ? `🖱️ Bouton : ${esc(body.detail)}` : "",
  ].filter(Boolean).join("\n");

  try {
    await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ chat_id: chatId, text, parse_mode: "HTML", disable_web_page_preview: true }),
    });
  } catch {}

  return res.status(204).end();
}
