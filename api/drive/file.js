const { getDrive } = require("./_lib");

module.exports = async function handler(req, res) {
  if (req.method !== "GET") {
    res.setHeader("Allow", "GET");
    return res.status(405).end("Method not allowed");
  }
  try {
    const fileId = String(req.query.id || "");
    if (!/^[A-Za-z0-9_-]{10,}$/.test(fileId)) return res.status(400).end("ID file tidak valid.");
    const drive = await getDrive();
    const meta = await drive.files.get({
      fileId,
      fields: "id,name,mimeType,parents",
      supportsAllDrives: true
    });
    if (!(meta.data.parents || []).includes(process.env.DRIVE_FOLDER_ID)) {
      return res.status(404).end("Arsip tidak ditemukan.");
    }
    const download = req.query.download === "1";
    const safeName = String(meta.data.name || "layout").replace(/[\r\n"]/g, "_");
    res.setHeader("Content-Type", meta.data.mimeType || "application/octet-stream");
    res.setHeader("Content-Disposition", (download ? "attachment" : "inline") + "; filename*=UTF-8''" + encodeURIComponent(safeName));
    res.setHeader("Cache-Control", "private, no-store");
    const response = await drive.files.get({ fileId, alt: "media", supportsAllDrives: true }, { responseType: "stream" });
    response.data.on("error", () => { if (!res.headersSent) res.status(502); res.end(); });
    response.data.pipe(res);
  } catch (error) {
    return res.status(error.code === 404 ? 404 : 500).end("Tidak dapat membuka arsip.");
  }
};
