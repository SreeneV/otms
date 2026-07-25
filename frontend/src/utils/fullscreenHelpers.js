export const getFullscreenElement = () =>
  document.fullscreenElement ||
  document.webkitFullscreenElement ||
  document.msFullscreenElement ||
  null;

export const requestFullscreen = (el) => {
  const request = el.requestFullscreen || el.webkitRequestFullscreen || el.msRequestFullscreen;
  if (request) {
    return request.call(el).catch(() => {
      // Some browsers reject requestFullscreen outside a direct user gesture -
      // the "click to continue" button in the lockdown overlay provides that gesture.
    });
  }
  return Promise.resolve();
};

export const exitFullscreen = () => {
  const exit = document.exitFullscreen || document.webkitExitFullscreen || document.msExitFullscreen;
  if (exit && getFullscreenElement()) {
    return exit.call(document).catch(() => {});
  }
  return Promise.resolve();
};

// The Keyboard Lock API (Chromium-based browsers only, fullscreen-only). Included
// because it's free to call and harmless, but in an ordinary browser tab it does
// NOT prevent Escape from exiting fullscreen - that protection only holds in
// managed/kiosk Chrome deployments, not a normal tab a student would be using.
export const lockReservedKeys = () => {
  if (navigator.keyboard && typeof navigator.keyboard.lock === "function") {
    navigator.keyboard.lock().catch(() => {
      // Not supported/permitted in this context - the rest of the lockdown still applies.
    });
  }
};

export const unlockReservedKeys = () => {
  if (navigator.keyboard && typeof navigator.keyboard.unlock === "function") {
    navigator.keyboard.unlock();
  }
};
