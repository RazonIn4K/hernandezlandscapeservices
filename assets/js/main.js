const modal = document.getElementById("customModal");
const modalContent = modal ? modal.querySelector(".modal-content") : null;
let lastFocusedElement = null;
const modalBackground = new Set();
const resultQueue = [];
let waitingOnNativeDialog = null;

function canRestoreFocus(element) {
  return element instanceof HTMLElement && element.isConnected &&
    element !== document.body && element !== document.documentElement &&
    !element.matches(":disabled") && !element.closest("[inert]") &&
    element.getClientRects().length > 0 && getComputedStyle(element).visibility !== "hidden";
}

// Keep a late addition to the page, such as the storm notice, out of reach
// while a result covers it.
function coverPage() {
  for (const element of document.body.children) {
    if (element instanceof HTMLElement && element !== modal && !element.inert) {
      element.inert = true;
      modalBackground.add(element);
    }
  }
}
const lateAdditions = new MutationObserver(coverPage);

function addLeadResponseInstructions(formData) {
  // The storm form marks its Spanish requests the same way, so the crew knows
  // which language to call back in.
  if (document.documentElement.lang === "es") {
    formData.set("subject", `${formData.get("subject") || "New Quote Request"} (ES)`);
  }
  const email = String(formData.get("email") || "").trim();
  if (email) {
    formData.set("email", email);
    formData.set("replyto", email);
    formData.set("response_instructions", "Reply to the customer's email, or call/text their phone. / Responda al correo del cliente o llame/envie un mensaje a su telefono.");
    return;
  }
  const subject = String(formData.get("subject") || "New Quote Request");
  formData.set("subject", `[CALL/TEXT - LLAMAR] ${subject}`);
  formData.set("response_instructions", "NO CUSTOMER EMAIL: Call or text the phone listed below. Replying to this notification will NOT reach the customer. / SIN CORREO DEL CLIENTE: Llame o envie un mensaje al telefono indicado. Responder a esta notificacion NO contacta al cliente.");
}

function showModal(message, options = {}) {
  if (!modal || !modalContent) {
    console.warn("Modal elements unavailable.");
    return;
  }
  resultQueue.push({ message, options });
  presentNextResult();
}

function presentNextResult() {
  if (!resultQueue.length || !modal.classList.contains("hidden")) return;

  // A native modal lives in the browser's top layer. A result beneath it
  // would be inaccessible, and marking the native dialog inert would strand
  // the visitor. Finish their current interaction first, then show the result.
  const nativeDialog = document.querySelector("dialog[open]");
  if (nativeDialog) {
    if (waitingOnNativeDialog !== nativeDialog) {
      waitingOnNativeDialog = nativeDialog;
      nativeDialog.addEventListener("close", () => {
        waitingOnNativeDialog = null;
        presentNextResult();
      }, { once: true });
    }
    return;
  }

  const { message, options: { showCall = false, offerPhotos = false, returnFocus = null } } = resultQueue.shift();
  // A submit button is disabled during the request, which can move focus to
  // body. Remember the actual submitter in that case; if the visitor moved
  // focus while waiting, restore their newer location instead.
  if (modal.classList.contains("hidden")) {
    const active = document.activeElement;
    lastFocusedElement = canRestoreFocus(active) ? active : returnFocus;
  }
  document.getElementById("modalMessage").textContent = message;
  // Round 4 J1: a failed request always offers both ways to reach the crew.
  ["modalCallAction", "modalTextAction"].forEach((id) => {
    const action = document.getElementById(id);
    if (action) {
      action.classList.toggle("hidden", !showCall);
    }
  });
  // A sent request offers one next step: photos by text help the crew quote it.
  const textAction = document.getElementById("modalTextAction");
  if (textAction) {
    textAction.classList.toggle("hidden", !showCall && !offerPhotos);
    textAction.textContent = offerPhotos
      ? getMessage("modal.textPhotos", "Text photos of the job")
      : getMessage("quote.textLabel", "Send a Text");
    // "?&body=" is read by both iPhone and Android; an app that ignores it
    // still opens a text to the same number.
    const photoText = offerPhotos ? getMessage("modal.photoText", "Photos for my quote request:") : "";
    textAction.setAttribute("href", `sms:+18155011478${photoText ? `?&body=${encodeURIComponent(`${photoText} `)}` : ""}`);
  }
  modal.classList.remove("hidden");
  modal.style.display = "flex";
  modalContent.setAttribute("tabindex", "-1");
  modalContent.focus();
  // A previous result may have been read to the bottom on a short screen.
  modalContent.scrollTop = 0;
  // aria-modal tells assistive technology about the dialog; inert also makes
  // the underlying page unavailable to pointer and programmatic focus.
  coverPage();
  lateAdditions.observe(document.body, { childList: true });
}

function hideModal() {
  if (!modal || !modalContent || modal.classList.contains("hidden")) {
    return;
  }
  modal.classList.add("hidden");
  modal.style.display = "none";
  lateAdditions.disconnect();
  // Restore only the background nodes we changed, not nodes already inert.
  for (const element of modalBackground) element.inert = false;
  modalBackground.clear();
  const target = canRestoreFocus(lastFocusedElement)
    ? lastFocusedElement
    : document.getElementById("quoteFormCard");
  (canRestoreFocus(target) ? target : document.getElementById("main-content"))?.focus();
  lastFocusedElement = null;
  // Keep separately completed requests ordered instead of overwriting an
  // outcome that the visitor has not yet read.
  presentNextResult();
}

if (modalContent) {
  modalContent.addEventListener("keydown", (event) => {
    if (event.key !== "Tab") {
      return;
    }
    const focusableSelectors = [
      "a[href]",
      "button:not([disabled])",
      "textarea:not([disabled])",
      "input:not([disabled])",
      '[tabindex]:not([tabindex="-1"])',
    ];
    const focusableElements = Array.from(modalContent.querySelectorAll(
      focusableSelectors.join(","),
    )).filter((element) => element.getClientRects().length > 0 && getComputedStyle(element).visibility !== "hidden");
    if (!focusableElements.length) {
      event.preventDefault();
      return;
    }
    const firstEl = focusableElements[0];
    const lastEl = focusableElements[focusableElements.length - 1];
    if (event.shiftKey && (document.activeElement === firstEl || document.activeElement === modalContent)) {
      event.preventDefault();
      lastEl.focus();
    } else if (!event.shiftKey && document.activeElement === lastEl) {
      event.preventDefault();
      firstEl.focus();
    }
  });
}

document.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && modal && !modal.classList.contains("hidden")) {
    hideModal();
  }
});

