const crypto = require("crypto");

function page(title, body, status = 200) {
  return `<!doctype html><html lang="id"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${title}</title><body style="font:16px Arial,sans-serif;max-width:760px;margin:40px auto;padding:0 18px;line-height:1.5"><h2>${title}</h2>${body}</body></html>`;
}

module.exports = async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store, max-age=0");
  res.setHeader("Referrer-Policy", "no-referrer");
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("Content-Security-Policy", "default-src 'none'; style-src 'unsafe-inline'; form-action 'none'; base-uri 'none'");

  if (req.method !== "GET") {
    res.setHeader("Allow", "GET");
    return res.status(405).send("Method not allowed");
  }

  const { code, state, error } = req.query || {};
  if (error) return res.status(400).send(page("Koneksi dibatalkan", "<p>Google tidak menyelesaikan proses izin. Silakan coba lagi.</p>"));

  const cookies = Object.fromEntries((req.headers.cookie || "").split(";").map(v => {
    const i = v.trim().indexOf("=");
    return i < 0 ? ["", ""] : [v.trim().slice(0, i), v.trim().slice(i + 1)];
  }));
  const saved = cookies.drive_oauth_state || "";
  const dot = saved.indexOf(".");
  const savedState = dot >= 0 ? saved.slice(0, dot) : "";
  const savedSig = dot >= 0 ? saved.slice(dot + 1) : "";
  const secret = process.env.DRIVE_CLIENT_SECRET || "";
  const expected = crypto.createHmac("sha256", secret).update(String(state || "")).digest("hex");
  const a = Buffer.from(savedSig);
  const b = Buffer.from(expected);

  if (!code || !state || !secret || !savedState || savedState !== state || a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    res.setHeader("Set-Cookie", "drive_oauth_state=; HttpOnly; Secure; SameSite=Lax; Path=/api/drive; Max-Age=0");
    return res.status(400).send(page("Verifikasi gagal", "<p>Permintaan koneksi tidak valid atau sudah kedaluwarsa. Mulai ulang dari tombol koneksi.</p>"));
  }

  try {
    const params = new URLSearchParams({
      code: String(code),
      client_id: process.env.DRIVE_CLIENT_ID,
      client_secret: secret,
      redirect_uri: "https://rekap-modis-online-pc9a-b67q6cfle-tim-layout-cab-medan.vercel.app/api/drive/callback",
      grant_type: "authorization_code"
    });
    const tokenResponse = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: params
    });
    const tokens = await tokenResponse.json();
    res.setHeader("Set-Cookie", "drive_oauth_state=; HttpOnly; Secure; SameSite=Lax; Path=/api/drive; Max-Age=0");

    if (!tokenResponse.ok || !tokens.refresh_token) {
      return res.status(400).send(page("Token belum berhasil dibuat", "<p>Google tidak memberikan refresh token. Ulangi koneksi dengan akun admin yang benar dan pastikan izin akses diberikan.</p><p>Detail token tidak ditampilkan demi keamanan.</p>"));
    }

    const safeToken = String(tokens.refresh_token).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
    return res.status(200).send(page("Koneksi Google berhasil", "<p>Salin refresh token di bawah ini, lalu simpan langsung ke Vercel sebagai Environment Variable dengan nama <b>DRIVE_REFRESH_TOKEN</b>. Jangan kirim token ini melalui chat atau GitHub.</p><textarea readonly style='width:100%;min-height:110px;box-sizing:border-box'>" + safeToken + "</textarea><p>Setelah menyimpan di Vercel, hapus token dari clipboard dan tutup halaman ini.</p>"));
  } catch (_) {
    res.setHeader("Set-Cookie", "drive_oauth_state=; HttpOnly; Secure; SameSite=Lax; Path=/api/drive; Max-Age=0");
    return res.status(500).send(page("Koneksi gagal", "<p>Terjadi kesalahan saat menghubungkan Google. Silakan coba lagi.</p>"));
  }
};
