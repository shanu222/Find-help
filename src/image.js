// Shrinks photos on the device before upload (faster, cheaper, works on slow mobile data).
export async function shrinkImage(file, max = 1280, quality = 0.82) {
  if (!/^image\//.test(file.type)) throw new Error('Choose a photo (JPG or PNG).');
  if (file.size > 25 * 1024 * 1024) throw new Error('That photo is too large.');
  let bmp;
  try { bmp = await createImageBitmap(file, { imageOrientation: 'from-image' }); } catch (e) {
    bmp = await new Promise((res, rej) => { const img = new Image(); img.onload = () => res(img); img.onerror = () => rej(new Error('This photo could not be opened.')); img.src = URL.createObjectURL(file); });
  }
  const w = bmp.width; const h = bmp.height; const s = Math.min(1, max / Math.max(w, h));
  const c = document.createElement('canvas'); c.width = Math.round(w * s); c.height = Math.round(h * s);
  const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(bmp, 0, 0, c.width, c.height);
  const blob = await new Promise((res) => c.toBlob(res, 'image/jpeg', quality));
  if (!blob) throw new Error('This photo could not be processed.');
  return blob;
}