const getSiteI18n = () => window.siteI18n || null;
const getMessage = (key, fallback) => {
  const siteI18n = getSiteI18n();
  if (siteI18n && typeof siteI18n.t === "function") {
    const value = siteI18n.t(key);
    if (value) {
      return value;
    }
  }
  return fallback;
};

const SERVICE_PREFILLS = {
  "lawn-care": {
    value: "lawn-care",
    labelKey: "quote.select.lawn",
    fallbackLabel: "Lawn Care",
  },
  "multiple-services": {
    value: "multiple-services",
    labelKey: "quote.select.multiple",
    fallbackLabel: "Multiple Services",
  },
  "tree-service": {
    value: "tree-service",
    labelKey: "quote.select.tree",
    fallbackLabel: "Tree Service",
  },
  landscaping: {
    value: "landscaping",
    labelKey: "quote.select.landscaping",
    fallbackLabel: "Landscaping",
  },
  "snow-removal": {
    value: "snow-removal",
    labelKey: "quote.select.snow",
    fallbackLabel: "Snow Removal",
  },
  "leaf-removal": {
    value: "leaf-removal",
    labelKey: "quote.select.leaf",
    fallbackLabel: "Leaf Removal",
  },
  "gutter-cleaning": {
    value: "gutter-cleaning",
    labelKey: "quote.select.gutter",
    fallbackLabel: "Gutter Cleaning",
  },
  "pressure-washing": {
    value: "pressure-washing",
    labelKey: "quote.select.pressure",
    fallbackLabel: "Pressure Washing",
  },
};

const quotePrefillNotice = document.getElementById("quotePrefillNotice");
const quotePrefillText = document.getElementById("quotePrefillText");
const quotePrefillStatus = document.getElementById("quotePrefillStatus");
let activePrefillService = null;

function renderQuotePrefillNotice(serviceKey) {
  if (!quotePrefillNotice || !quotePrefillText) {
    return;
  }

  const prefill = serviceKey ? SERVICE_PREFILLS[serviceKey] : null;
  if (!prefill) {
    quotePrefillText.textContent = "";
    quotePrefillNotice.classList.add("hidden");
    if (quotePrefillStatus) quotePrefillStatus.textContent = "";
    return;
  }

  const label = getMessage(prefill.labelKey, prefill.fallbackLabel);
  const message = `${getMessage("quote.prefill.prefix", "Selected service:")} ${label}`;
  quotePrefillText.textContent = message;
  quotePrefillNotice.classList.remove("hidden");
  if (quotePrefillStatus && quotePrefillStatus.textContent !== message) {
    quotePrefillStatus.textContent = message;
  }
}

function applyQuotePrefill(serviceKey) {
  const prefill = SERVICE_PREFILLS[serviceKey];
  const contactService = document.getElementById("contactService");

  if (!prefill || !contactService) {
    return false;
  }

  const optionExists = Array.from(contactService.options).some(
    (option) => option.value === prefill.value,
  );
  if (!optionExists) {
    return false;
  }

  contactService.value = prefill.value;
  contactService.classList.remove("border-red-500");
  activePrefillService = serviceKey;
  renderQuotePrefillNotice(serviceKey);
  contactService.dispatchEvent(new Event("change", { bubbles: true }));
  return true;
}

function scrollElementBelowHeader(elementId) {
  const target = document.getElementById(elementId);
  if (!target) {
    return;
  }

  const header = document.getElementById("header");
  const headerHeight = header ? header.getBoundingClientRect().height : 0;
  const top = Math.max(target.getBoundingClientRect().top + window.scrollY - headerHeight - 16, 0);
  // Even a scroll to the current pixel can interrupt pending wheel input.
  // Ignore fractional rounding after the browser has aligned the form.
  if (Math.abs(top - window.scrollY) < 1) return;
  window.scrollTo({ top, behavior: "instant" });
}

const quoteFormTarget = "quoteFormCard";
const isQuoteFormHash = () =>
  window.location.hash === "#quote" || window.location.hash === "#quoteFormCard";

let cancelActiveScrollStabilizer = null;

function scheduleScrollElementBelowHeader(elementId) {
  cancelActiveScrollStabilizer?.();
  let cancelled = false;
  let observer = null;
  let frame = null;
  let onLoad = null;
  const timers = new Set();
  const form = document.getElementById(elementId)?.querySelector("form");
  const interactionEvents = ["wheel", "touchstart", "keydown", "pointerdown"];
  const cancel = () => {
    cancelled = true;
    observer?.disconnect();
    if (frame !== null) window.cancelAnimationFrame(frame);
    timers.forEach((timer) => window.clearTimeout(timer));
    timers.clear();
    if (onLoad) window.removeEventListener("load", onLoad);
    interactionEvents.forEach((name) => window.removeEventListener(name, cancel, true));
    form?.removeEventListener("focusin", cancel);
    form?.removeEventListener("input", cancel);
    if (cancelActiveScrollStabilizer === cancel) cancelActiveScrollStabilizer = null;
  };
  cancelActiveScrollStabilizer = cancel;
  const scrollToElement = () => {
    if (!cancelled) scrollElementBelowHeader(elementId);
  };
  const later = (callback, delay) => {
    const timer = window.setTimeout(() => {
      timers.delete(timer);
      if (!cancelled) callback();
    }, delay);
    timers.add(timer);
  };

  frame = window.requestAnimationFrame(() => {
    frame = null;
    scrollToElement();
  });
  later(scrollToElement, 150);
  // Layout settling can move the form while fonts and photos load. Stop as
  // soon as the visitor interacts so queued callbacks cannot pull them back.
  interactionEvents.forEach((name) => window.addEventListener(name, cancel, { capture: true, passive: true }));
  // Assistive navigation and autofill may enter a field without a tap or key.
  // Listen inside the form so focusing the enclosing region still aligns it.
  form?.addEventListener("focusin", cancel);
  form?.addEventListener("input", cancel);
  later(cancel, 2500);
  if ("ResizeObserver" in window && document.body) {
    observer = new ResizeObserver(scrollToElement);
    observer.observe(document.body);
  }

  if (document.readyState === "complete") {
    later(scrollToElement, 350);
    return;
  }

  onLoad = () => {
    later(scrollToElement, 0);
    later(scrollToElement, 350);
  };
  window.addEventListener("load", onLoad, { once: true });
}

