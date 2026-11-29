/**
 * Public production URL used for share / QR code.
 * Leave empty to auto-detect from the current origin when not on localhost.
 * Example: 'https://hexadecodeur.github.io/karting-engineer/'
 */
export const PUBLIC_APP_URL = '';

export const APP_NAME = 'Kart Engineer';
export const DEVELOPER_NAME = 'Hexa Décodeur';
export const DEVELOPER_URL = 'https://hexadecodeur.fr/';
export const BACKUP_FORMAT_VERSION = 1;

function isLocalHost(hostname) {
  return (
    hostname === 'localhost' ||
    hostname === '127.0.0.1' ||
    hostname === '[::1]' ||
    hostname.endsWith('.local')
  );
}

/**
 * @returns {{ url: string|null, source: 'config'|'origin'|'missing', warning?: string }}
 */
export function resolvePublicUrl() {
  const configured = String(PUBLIC_APP_URL || '').trim();
  if (configured) {
    return { url: configured.replace(/\/?$/, '/'), source: 'config' };
  }

  if (typeof location !== 'undefined' && location.origin && !isLocalHost(location.hostname)) {
    const base = location.href.split('#')[0].replace(/index\.html$/i, '');
    const url = base.endsWith('/') ? base : `${base.replace(/\/?$/, '')}/`;
    return { url, source: 'origin' };
  }

  return {
    url: null,
    source: 'missing',
    warning:
      'URL publique non configurée. Renseigne PUBLIC_APP_URL dans js/config.js avant diffusion.'
  };
}
