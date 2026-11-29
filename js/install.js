let deferredPrompt = null;
let installBtn = null;

export function setupInstallUi(buttonEl) {
  installBtn = buttonEl;

  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferredPrompt = e;
    installBtn?.classList.remove('hidden');
  });

  installBtn?.addEventListener('click', async () => {
    if (!deferredPrompt) return;
    deferredPrompt.prompt();
    await deferredPrompt.userChoice;
    deferredPrompt = null;
    installBtn?.classList.add('hidden');
  });

  window.addEventListener('appinstalled', () => {
    installBtn?.classList.add('hidden');
    deferredPrompt = null;
  });
}

export function getDeferredInstallPrompt() {
  return deferredPrompt;
}

export function clearDeferredInstallPrompt() {
  deferredPrompt = null;
  installBtn?.classList.add('hidden');
}

export function isInstallAvailable() {
  return !!deferredPrompt;
}

export function isStandalonePwa() {
  return (
    window.matchMedia('(display-mode: standalone)').matches ||
    window.navigator.standalone === true
  );
}