document.querySelectorAll("[data-prefill-service], [data-yard-cta]").forEach((link) => {
  link.addEventListener("click", (event) => {
    // Keep native new-tab behavior and links to other pages. A service link on
    // this home page should carry the visitor's draft into the form in place.
    if (
      event.defaultPrevented || event.button !== 0 || event.metaKey ||
      event.ctrlKey || event.shiftKey || event.altKey ||
      (link.target && link.target !== "_self") ||
      link.origin !== window.location.origin ||
      link.pathname !== window.location.pathname ||
      !document.getElementById("contactForm")
    ) {
      return;
    }
    if (link.hash !== "#quote" && link.hash !== "#quoteFormCard") {
      return;
    }

    const serviceKey = link.getAttribute("data-prefill-service");
    if (serviceKey && !applyQuotePrefill(serviceKey)) {
      return;
    }

    event.preventDefault();
    const nextUrl = new URL(window.location.href);
    // Retain campaign parameters. The yard picker applies its final service
    // after this listener, so its anchor only changes the fragment.
    if (serviceKey && !link.hasAttribute("data-yard-cta")) {
      nextUrl.searchParams.set("service", serviceKey);
    }
    nextUrl.hash = link.hash;
    if (nextUrl.href !== window.location.href) {
      window.history.replaceState(window.history.state, "", nextUrl);
    }
    document.getElementById(quoteFormTarget)?.focus({ preventScroll: true });
    scheduleScrollElementBelowHeader(quoteFormTarget);
  });
});

const quoteParams = new URLSearchParams(window.location.search);
const requestedService = quoteParams.get("service");
const requestedYard = quoteParams.get("yard");
const requestedTown = quoteParams.get("town");
if (requestedService) {
  applyQuotePrefill(requestedService);
}
// Carry only the leaf planner's published options into the editable quote.
if (requestedService === "leaf-removal" && quoteParams.has("cleanup")) {
  const projectDetails = document.getElementById("projectDetails");
  const spanish = document.documentElement.lang === "es";
  const selections = new Set(quoteParams.getAll("cleanup"));
  const tasks = [
    ["lawn", spanish ? "Quitar las hojas del césped" : "Clear leaves from the lawn"],
    ["beds", spanish ? "Quitar las hojas de las jardineras" : "Clear leaves from garden beds"],
    ["haul", spanish ? "Incluir el retiro de hojas y residuos" : "Include haul-away of leaves and yard debris"],
  ].filter(([key]) => selections.has(key));

  if (projectDetails && !projectDetails.value.trim() && tasks.length) {
    projectDetails.value = tasks.map(([, label]) => label).join("\n");
  }
}
if ((requestedService || requestedYard || requestedTown) && isQuoteFormHash()) {
  scheduleScrollElementBelowHeader(quoteFormTarget);
}

const languageApi = getSiteI18n();
if (languageApi && typeof languageApi.onChange === "function") {
  languageApi.onChange(() => {
    renderQuotePrefillNotice(activePrefillService);
  });
}

window.addEventListener("scroll", function () {
  const header = document.getElementById("header");
  if (header) {
    header.classList.toggle("header-scrolled", window.scrollY > 100);
  }
  const backToTopBtn = document.getElementById("backToTopBtn");
  if (backToTopBtn) {
    backToTopBtn.classList.toggle("show", window.scrollY > 300);
  }
});

// One divider for both the gallery and the homepage. The left side is "before".
function initComparison(slider) {
  const handle = slider.querySelector(".slider-handle");
  if (!handle || !slider.querySelector(".after-image")) return;
  const spanish = document.documentElement.lang === "es";
  const choices = document.createElement("div");
  choices.className = "comparison-choices";
  choices.setAttribute("role", "group");
  choices.setAttribute("aria-label", spanish ? "Comparar fotos" : "Compare photos");
  const labels = spanish ? ["Antes", "Ambas", "Después"] : ["Before", "Split", "After"];
  const buttons = [100, 50, 0].map((value, index) => {
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = labels[index];
    if (spanish && value === 50) button.setAttribute("aria-label", "Ambas fotos, vista dividida");
    button.value = value;
    button.setAttribute("aria-controls", slider.id);
    button.addEventListener("click", (event) => update(value, event.detail > 0));
    choices.append(button);
    return button;
  });

  let current;
  function update(value, animate = false) {
    const position = Math.round(Math.max(0, Math.min(100, value)));
    slider.classList.toggle("compare-ease", animate);
    if (position === current) return;
    current = position;
    slider.style.setProperty("--split", `${position}%`);
    handle.setAttribute("aria-valuenow", String(position));
    handle.setAttribute("aria-valuetext",
      getMessage("gallery.slider.value", "Comparison divider at {{value}}%")
        .replace("{{value}}", String(position)),
    );
    for (const button of buttons) {
      button.setAttribute("aria-pressed", String(Number(button.value) === position));
    }
  }

  // Measure once per gesture. A vertical scroll over the photo never moves the line.
  let drag;
  const percentage = (x) => ((x - drag.left) / drag.width) * 100;
  slider.addEventListener("pointerdown", (event) => {
    if (!event.isPrimary || event.button !== 0) return;
    const { left, width } = slider.getBoundingClientRect();
    drag = { id: event.pointerId, left, width, x: event.clientX, y: event.clientY };
    slider.setPointerCapture(event.pointerId);
    if (event.pointerType === "mouse") handle.focus({ preventScroll: true });
  });
  slider.addEventListener("pointermove", (event) => {
    if (drag?.id !== event.pointerId) return;
    if (!drag.moved) {
      const dx = Math.abs(event.clientX - drag.x);
      if (dx < 4 || dx < Math.abs(event.clientY - drag.y)) return;
      drag.moved = true;
    }
    update(percentage(event.clientX));
  });
  slider.addEventListener("pointerup", (event) => {
    if (drag?.id !== event.pointerId) return;
    if (drag.moved || Math.abs(event.clientY - drag.y) < 8) {
      update(percentage(event.clientX), !drag.moved);
    }
    drag = null;
  });
  function cancel(event) {
    if (drag?.id === event.pointerId) drag = null;
  }
  slider.addEventListener("pointercancel", cancel);
  slider.addEventListener("lostpointercapture", cancel);
  handle.addEventListener("keydown", (event) => {
    const keys = {
      ArrowLeft: current - 5, ArrowDown: current - 5,
      ArrowRight: current + 5, ArrowUp: current + 5,
      PageDown: current - 10, PageUp: current + 10, Home: 0, End: 100,
    };
    if (!Object.hasOwn(keys, event.key)) return;
    event.preventDefault();
    update(keys[event.key]);
  });

  update(50);
  slider.classList.add("compare-ready");
  slider.parentElement.after(choices);
}

