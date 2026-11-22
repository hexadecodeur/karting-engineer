const MAX_SIDE = 1280;
const CROP_OUTPUT = 640;
const JPEG_QUALITY = 0.82;
const MAX_BYTES = 2 * 1024 * 1024;
const VIEWPORT = 280;

const objectUrls = new Set();

export function photoUrl(blob) {
  if (!blob) return null;
  const url = URL.createObjectURL(blob);
  objectUrls.add(url);
  return url;
}

export function revokePhotoUrl(url) {
  if (!url) return;
  URL.revokeObjectURL(url);
  objectUrls.delete(url);
}

export function revokeAllPhotoUrls() {
  for (const url of objectUrls) URL.revokeObjectURL(url);
  objectUrls.clear();
}

export function normalizePhotoShape(shape, fallback = 'square') {
  return shape === 'round' ? 'round' : shape === 'square' ? 'square' : fallback;
}

export function photoShapeClass(shape, fallback = 'square') {
  return normalizePhotoShape(shape, fallback) === 'round' ? 'photo-shape--round' : 'photo-shape--square';
}

function isJpegFile(file) {
  if (!file) return false;
  const type = (file.type || '').toLowerCase();
  if (type === 'image/jpeg' || type === 'image/jpg') return true;
  return /\.jpe?g$/i.test(file.name || '');
}

function loadImageFromBlob(blob) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(blob);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('Impossible de lire l’image'));
    };
    img.src = url;
  });
}

async function blobFromCanvas(canvas) {
  const blob = await new Promise((resolve, reject) => {
    canvas.toBlob(
      (b) => (b ? resolve(b) : reject(new Error('Compression échouée'))),
      'image/jpeg',
      JPEG_QUALITY
    );
  });
  if (blob.size > MAX_BYTES) {
    throw new Error('Image trop lourde après compression (max 2 Mo)');
  }
  return blob;
}

/** Downscale a JPEG file without cropping (legacy helper). */
export async function compressJpegFile(file) {
  if (!isJpegFile(file)) {
    throw new Error('JPEG uniquement (.jpg / .jpeg)');
  }

  const img = await loadImageFromBlob(file);
  let { width, height } = img;
  const scale = Math.min(1, MAX_SIDE / Math.max(width, height));
  width = Math.round(width * scale);
  height = Math.round(height * scale);

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  ctx.drawImage(img, 0, 0, width, height);
  return blobFromCanvas(canvas);
}

function coverScale(imgW, imgH, size) {
  return Math.max(size / imgW, size / imgH);
}

function clampPan(panX, panY, imgW, imgH, scale, size) {
  const drawW = imgW * scale;
  const drawH = imgH * scale;
  const minX = size - drawW;
  const minY = size - drawH;
  return {
    x: Math.min(0, Math.max(minX, panX)),
    y: Math.min(0, Math.max(minY, panY))
  };
}

/**
 * Modal crop/zoom editor.
 * @returns {Promise<{ blob: Blob, shape: 'round'|'square' }|null>}
 */
