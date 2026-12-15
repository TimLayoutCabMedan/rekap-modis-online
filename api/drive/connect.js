const crypto = require("crypto");

module.exports = async function handler(req, res) {
  if (req.method !== "GET") {
    res.setHeader("Allow", "GET");
    return res.status(405).send("Method not allowed");
  }

  const clientId = process.env.DRIVE_CLIENT_ID;
  const clientSecret = process.env.DRIVE_CLIENT_SECRET;
  if (!clientId || !clientSecret) {
    return res.status(500).send("Konfigurasi OAuth belum lengkap di Vercel.");
  }

  const redirectUri = "https://rekap-modis-online-pc9a-b67q6cfle-tim-layout-cab-medan.vercel.app/api/drive/callback";
  const state = crypto.randomBytes(32).toString("hex");
  const signature = crypto.createHmac("sha256", clientSecret).update(state).digest("hex");
  res.setHeader("Set-Cookie", `drive_oauth_state=${state}.${signature}; HttpOnly; Secure; SameSite=Lax; Path=/api/drive; Max-Age=600`);
  res.setHeader("Cache-Control", "no-store");

  const params = new URLSearchParams({
    client_id: clientId,
    redirect_uri: redirectUri,
    response_type: "code",
    access_type: "offline",
    prompt: "consent",
    scope: "https://www.googleapis.com/auth/drive",
    state
  });

  return res.redirect(302, "https://accounts.google.com/o/oauth2/v2/auth?" + params.toString());
};