document.querySelectorAll(".before-after-slider").forEach(initComparison);

const quoteResult = document.getElementById("quoteResult");
let lastInstantEstimate = null;
let lastRangeNote = "";
// NOTE: do NOT add a "ccemail" field to the Web3Forms payload — it is a Pro-only
// feature and the API hard-rejects the whole submission with 400 on free tier
// (every lead bounced 2026-06-23 → 2026-07-08 because of this).
const SPAM_PHRASE_PATTERNS = [
  /ai agent/i,
  /ai implementation/i,
  /convert them/i,
  /getdandy/i,
  /google business profile/i,
  /schedule-a-chat/i,
  /trained it on/i,
  /unsubscribe/i,
  /15 minutes today or tomorrow/i,
];

function countUrls(value) {
  return (value.match(/https?:\/\/|www\./gi) || []).length;
}

function hasTenPhoneDigits(field) {
  return String(field?.value || "").replace(/\D/g, "").length >= 10;
}

/**
 * Classify a lead submission.
 * - "block": high-confidence bot signals (honeypot field or botcheck box) are
 *   never sent; the bot sees a fake success so it does not retry.
 * - "flag": timing and content heuristics are delivered with a warning so fast
 *   autofill, unusual real requests, and false-positive phrase matches are never
 *   silently lost. Provider-side controls should protect submission quota.
 * - "ok": clean lead, sent as-is.
 */
function classifyLeadSpam(formData) {
  const message = String(formData.get("message") || "");
  const email = String(formData.get("email") || "");
  const website = String(formData.get("website") || "");
  const botcheck = formData.get("botcheck");
  const formLoadedAt = Number(formData.get("form_loaded_at") || 0);
  const submittedTooFast =
    Number.isFinite(formLoadedAt) &&
    formLoadedAt > 0 &&
    Date.now() - formLoadedAt < 1500;

  if (website.trim() || botcheck) {
    return "block";
  }

  let spamScore = 0;
  if (submittedTooFast) spamScore += 2;
  if (countUrls(message) >= 3) spamScore += 2;
  else if (countUrls(message) === 2) spamScore += 1; // two links alone needs a second signal to trip
  if (/getdandy/i.test(email)) spamScore += 2;

  for (const pattern of SPAM_PHRASE_PATTERNS) {
    if (pattern.test(message)) spamScore += 1;
  }

  return spamScore >= 2 ? "flag" : "ok";
}

function handoffInstantEstimateToContactForm() {
  if (!lastInstantEstimate) {
    return false;
  }

  const propertyAddress = document.getElementById("propertyAddress");
  const isOwner = document.getElementById("isOwner");
  const instantBestTime = document.getElementById("instantBestTime");
  const instantName = document.getElementById("instantName");
  const instantPhone = document.getElementById("instantPhone");
  const contactAddress = document.getElementById("contactAddress");
  const ownerVerify = document.getElementById("ownerVerify");
  const contactBestTime = document.getElementById("bestTime");
  const projectDetails = document.getElementById("projectDetails");
  const contactName = document.getElementById("contactName");
  const contactPhone = document.getElementById("contactPhone");

  if (instantName?.value && contactName) {
    contactName.value = instantName.value.trim();
    contactName.classList.remove("border-red-500");
  }
  if (instantPhone?.value && contactPhone) {
    contactPhone.value = instantPhone.value.trim();
    contactPhone.classList.remove("border-red-500");
  }
  if (propertyAddress?.value && contactAddress) {
    contactAddress.value = propertyAddress.value;
    contactAddress.classList.remove("border-red-500");
  }
  if (isOwner && ownerVerify) {
    ownerVerify.checked = isOwner.checked;
  }
  if (instantBestTime?.value && contactBestTime) {
    contactBestTime.value = instantBestTime.value;
  }

  applyQuotePrefill(lastInstantEstimate.serviceValue);

  if (projectDetails) {
    const summary = `${getMessage("instant.handoff.prefix", "Instant estimate request:")} ${lastInstantEstimate.serviceLabel}, ${lastInstantEstimate.sizeLabel}, ZIP ${lastInstantEstimate.zip}. ${getMessage("instant.handoff.range", "Estimated range:")} ${lastInstantEstimate.priceText}.`;
    // Replace only the exact line previously inserted by the calculator.
    if (lastRangeNote && projectDetails.value.includes(lastRangeNote)) {
      projectDetails.value = projectDetails.value.replace(lastRangeNote, () => summary);
    } else if (!projectDetails.value.includes(summary)) {
      projectDetails.value = projectDetails.value
        ? `${projectDetails.value}\n\n${summary}`
        : summary;
    }
    lastRangeNote = summary;
    projectDetails.classList.remove("border-red-500");
  }

  return true;
}

// Round 4: the price check reports problems inline (role="alert"), never in a modal.
function setPriceCheckError(id, message, fields) {
  const box = document.getElementById(id);
  const all = ["serviceType", "propertySize", "zipCode", "instantName", "instantPhone", "propertyAddress", "isOwner"];
  all.forEach((fieldId) => {
    const field = document.getElementById(fieldId);
    if (!field) return;
    const bad = Boolean(fields && fields.includes(field));
    field.classList.toggle("border-red-500", bad);
    if (bad) field.setAttribute("aria-invalid", "true");
    else if (fields) field.removeAttribute("aria-invalid");
  });
  if (!box) return;
  box.textContent = message || "";
  box.hidden = !message;
  if (fields && fields.length) fields[0].focus();
}

