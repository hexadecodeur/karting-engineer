/**
 * Thin wrapper around vendored qrcode-generator (global `qrcode`).
 * Generates QR codes locally — URL is never sent to a third-party service.
 */

function getQrFactory() {
  if (typeof qrcode === 'function') return qrcode;
  throw new Error('Générateur QR indisponible');
}

/**
 * Draw a QR code for `text` into a canvas element.
 * @param {HTMLCanvasElement} canvas
 * @param {string} text
 * @param {{ cellSize?: number, margin?: number }} [opts]
 */
export function drawQrToCanvas(canvas, text, opts = {}) {
  const cellSize = opts.cellSize || 4;
  const margin = opts.margin ?? 2;
  const factory = getQrFactory();

  let qr = factory(0, 'M');
  qr.addData(String(text));
  qr.make();

  const count = qr.getModuleCount();
  const size = (count + margin * 2) * cellSize;
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, size, size);
  ctx.fillStyle = '#000000';

  for (let row = 0; row < count; row++) {
    for (let col = 0; col < count; col++) {
      if (qr.isDark(row, col)) {
        ctx.fillRect(
          (col + margin) * cellSize,
          (row + margin) * cellSize,
          cellSize,
          cellSize
        );
      }
    }
  }
}