export function openPhotoCropper(sourceBlob, { shape = 'square' } = {}) {
  return new Promise(async (resolve) => {
    let img;
    try {
      img = await loadImageFromBlob(sourceBlob);
    } catch (err) {
      const { showToast } = await import('./ui.js');
      showToast(err.message || 'Image illisible');
      resolve(null);
      return;
    }

    let currentShape = normalizePhotoShape(shape, 'square');
    let zoom = 1;
    const base = coverScale(img.naturalWidth, img.naturalHeight, VIEWPORT);
    let panX = (VIEWPORT - img.naturalWidth * base) / 2;
    let panY = (VIEWPORT - img.naturalHeight * base) / 2;

    const backdrop = document.createElement('div');
    backdrop.className = 'modal-backdrop photo-crop-backdrop';
    backdrop.innerHTML = `
      <div class="modal photo-crop-modal" role="dialog" aria-modal="true" aria-label="Rogner la photo">
        <h2>Rogner / zoomer</h2>
        <p class="muted" style="margin:0">Déplace l’image, ajuste le zoom, choisis la forme.</p>
        <div class="photo-crop">
          <div class="photo-crop__viewport photo-shape--${currentShape}" data-crop-viewport>
            <canvas width="${VIEWPORT}" height="${VIEWPORT}" data-crop-canvas></canvas>
          </div>
          <div class="field">
            <label for="photo-zoom">Zoom</label>
            <input id="photo-zoom" type="range" min="1" max="3" step="0.01" value="1" />
          </div>
          <div class="field">
            <span class="photo-picker__label">Affichage</span>
            <div class="row photo-shape-toggle" role="group" aria-label="Forme d’affichage">
              <button type="button" class="btn btn--sm btn--secondary" data-shape="square">Carré</button>
              <button type="button" class="btn btn--sm btn--secondary" data-shape="round">Rond</button>
            </div>
          </div>
        </div>
        <div class="row" style="margin-top:12px">
          <button type="button" class="btn btn--ghost" data-crop-cancel>Annuler</button>
          <button type="button" class="btn" style="flex:1" data-crop-apply>Appliquer</button>
        </div>
      </div>
    `;

    document.body.appendChild(backdrop);

    const canvas = backdrop.querySelector('[data-crop-canvas]');
    const ctx = canvas.getContext('2d');
    const viewport = backdrop.querySelector('[data-crop-viewport]');
    const zoomInput = backdrop.querySelector('#photo-zoom');
    const shapeBtns = backdrop.querySelectorAll('[data-shape]');

    function scale() {
      return base * zoom;
    }

    function paint() {
      const s = scale();
      const clamped = clampPan(panX, panY, img.naturalWidth, img.naturalHeight, s, VIEWPORT);
      panX = clamped.x;
      panY = clamped.y;
      ctx.clearRect(0, 0, VIEWPORT, VIEWPORT);
      ctx.fillStyle = '#0a0c0f';
      ctx.fillRect(0, 0, VIEWPORT, VIEWPORT);
      ctx.drawImage(img, panX, panY, img.naturalWidth * s, img.naturalHeight * s);
    }

    function setShape(next) {
      currentShape = normalizePhotoShape(next, 'square');
      viewport.classList.toggle('photo-shape--round', currentShape === 'round');
      viewport.classList.toggle('photo-shape--square', currentShape === 'square');
      shapeBtns.forEach((btn) => {
        const active = btn.dataset.shape === currentShape;
        btn.classList.toggle('btn--secondary', !active);
      });
    }

    paint();

    zoomInput.addEventListener('input', () => {
      const prev = scale();
      const cx = VIEWPORT / 2;
      const cy = VIEWPORT / 2;
      const imgCx = (cx - panX) / prev;
      const imgCy = (cy - panY) / prev;
      zoom = Number(zoomInput.value);
      const next = scale();
      panX = cx - imgCx * next;
      panY = cy - imgCy * next;
      paint();
    });

    shapeBtns.forEach((btn) => {
      btn.addEventListener('click', () => setShape(btn.dataset.shape));
    });
    // Fix initial button classes
    setShape(currentShape);

    let dragging = false;
    let lastX = 0;
    let lastY = 0;

    const pointerScale = () => {
      const rect = canvas.getBoundingClientRect();
      return {
        x: rect.width ? canvas.width / rect.width : 1,
        y: rect.height ? canvas.height / rect.height : 1
      };
    };

    const onPointerDown = (e) => {
      dragging = true;
      lastX = e.clientX;
      lastY = e.clientY;
      viewport.setPointerCapture?.(e.pointerId);
    };
    const onPointerMove = (e) => {
      if (!dragging) return;
      const ps = pointerScale();
      panX += (e.clientX - lastX) * ps.x;
      panY += (e.clientY - lastY) * ps.y;
      lastX = e.clientX;
      lastY = e.clientY;
      paint();
    };
    const onPointerUp = () => {
      dragging = false;
    };

    viewport.addEventListener('pointerdown', onPointerDown);
    viewport.addEventListener('pointermove', onPointerMove);
    viewport.addEventListener('pointerup', onPointerUp);
    viewport.addEventListener('pointercancel', onPointerUp);

    const finish = (result) => {
      backdrop.remove();
      resolve(result);
    };

    backdrop.querySelector('[data-crop-cancel]').addEventListener('click', () => finish(null));
    backdrop.addEventListener('click', (e) => {
      if (e.target === backdrop) finish(null);
    });

    backdrop.querySelector('[data-crop-apply]').addEventListener('click', async () => {
      try {
        const s = scale();
        const sx = -panX / s;
        const sy = -panY / s;
        const side = VIEWPORT / s;
        const out = document.createElement('canvas');
        out.width = CROP_OUTPUT;
        out.height = CROP_OUTPUT;
        const octx = out.getContext('2d');
        octx.drawImage(img, sx, sy, side, side, 0, 0, CROP_OUTPUT, CROP_OUTPUT);
        const blob = await blobFromCanvas(out);
        finish({ blob, shape: currentShape });
      } catch (err) {
        const { showToast } = await import('./ui.js');
        showToast(err.message || 'Rogage impossible');
      }
    });
  });
}

/** Opens a file picker and returns a JPEG Blob after crop, or null if cancelled. */
export function pickAndCompressJpeg() {
  return pickAndEditJpeg().then((r) => r?.blob ?? null);
}

/**
 * Pick a JPEG then open the crop editor.
 * @returns {Promise<{ blob: Blob, shape: 'round'|'square' }|null>}
 */
export function pickAndEditJpeg({ shape = 'square' } = {}) {
  return new Promise((resolve, reject) => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'image/jpeg,image/jpg,.jpg,.jpeg';
    input.hidden = true;
    document.body.appendChild(input);

    const cleanup = () => input.remove();

    input.addEventListener('change', async () => {
      const file = input.files?.[0];
      cleanup();
      if (!file) {
        resolve(null);
        return;
      }
      try {
        if (!isJpegFile(file)) {
          throw new Error('JPEG uniquement (.jpg / .jpeg)');
        }
        // Mild downscale before crop if huge
        let source = file;
        const img = await loadImageFromBlob(file);
        if (Math.max(img.naturalWidth, img.naturalHeight) > MAX_SIDE) {
          source = await compressJpegFile(file);
        }
        resolve(await openPhotoCropper(source, { shape }));
      } catch (err) {
        reject(err);
      }
    });

    input.addEventListener('cancel', () => {
      cleanup();
      resolve(null);
    });

    input.click();
  });
}