function calculateQuote() {
  const instantQuoteForm = document.getElementById("quoteForm");
  const service = document.getElementById("serviceType");
  const size = document.getElementById("propertySize");
  const zip = document.getElementById("zipCode");

  if (!service || !size || !zip) {
    console.warn("Quote form elements unavailable.");
    return;
  }

  // Round 4 (research 03 R3): a range needs only service, size and ZIP. Contact
  // details are asked for when the visitor chooses to send the request.
  const missing = [
    !service.value && service,
    !size.value && size,
    (!zip.value || !zip.checkValidity()) && zip,
  ].filter(Boolean);
  if (missing.length) {
    setPriceCheckError(
      "quoteCalcError",
      getMessage(
        "alerts.instant.missing",
        "Please select a service type, property size, and enter your ZIP code.",
      ),
      missing,
    );
    return;
  }
  setPriceCheckError("quoteCalcError", "", []);

  const basePrices = {
    "lawn-care": { small: 40, medium: 60, large: 80, xlarge: 120 },
    "tree-service": { small: 200, medium: 350, large: 500, xlarge: 800 },
    landscaping: { small: 500, medium: 1000, large: 2000, xlarge: 3500 },
    "snow-removal": { small: 50, medium: 80, large: 120, xlarge: 200 },
    "leaf-removal": { small: 150, medium: 250, large: 400, xlarge: 600 },
    "gutter-cleaning": { small: 100, medium: 150, large: 225, xlarge: 325 },
    "pressure-washing": { small: 150, medium: 250, large: 400, xlarge: 650 },
    "multiple-services": { small: 250, medium: 500, large: 900, xlarge: 1500 },
  };

  const priceMap = basePrices[service.value];
  if (!priceMap) {
    showModal(
      getMessage("alerts.instant.missing", "Please select a valid service."),
    );
    return;
  }
  const basePrice = priceMap[size.value];
  if (!basePrice) {
    showModal(
      getMessage(
        "alerts.instant.missing",
        "Please select a valid property size.",
      ),
    );
    return;
  }

  const minPrice = Math.floor(basePrice * 0.8);
  const maxPrice = Math.floor(basePrice * 1.2);
  const priceText = `$${minPrice} - $${maxPrice}`;

  lastInstantEstimate = {
    serviceValue: service.value,
    serviceLabel:
      service.selectedOptions[0]?.textContent.trim() || service.value,
    sizeLabel: size.selectedOptions[0]?.textContent.trim() || size.value,
    zip: zip.value.trim(),
    priceText,
  };

  const priceRangeEl = document.getElementById("priceRange");
  if (priceRangeEl) {
    priceRangeEl.textContent = priceText;
  }
  if (quoteResult) {
    quoteResult.classList.remove("hidden");
  }
}

window.calculateQuote = calculateQuote;

const instantQuoteForm = document.getElementById("quoteForm");
if (instantQuoteForm) {
  const inputs = ["serviceType", "propertySize", "zipCode"];
  function invalidateRange({ target }) {
    if (!inputs.includes(target.id)) return;
    lastInstantEstimate = null;
    quoteResult?.classList.add("hidden");
  }
  instantQuoteForm.addEventListener("input", invalidateRange);
  instantQuoteForm.addEventListener("change", invalidateRange);
  instantQuoteForm.addEventListener("click", (event) => {
    if (event.target.closest("#calculateQuoteBtn")) {
      quoteResult?.classList.toggle("range-pointer", event.detail > 0);
    }
  });
  // The browser's required checks would demand contact details before a range.
  instantQuoteForm.noValidate = true;
  instantQuoteForm.addEventListener("submit", (event) => {
    event.preventDefault();
    calculateQuote();
  });
}

async function sendInstantEstimateRequest() {
  const instantName = document.getElementById("instantName");
  const instantPhone = document.getElementById("instantPhone");
  const propertyAddress = document.getElementById("propertyAddress");
  const service = document.getElementById("serviceType");
  const zip = document.getElementById("zipCode");
  const size = document.getElementById("propertySize");
  const instantBestTime = document.getElementById("instantBestTime");
  const isOwner = document.getElementById("isOwner");
  const sendBtn = document.getElementById("sendInstantRequestBtn");
  if (sendBtn?.disabled) return;

  const missingCore = [
    !service?.value && service,
    (!zip?.value?.trim() || !zip.checkValidity()) && zip,
    !instantName?.value?.trim() && instantName,
    (!instantPhone?.value?.trim() || !instantPhone.checkValidity() || !hasTenPhoneDigits(instantPhone)) && instantPhone,
    !propertyAddress?.value?.trim() && propertyAddress,
    isOwner && !isOwner.checked && isOwner,
  ].filter(Boolean);

  if (missingCore.length) {
    setPriceCheckError(
      "quoteSendError",
      getMessage(
        "alerts.instant.sendMissing",
        "Please enter your name, mobile number, service, address, and ZIP code, and confirm you are the owner or an authorized agent.",
      ),
      missingCore,
    );
    return;
  }
  setPriceCheckError("quoteSendError", "", []);

  // Re-read the current choices if the customer edited them after calculating.
  lastInstantEstimate = null;
  if (service.value && size?.value && zip.value) {
    calculateQuote();
  } else if (!lastInstantEstimate) {
    lastInstantEstimate = {
      serviceValue: service.value,
      serviceLabel:
        service.selectedOptions[0]?.textContent.trim() || service.value,
      sizeLabel: size?.selectedOptions?.[0]?.textContent.trim() || "Not specified",
      zip: zip.value.trim(),
      priceText: "On-site estimate",
    };
  }

  handoffInstantEstimateToContactForm();

  const formData = new FormData();
  formData.set("access_key", "61e8b0ea-97d8-434c-8c2d-e54a44a63743");
  formData.set(
    "subject",
    "New Quote Request - Hernandez Landscape Services",
  );
  formData.set("from_name", "Website Instant Quote");
  formData.set("form_loaded_at", document.getElementById("formLoadedAt")?.value || String(Date.now()));
  formData.set("name", instantName.value.trim());
  formData.set("phone", instantPhone.value.trim());
  formData.set("email", "");
  formData.set("address", propertyAddress.value.trim());
  formData.set("service", service.value);
  formData.set("best_time", instantBestTime?.value || "");
  formData.set(
    "message",
    `${getMessage("instant.handoff.prefix", "Instant estimate request:")} ${lastInstantEstimate.serviceLabel}, ${lastInstantEstimate.sizeLabel}, ZIP ${lastInstantEstimate.zip}. ${getMessage("instant.handoff.range", "Estimated range:")} ${lastInstantEstimate.priceText}.`,
  );
  formData.set("botcheck", "");
  addLeadResponseInstructions(formData);

  const originalText = sendBtn?.textContent || "";
  if (sendBtn) {
    sendBtn.disabled = true;
    sendBtn.innerHTML = `<svg class="icon icon-spinner icon-spin" width="1em" height="1em" viewBox="0 0 512 512" preserveAspectRatio="xMinYMid meet" aria-hidden="true" focusable="false"><path fill="currentColor" d="M304 48q-1 20-14 34h0q-14 13-34 14-20-1-34-14-13-14-14-34 1-20 14-34 14-13 34-14 20 1 34 14 13 14 14 34zm0 416q-1 20-14 34h0q-14 13-34 14-20-1-34-14-13-14-14-34 1-20 14-34 14-13 34-14 20 1 34 14 13 14 14 34zm-304-208q1-20 14-34h0q14-13 34-14 20 1 34 14 13 14 14 34-1 20-14 34-14 13-34 14-20-1-34-14-13-14-14-34zm512 0q-1 20-14 34h0q-14 13-34 14-20-1-34-14-13-14-14-34 1-20 14-34 14-13 34-14 20 1 34 14 13 14 14 34zm-437 181q-14-15-14-34h0q0-19 14-34 15-14 34-14 19 0 34 14 14 15 14 34 0 19-14 34-15 14-34 14-19 0-34-14h0zm68-294q-15 14-34 14h0q-19 0-34-14-14-15-14-34 0-19 14-34 15-14 34-14 19 0 34 14 14 15 14 34 0 19-14 34zm226 226q15-14 34-14h0q19 0 34 14 14 15 14 34 0 19-14 34-15 14-34 14-19 0-34-14-14-15-14-34 0-19 14-34h0z"/></svg> ${getMessage("contact.sending", "Sending...")}`;
  }

  const controller = new AbortController();
  const timeoutId = window.setTimeout(() => controller.abort(), 12000);
  try {
    const response = await fetch("https://api.web3forms.com/submit", {
      method: "POST",
      body: formData,
      signal: controller.signal,
    });
    const result = await response.json().catch(() => ({}));
    if (!response.ok || result.success !== true) {
      throw new Error(result.message || "Submit failed");
    }
    showModal(
      getMessage(
        "alerts.instant.sendSuccess",
        "Thank you! Your estimate request was sent. Your appointment is not confirmed. Please wait for us to contact you.",
      ),
      { offerPhotos: true, returnFocus: sendBtn },
    );
    if (typeof window.hlsTrack === "function") {
      window.hlsTrack("quote_form_completion", { source: "instant_quote" });
    }
  } catch (error) {
    console.error(error);
    showModal(
      getMessage(
        "alerts.instant.sendError",
        "We could not send your request. Please call (815) 501-1478 or try again.",
      ),
      { showCall: true, returnFocus: sendBtn },
    );
  } finally {
    window.clearTimeout(timeoutId);
    if (sendBtn) {
      sendBtn.disabled = false;
      sendBtn.textContent = originalText;
    }
  }
}

