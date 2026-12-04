export async function readInspectionPhoto(file: File) {
  if (!file.type.startsWith("image/")) {
    throw new Error("Choisissez une photo (JPEG, PNG ou WebP).");
  }
  const bitmap = await createImageBitmap(file);
  const maxEdge = 960;
  const scale = Math.min(1, maxEdge / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(bitmap.width * scale));
  canvas.height = Math.max(1, Math.round(bitmap.height * scale));
  const context = canvas.getContext("2d");
  if (!context) {
    bitmap.close();
    throw new Error("Impossible de préparer la photo sur cet appareil.");
  }
  context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  const dataUrl = canvas.toDataURL("image/jpeg", 0.72);
  if (dataUrl.length > 280_000) {
    throw new Error("La photo reste trop lourde. Cadrez plus près ou choisissez une autre image.");
  }
  return { name: file.name || "constat.jpg", dataUrl };
}