/** HTML snippet for photo picker UI (preview filled later via bindPhotoPicker). */
export function photoPickerHtml({
  label = 'Photo JPEG',
  previewId = 'photo-preview',
  avatar = false,
  shape = null
} = {}) {
  const initialShape = normalizePhotoShape(shape, avatar ? 'round' : 'square');
  return `
    <div class="photo-picker" data-photo-picker data-default-shape="${initialShape}">
      <span class="photo-picker__label">${label}</span>
      <div class="photo-preview photo-shape--${initialShape}" id="${previewId}"></div>
      <div class="field" style="margin:0">
        <span class="photo-picker__label">Affichage</span>
        <div class="row photo-shape-toggle" role="group" aria-label="Forme d’affichage">
          <button type="button" class="btn btn--sm btn--secondary" data-photo-shape="square">Carré</button>
          <button type="button" class="btn btn--sm btn--secondary" data-photo-shape="round">Rond</button>
        </div>
      </div>
      <div class="row">
        <button type="button" class="btn btn--secondary btn--sm" data-photo-import>Importer JPEG</button>
        <button type="button" class="btn btn--ghost btn--sm" data-photo-crop hidden>Rogner</button>
        <button type="button" class="btn btn--ghost btn--sm" data-photo-clear>Retirer</button>
      </div>
    </div>
  `;
}

/**
 * Bind import/clear/crop/shape on a picker root.
 * Mutates `state.photo` (Blob|null) and `state.photoShape` ('round'|'square').
 */
export function bindPhotoPicker(
  pickerEl,
  state,
  { initialPhoto = null, initialShape = null, defaultShape = null } = {}
) {
  const fallback =
    defaultShape ||
    pickerEl.dataset.defaultShape ||
    'square';
  state.photo = initialPhoto ?? null;
  state.photoShape = normalizePhotoShape(initialShape ?? state.photoShape, fallback);

  const preview = pickerEl.querySelector('.photo-preview') || pickerEl.querySelector('[id]');
  const cropBtn = pickerEl.querySelector('[data-photo-crop]');
  const shapeBtns = pickerEl.querySelectorAll('[data-photo-shape]');
  let currentUrl = null;

  const syncShapeButtons = () => {
    shapeBtns.forEach((btn) => {
      const active = btn.dataset.photoShape === state.photoShape;
      btn.classList.toggle('btn--secondary', !active);
    });
    if (preview) {
      preview.classList.toggle('photo-shape--round', state.photoShape === 'round');
      preview.classList.toggle('photo-shape--square', state.photoShape === 'square');
    }
  };

  const paint = () => {
    if (currentUrl) {
      revokePhotoUrl(currentUrl);
      currentUrl = null;
    }
    syncShapeButtons();
    if (cropBtn) cropBtn.hidden = !state.photo;
    if (!preview) return;
    if (state.photo) {
      currentUrl = photoUrl(state.photo);
      preview.innerHTML = `<img src="${currentUrl}" alt="Aperçu" />`;
      preview.classList.add('has-photo');
    } else {
      preview.innerHTML = `<span class="muted">Aucune photo</span>`;
      preview.classList.remove('has-photo');
    }
  };

  paint();

  const onImport = async () => {
    try {
      const result = await pickAndEditJpeg({ shape: state.photoShape });
      if (!result) return;
      state.photo = result.blob;
      state.photoShape = result.shape;
      paint();
    } catch (err) {
      const { showToast } = await import('./ui.js');
      showToast(err.message || 'Import impossible');
    }
  };

  const onCrop = async () => {
    if (!state.photo) return;
    try {
      const result = await openPhotoCropper(state.photo, { shape: state.photoShape });
      if (!result) return;
      state.photo = result.blob;
      state.photoShape = result.shape;
      paint();
    } catch (err) {
      const { showToast } = await import('./ui.js');
      showToast(err.message || 'Rogage impossible');
    }
  };

  const onClear = () => {
    state.photo = null;
    paint();
  };

  shapeBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      state.photoShape = normalizePhotoShape(btn.dataset.photoShape, fallback);
      paint();
    });
  });

  pickerEl.querySelector('[data-photo-import]')?.addEventListener('click', onImport);
  cropBtn?.addEventListener('click', onCrop);
  pickerEl.querySelector('[data-photo-clear]')?.addEventListener('click', onClear);

  return {
    getPhoto: () => state.photo,
    getShape: () => state.photoShape,
    destroy: () => {
      if (currentUrl) revokePhotoUrl(currentUrl);
    }
  };
}

export function thumbImgHtml(
  blob,
  { className = 'photo-thumb', alt = '', shape = 'square' } = {}
) {
  if (!blob) return '';
  const url = photoUrl(blob);
  const shapeCls = photoShapeClass(shape);
  return `<img class="${className} ${shapeCls}" src="${url}" alt="${alt}" />`;
}