const sendInstantRequestBtn = document.getElementById("sendInstantRequestBtn");
if (sendInstantRequestBtn) {
  sendInstantRequestBtn.addEventListener("click", () => {
    void sendInstantEstimateRequest();
  });
}

const sendEstimateBtn = document.getElementById("sendEstimateBtn");
if (sendEstimateBtn) {
  sendEstimateBtn.addEventListener("click", () => {
    if (!handoffInstantEstimateToContactForm()) {
      return;
    }

    const contactName = document.getElementById("contactName");
    if (contactName) {
      contactName.focus({ preventScroll: true });
    }
    scrollElementBelowHeader(quoteFormTarget);
    scheduleScrollElementBelowHeader(quoteFormTarget);
  });
}

const contactForm = document.getElementById("contactForm");
if (contactForm) {
  const formLoadedAt = document.getElementById("formLoadedAt");
  if (formLoadedAt) {
    formLoadedAt.value = String(Date.now());
  }

  contactForm.addEventListener("reset", () => {
    activePrefillService = null;
    renderQuotePrefillNotice(null);
  });

  /* Round 4 · Inline validation (EN/ES). The browser's constraint checks stay
     the source of truth; with JS on, the transient native bubbles and the old
     "fill in all required fields" modal give way to a specific message next to
     each field, shown after the visitor leaves a field they typed in (or on
     Send) and cleared as soon as the value is fixed. Field names, endpoint and
     payload are untouched. */
  contactForm.noValidate = true;
  const FIELD_ERRORS = {
    contactName: ["quote.error.name", "Please enter your name."],
    contactPhone: ["quote.error.phone", "Please enter a phone number with at least 10 digits."],
    contactEmail: ["quote.error.email", "Please check the email address, or leave it blank."],
    contactAddress: ["quote.error.address", "Please enter the property address."],
    ownerVerify: ["quote.error.verify", "Please confirm you are the owner or an authorized agent."],
    contactService: ["quote.error.service", "Please choose a service."],
    projectDetails: ["quote.error.project", "Please tell us a little about the job."],
  };
  const validatedFields = () =>
    Array.from(contactForm.elements).filter((field) => FIELD_ERRORS[field.id]);
  const fieldErrorFor = (field) => {
    let error = document.getElementById(`${field.id}Error`);
    if (!error) {
      error = document.createElement("p");
      error.id = `${field.id}Error`;
      error.className = "field-error";
      error.hidden = true;
      const anchor = field.type === "checkbox" ? field.parentElement : field;
      anchor.after(error);
      const describedBy = (field.getAttribute("aria-describedby") || "").split(" ").filter(Boolean);
      describedBy.push(error.id);
      field.setAttribute("aria-describedby", describedBy.join(" "));
    }
    return error;
  };
  const fieldIsValid = (field) => {
    if (!field.validity.valid) return false;
    if (field.type === "checkbox") return true;
    const value = String(field.value || "");
    if (field.required && !value.trim()) return false;
    if (field.id === "contactPhone" && !hasTenPhoneDigits(field)) return false;
    // A town chip leaves ", Town, IL" until the street is typed in front of it.
    if (field.id === "contactAddress" && /^\s*,/.test(value)) return false;
    return true;
  };
  const renderFieldError = (field, show) => {
    const [key, fallback] = FIELD_ERRORS[field.id] || [];
    const error = fieldErrorFor(field);
    if (show) {
      error.textContent = getMessage(key, fallback);
      error.hidden = false;
      field.setAttribute("aria-invalid", "true");
      field.classList.add("border-red-500");
    } else {
      error.hidden = true;
      error.textContent = "";
      field.removeAttribute("aria-invalid");
      field.classList.remove("border-red-500");
    }
  };
  const touchedFields = new WeakSet();
  let submitAttempted = false;
  validatedFields().forEach((field) => {
    field.addEventListener("input", () => {
      touchedFields.add(field);
      if (field.getAttribute("aria-invalid") === "true" && fieldIsValid(field)) renderFieldError(field, false);
    });
    field.addEventListener("change", () => {
      touchedFields.add(field);
      if (fieldIsValid(field)) renderFieldError(field, false);
      else if (submitAttempted) renderFieldError(field, true);
    });
    field.addEventListener("blur", () => {
      if ((touchedFields.has(field) || submitAttempted) && !fieldIsValid(field)) renderFieldError(field, true);
    });
  });
  const validateContactForm = () => {
    submitAttempted = true;
    let firstInvalid = null;
    validatedFields().forEach((field) => {
      const valid = fieldIsValid(field);
      renderFieldError(field, !valid);
      if (!valid && !firstInvalid) firstInvalid = field;
    });
    if (firstInvalid) firstInvalid.focus();
    return !firstInvalid;
  };
  contactForm.addEventListener("reset", () => {
    submitAttempted = false;
    validatedFields().forEach((field) => renderFieldError(field, false));
  });
  if (languageApi && typeof languageApi.onChange === "function") {
    languageApi.onChange(() => {
      validatedFields().forEach((field) => {
        if (field.getAttribute("aria-invalid") === "true") renderFieldError(field, true);
      });
    });
  }

  // The message box turns optional once yard areas carry the request (#51).
  const projectField = document.getElementById("projectDetails");
  const projectReqTag = contactForm.querySelector("[data-project-req]");
  const projectOptTag = contactForm.querySelector("[data-project-opt]");
  const syncProjectTag = () => {
    if (!projectField) return;
    if (projectReqTag) projectReqTag.hidden = !projectField.required;
    if (projectOptTag) projectOptTag.hidden = projectField.required;
    if (!projectField.required && projectField.getAttribute("aria-invalid") === "true") {
      renderFieldError(projectField, false);
    }
  };
  if (projectField && "MutationObserver" in window) {
    new MutationObserver(syncProjectTag).observe(projectField, { attributes: true, attributeFilter: ["required"] });
  }
  syncProjectTag();

  /* Round 4 · Town-first quick start. A chip only prefills the town in the
     address field (", Town, IL" with the caret before it, so the street goes in
     front) and shows the matching existing service-policy line(s). The chips
     are buttons with no name: nothing new is submitted. */
  const townStart = contactForm.querySelector("[data-town-start]");
  const addressField = document.getElementById("contactAddress");
  if (townStart && addressField) {
    const TOWNS = ["DeKalb", "Sycamore", "Cortland", "Malta", "Genoa", "Kingston"];
    const townSuffix = new RegExp(`,?\\s*(?:${TOWNS.join("|")}),\\s*IL\\s*$`, "i");
    const chips = Array.from(townStart.querySelectorAll("[data-town]"));
    const policyLines = Array.from(townStart.querySelectorAll("[data-town-policy]"));
    townStart.hidden = false;
    function selectTown(chip, moveFocus = true) {
      const town = chip.dataset.town || "";
      if (town && !TOWNS.includes(town)) return;
      chips.forEach((other) => other.setAttribute("aria-pressed", String(other === chip)));
      const street = addressField.value.replace(townSuffix, "").replace(/^\s*,\s*/, "").trim();
      addressField.value = town ? `${street}, ${town}, IL` : street;
      const primary = town === "DeKalb" || town === "Sycamore";
      policyLines.forEach((line) => {
        line.hidden = line.dataset.townPolicy === "outlying" ? primary : false;
      });
      if (moveFocus) {
        addressField.focus();
        const caret = street ? addressField.value.length : 0;
        addressField.setSelectionRange(caret, caret);
      }
      if (addressField.getAttribute("aria-invalid") === "true" && fieldIsValid(addressField)) {
        renderFieldError(addressField, false);
      }
    }

    chips.forEach((chip) => chip.addEventListener("click", () => selectTown(chip)));
    // Match a published town only. Never copy arbitrary query text into the
    // form, overwrite an autofilled street or move focus during page load.
    const townChip = requestedTown && chips.find((chip) => chip.dataset.town.toLowerCase() === requestedTown.toLowerCase());
    if (townChip && !addressField.value) selectTown(townChip, false);
    // Pointer clicks position the caret after focus. Keep an empty street
    // ready to type on tap as well as keyboard focus, preserving selections.
    function positionStreetCaret() {
      if (addressField.value.startsWith(", ") && addressField.selectionStart === addressField.selectionEnd) {
        addressField.setSelectionRange(0, 0);
      }
    }
    addressField.addEventListener("focus", positionStreetCaret);
    addressField.addEventListener("click", positionStreetCaret);
    contactForm.addEventListener("reset", () => {
      chips.forEach((chip) => chip.setAttribute("aria-pressed", "false"));
      policyLines.forEach((line) => { line.hidden = true; });
    });
  }

  contactForm.addEventListener(
    "invalid",
    (event) => {
      event.target.setAttribute("aria-invalid", "true");
    },
    true,
  );
  ["input", "change"].forEach((eventName) => {
    contactForm.addEventListener(eventName, (event) => {
      if (event.target.validity?.valid &&
          (event.target.id !== "contactPhone" || hasTenPhoneDigits(event.target))) {
        event.target.removeAttribute("aria-invalid");
        event.target.classList.remove("border-red-500");
      }
    });
  });

  const contactService = document.getElementById("contactService");
  // Switch an open estimate to the other language using only public choices.
  // Never forward free text, contact fields or arbitrary query parameters.
  const languageLinks = document.querySelectorAll("#header .lang-link");
  let appliedYard = null;
  function syncQuoteLinks() {
    const params = new URLSearchParams();
    // Recreate the request from its original service and the applied areas.
    // The derived "multiple-services" option alone cannot identify the first job.
    const service = appliedYard?.baseService ?? contactService?.value;
    const town = townStart?.querySelector('[data-town][aria-pressed="true"]')?.dataset.town;
    if (service && Object.hasOwn(SERVICE_PREFILLS, service)) params.set("service", service);
    if (town) params.set("town", town.toLowerCase());
    if (service === "leaf-removal") {
      for (const option of quoteParams.getAll("cleanup")) {
        if (["lawn", "beds", "haul"].includes(option)) params.append("cleanup", option);
      }
    }
    if (appliedYard) {
      const areas = appliedYard.areas.filter((area) => Object.hasOwn(SERVICE_PREFILLS, area));
      if (areas.length) {
        params.set("yard", areas.join(","));
        if (appliedYard.manual) params.set("yardMode", "manual");
      }
    }

    const query = params.size ? "?" + params : "";
    const target = isQuoteFormHash() ? window.location.hash : query ? "#quote" : "";
    languageLinks.forEach((link) => {
      link.setAttribute("href", link.pathname + query + target);
    });
  }

  syncQuoteLinks();
  contactForm.addEventListener("yardchange", (event) => {
    appliedYard = event.detail;
    syncQuoteLinks();
  });
  window.addEventListener("hashchange", syncQuoteLinks);
  contactForm.addEventListener("change", syncQuoteLinks);
  contactForm.addEventListener("reset", () => queueMicrotask(syncQuoteLinks));
  // In-page service and yard links use replaceState, which emits no hashchange.
  document.addEventListener("click", (event) => {
    if (event.target.closest?.("[data-prefill-service], [data-yard-cta], [data-yard-clear], [data-town], .lang-link")) {
      syncQuoteLinks();
    }
  });

  const selectedServiceDisplay = document.getElementById("selectedServiceDisplay");
  const renderSelectedService = () => {
    if (!contactService || !selectedServiceDisplay) return;
    const option = contactService.selectedOptions[0];
    const label = contactService.value && option ? option.textContent.replace(/\s+/g, " ").trim() : "";
    selectedServiceDisplay.textContent = label
      ? `${getMessage("quote.prefill.prefix", "Selected service:")} ${label}`
      : "";
    selectedServiceDisplay.hidden = !label;
  };
  if (contactService) {
    renderSelectedService();
    contactForm.addEventListener("reset", () => window.setTimeout(renderSelectedService, 0));
    if (languageApi && typeof languageApi.onChange === "function") {
      languageApi.onChange(renderSelectedService);
    }
    contactService.addEventListener("change", () => {
      renderSelectedService();
      if (
        activePrefillService &&
        SERVICE_PREFILLS[activePrefillService]?.value === contactService.value
      ) {
        renderQuotePrefillNotice(activePrefillService);
        return;
      }

      activePrefillService = null;
      renderQuotePrefillNotice(null);
    });
  }

  contactForm.addEventListener("submit", async function (e) {
    e.preventDefault();

    const button = this.querySelector('button[type="submit"]');
    if (button?.disabled || this.getAttribute("aria-busy") === "true") return;
    if (!validateContactForm()) {
      return;
    }

    const returnFocus = e.submitter || button;
    const originalText = button ? button.textContent : "";
    if (button) {
      button.disabled = true;
      button.innerHTML = `<svg class="icon icon-spinner icon-spin" width="1em" height="1em" viewBox="0 0 512 512" preserveAspectRatio="xMinYMid meet" aria-hidden="true" focusable="false"><path fill="currentColor" d="M304 48q-1 20-14 34h0q-14 13-34 14-20-1-34-14-13-14-14-34 1-20 14-34 14-13 34-14 20 1 34 14 13 14 14 34zm0 416q-1 20-14 34h0q-14 13-34 14-20-1-34-14-13-14-14-34 1-20 14-34 14-13 34-14 20 1 34 14 13 14 14 34zm-304-208q1-20 14-34h0q14-13 34-14 20 1 34 14 13 14 14 34-1 20-14 34-14 13-34 14-20-1-34-14-13-14-14-34zm512 0q-1 20-14 34h0q-14 13-34 14-20-1-34-14-13-14-14-34 1-20 14-34 14-13 34-14 20 1 34 14 13 14 14 34zm-437 181q-14-15-14-34h0q0-19 14-34 15-14 34-14 19 0 34 14 14 15 14 34 0 19-14 34-15 14-34 14-19 0-34-14h0zm68-294q-15 14-34 14h0q-19 0-34-14-14-15-14-34 0-19 14-34 15-14 34-14 19 0 34 14 14 15 14 34 0 19-14 34zm226 226q15-14 34-14h0q19 0 34 14 14 15 14 34 0 19-14 34-15 14-34 14-19 0-34-14-14-15-14-34 0-19 14-34h0z"/></svg> ${getMessage("contact.sending", "Sending...")}`;
    }

    const formData = new FormData(this);
    const yardAreas = String(formData.get("yard_areas") || "").trim();
    if (yardAreas) {
      const visitorMessage = String(formData.get("message") || "").trim();
      formData.set("message", [yardAreas, visitorMessage].filter(Boolean).join("\n"));
    }
    formData.delete("yard_areas");
    formData.set("form_loaded_at", formLoadedAt?.value || String(Date.now()));
    addLeadResponseInstructions(formData);

    const spamVerdict = classifyLeadSpam(formData);

    if (spamVerdict === "block") {
      showModal(
        getMessage(
          "alerts.contact.success",
          "Your estimate request was sent. Your appointment is not yet confirmed; our team will contact you about availability and timing.",
        ),
        { offerPhotos: true, returnFocus },
      );
      this.reset();
      if (formLoadedAt) {
        formLoadedAt.value = String(Date.now());
      }
      if (button) {
        button.disabled = false;
        button.textContent = originalText;
      }
      return;
    }

    if (spamVerdict === "flag") {
      const baseSubject = String(
        formData.get("subject") ||
          "New Quote Request - Hernandez Landscape Services",
      );
      formData.set("subject", `[Possible Spam] ${baseSubject}`);
    }

    const controller = new AbortController();
    const timeoutId = window.setTimeout(() => controller.abort(), 12000);
    this.setAttribute("aria-busy", "true");

    try {
      const response = await fetch("https://api.web3forms.com/submit", {
        method: "POST",
        body: formData,
        signal: controller.signal,
      });

      const data = await response.json().catch(() => ({ success: false }));

      if (response.ok && data.success === true) {
        if (typeof window.hlsTrack === "function") {
          window.hlsTrack("lead_submit_success", { source: "quote_form" });
        }
        showModal(
          getMessage(
            "alerts.contact.success",
            "Your estimate request was sent. Your appointment is not yet confirmed; our team will contact you about availability and timing.",
          ),
          { offerPhotos: true, returnFocus },
        );
        this.reset();
        if (formLoadedAt) {
          formLoadedAt.value = String(Date.now());
        }
      } else {
        showModal(
          getMessage(
            "alerts.contact.error",
            "There was an error sending your request. Please call us at 815-501-1478.",
          ),
          { showCall: true, returnFocus },
        );
      }
    } catch (error) {
      console.error(
        "Form submission failed:",
        error instanceof DOMException ? error.name : "request_error",
      );
      showModal(
        getMessage(
          "alerts.contact.error",
          "There was an error sending your request. Please call us at 815-501-1478.",
        ),
        { showCall: true, returnFocus },
      );
    } finally {
      window.clearTimeout(timeoutId);
      this.removeAttribute("aria-busy");
      if (button) {
        button.disabled = false;
        button.textContent = originalText;
      }
    }
  });
}

const backToTopBtn = document.getElementById("backToTopBtn");
if (backToTopBtn) {
  backToTopBtn.addEventListener("click", (event) => {
    const reduceMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;
    window.scrollTo({
      top: 0,
      behavior: reduceMotion || !event.detail ? "instant" : "smooth",
    });
    document.getElementById("main-content")?.focus({ preventScroll: true });
  });
}
