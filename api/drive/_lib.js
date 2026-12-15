const { google } = require("googleapis");
const { OAuth2Client } = require("google-auth-library");

const ADMIN_EMAILS = new Set([
  "cabangmedanindomaret@gmail.com",
  "layouttokoindomaretmedan@gmail.com"
]);

function oauthClient() {
  const { DRIVE_CLIENT_ID, DRIVE_CLIENT_SECRET, DRIVE_REFRESH_TOKEN } = process.env;
  if (!DRIVE_CLIENT_ID || !DRIVE_CLIENT_SECRET || !DRIVE_REFRESH_TOKEN) {
    throw new Error("Konfigurasi Google Drive belum lengkap di Vercel.");
  }
  const client = new google.auth.OAuth2(
    DRIVE_CLIENT_ID,
    DRIVE_CLIENT_SECRET,
    "https://rekap-modis-online-pc9a-b67q6cfle-tim-layout-cab-medan.vercel.app/api/drive/callback"
  );
  client.setCredentials({ refresh_token: DRIVE_REFRESH_TOKEN });
  return client;
}

async function getDrive() {
  return google.drive({ version: "v3", auth: oauthClient() });
}

async function requireAdmin(req) {
  const header = req.headers.authorization || "";
  const match = header.match(/^Bearer\s+(.+)$/i);
  if (!match) {
    const err = new Error("Silakan login dengan akun admin.");
    err.status = 401;
    throw err;
  }
  const verifier = new OAuth2Client(process.env.DRIVE_CLIENT_ID);
  const ticket = await verifier.verifyIdToken({
    idToken: match[1],
    audience: process.env.DRIVE_CLIENT_ID
  });
  const payload = ticket.getPayload() || {};
  const email = String(payload.email || "").toLowerCase();
  if (!payload.email_verified || !ADMIN_EMAILS.has(email)) {
    const err = new Error("Akun ini tidak memiliki izin upload arsip.");
    err.status = 403;
    throw err;
  }
  return email;
}

module.exports = { getDrive, requireAdmin };
