// Detects whether the current browser is genuinely Google Chrome, as opposed to
// Chromium-based lookalikes (Edge, Opera, Brave, Samsung Internet) or unrelated
// browsers (Firefox, Safari) - all of which include "Chrome" somewhere in their
// user-agent string, so a naive check would misidentify them.
//
// Like any user-agent based check, this is a UX-level signal, not a security
// boundary: user agents are just strings the browser sends, and can be freely
// changed (e.g. via browser dev tools or extensions) by anyone who wants to
// bypass it. Use it to guide honest users toward a supported browser, not as
// an anti-tampering measure.
export const detectBrowser = () => {
  const ua = navigator.userAgent || "";

  const isEdge = /Edg\//.test(ua);
  const isOpera = /OPR\//.test(ua) || /Opera/.test(ua);
  const isSamsung = /SamsungBrowser/.test(ua);
  const isFirefox = /Firefox\//.test(ua);
  const isBrave = typeof navigator.brave !== "undefined";
  const isSafari = /Safari\//.test(ua) && !/Chrome\/|CriOS\/|Chromium\//.test(ua);
  const hasChromeToken = /Chrome\/|CriOS\/|Chromium\//.test(ua);

  const isChrome = hasChromeToken && !isEdge && !isOpera && !isSamsung && !isBrave;

  let detectedName = "an unrecognized browser";
  if (isChrome) detectedName = "Google Chrome";
  else if (isEdge) detectedName = "Microsoft Edge";
  else if (isOpera) detectedName = "Opera";
  else if (isSamsung) detectedName = "Samsung Internet";
  else if (isBrave) detectedName = "Brave";
  else if (isFirefox) detectedName = "Mozilla Firefox";
  else if (isSafari) detectedName = "Safari";

  return { isChrome, detectedName };
};
