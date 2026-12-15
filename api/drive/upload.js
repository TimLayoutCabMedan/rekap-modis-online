const formidable = require("formidable");
const fs = require("fs");
const { getDrive, requireAdmin } = require("./_lib");

module.exports.config = { api: { bodyParser: false } };

module.exports = async function handler(req, res) {
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).json({ error: "Method not allowed" });
  }
  let tempFile;
  try {
    const adminEmail = await requireAdmin(req);
    const form = formidable({
      multiples: false,
      maxFiles: 1,
      maxFileSize: 20 * 1024 * 1024,
      allowEmptyFiles: false
    });
    const [fields, files] = await form.parse(req);
    const uploaded = Array.isArray(files.file) ? files.file[0] : files.file;
    if (!uploaded || !uploaded.filepath) return res.status(400).json({ error: "File tidak ditemukan." });
    tempFile = uploaded.filepath;
    const kdtk = String((Array.isArray(fields.kdtk) ? fields.kdtk[0] : fields.kdtk) || "").trim().toUpperCase();
    if (!/^[A-Z0-9]{4,6}$/.test(kdtk)) return res.status(400).json({ error: "KDTK tidak valid." });
    const drive = await getDrive();
    const result = await drive.files.create({
      requestBody: {
        name: String(uploaded.originalFilename || "layout").replace(/[\\/]/g, "_").slice(0, 180),
        parents: [process.env.DRIVE_FOLDER_ID],
        description: "Arsip Layout ACC ALL | KDTK " + kdtk
      },
      media: {
        mimeType: uploaded.mimetype || "application/octet-stream",
        body: fs.createReadStream(uploaded.filepath)
      },
      fields: "id,name,mimeType,size"
    });
    return res.status(200).json({
      id: result.data.id,
      name: result.data.name,
      mimeType: result.data.mimeType,
      size: result.data.size,
      uploadedBy: adminEmail
    });
  } catch (error) {
    const status = error.status || (error.code === 413 ? 413 : 500);
    return res.status(status).json({ error: status === 500 ? "Upload ke Google Drive gagal. Periksa konfigurasi koneksi Drive." : error.message });
  } finally {
    if (tempFile) {
      try { fs.unlinkSync(tempFile); } catch (_) {}
    }
  }
};
