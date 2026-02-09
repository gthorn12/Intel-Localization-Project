// rtl-watch.js
(() => {
  // Languages that are typically written RTL
  const RTL_LANGS = new Set([
    "ar", "fa", "he", "ur", "ps", "sd", "ug", "yi", "dv", "ku", "ckb"
  ]);

  // Unicode ranges that indicate strong RTL characters (Arabic, Hebrew, etc.)
  const RTL_CHAR_REGEX = /[\u0591-\u07FF\u08A0-\u08FF\uFB1D-\uFDFD\uFE70-\uFEFF]/;

  // Debounce to avoid running too often while translate mutates DOM
  let rafId = null;
  const schedule = () => {
    if (rafId) return;
    rafId = requestAnimationFrame(() => {
      rafId = null;
      applyDirectionIfNeeded();
    });
  };

  function getLangCode() {
    // Prefer <html lang="xx">, but also check body lang if present
    const lang =
      document.documentElement.getAttribute("lang") ||
      document.body?.getAttribute("lang") ||
      "";
    return lang.trim().toLowerCase();
  }

  function isRtlFromLang(lang) {
    if (!lang) return false;
    const primary = lang.split("-")[0]; // e.g. "ar-EG" -> "ar"
    return RTL_LANGS.has(primary);
  }

  function isRtlFromTextHeuristic() {
    // Grab some visible text. Google Translate changes text nodes massively,
    // so this detects RTL even if lang doesn't update.
    const text =
      (document.body?.innerText || "")
        .replace(/\s+/g, " ")
        .trim()
        .slice(0, 2000); // limit work

    if (!text) return false;

    // Find the first "strong" letter-ish character and see if it's RTL
    for (let i = 0; i < text.length; i++) {
      const ch = text[i];
      // Skip common punctuation/digits/spaces quickly
      if (/[0-9\s.,;:!?'"()\-–—]/.test(ch)) continue;
      return RTL_CHAR_REGEX.test(ch);
    }
    return false;
  }

  function applyDirectionIfNeeded() {
    const langCode = getLangCode();
    const rtl = isRtlFromLang(langCode) || (!langCode && isRtlFromTextHeuristic());


    const desiredDir = rtl ? "rtl" : "ltr";
    const html = document.documentElement;

    // Only update if needed (avoids loops / churn)
    if (html.getAttribute("dir") !== desiredDir) {
      html.setAttribute("dir", desiredDir);
    }

    // Fallback: some CSS targets body direction; harmless if redundant
    if (document.body && document.body.getAttribute("dir") !== desiredDir) {
      document.body.setAttribute("dir", desiredDir);
    }

    // Optional: a class hook for custom RTL tweaks in CSS
    html.classList.toggle("is-rtl", rtl);
  }

  // 1) Run once on load
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", applyDirectionIfNeeded, { once: true });
  } else {
    applyDirectionIfNeeded();
  }

  // 2) Watch <html> attribute changes (lang/dir)
  const htmlObserver = new MutationObserver((mutations) => {
    for (const m of mutations) {
      if (m.type === "attributes" && (m.attributeName === "lang" || m.attributeName === "dir")) {
        schedule();
        return;
      }
    }
  });

  htmlObserver.observe(document.documentElement, {
    attributes: true,
    attributeFilter: ["lang", "dir"]
  });

  // 3) Watch the page text changing (Google Translate does this a lot)
  const bodyObserver = new MutationObserver(() => schedule());

  // If body isn't ready yet, wait for it
  const startBodyObserver = () => {
    if (!document.body) return;
    bodyObserver.observe(document.body, { childList: true, subtree: true, characterData: true });
  };

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", startBodyObserver, { once: true });
  } else {
    startBodyObserver();
  }

  // 4) If the user changes language via browser translation UI, some browsers fire popstate/hashchange
  window.addEventListener("popstate", schedule);
  window.addEventListener("hashchange", schedule);
})();
