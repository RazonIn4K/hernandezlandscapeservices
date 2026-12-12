/* Hernandez Landscape · "Growth Rings" behaviors (every page)
   - Hero rings grow once (reduced motion: drawn).
   - The Year in the Yard: a 12-month ring that opens on the current month in
     DeKalb County and shows what the crew does that season.
   - Walk your yard: tap zones on a property plan (or tick the list) and the
     quote form is prefilled with the matching service(s).
   - Storm mode: the owner flips assets/data/site-status.json {"storm": true}
     and a call-first band shows on every page. No response-time promises.
   Round 2 ("Living Seasons + Roots"):
   - Weather over [data-weather-hero] for today's season (same month logic
     and ?month= hook): fall leaves, winter snow + drift, spring petals +
     grass, summer fireflies. Round 4: plays once (<= 5 s) and settles;
     decorative, paused off-screen/hidden tab, drawn settled for reduced
     motion.
   - "When we do this" [data-when] on service pages: marks today and writes
     the in-season / next-in-season chip. Months come from the markup.
   - Yard areas reach the quote form (#51's hidden field + selection notice).
   Progressive enhancement: every piece is readable without JavaScript. */
(function () {
  'use strict';

  var root = document.documentElement;
  root.classList.add('js-rings');
  var motion = window.matchMedia('(prefers-reduced-motion: reduce)');
  var $ = function (s, c) { return (c || document).querySelector(s); };
  var $$ = function (s, c) { return Array.prototype.slice.call((c || document).querySelectorAll(s)); };
  var lang = function () { return window.siteI18n && window.siteI18n.getLanguage ? window.siteI18n.getLanguage() : (root.lang === 'es' ? 'es' : 'en'); };

  /* ---------- Season from a month (0 = January) ---------- */
  function seasonOf(month) {
    if (month === 11 || month <= 1) return 'winter';
    if (month <= 4) return 'spring';
    if (month <= 7) return 'summer';
    return 'fall';
  }
  function chicagoMonth() {
    var q = new URLSearchParams(window.location.search).get('month');
    if (q !== null && /^(1[01]|[0-9])$/.test(q)) return Number(q); // QA hook: ?month=0-11
    var m = new Intl.DateTimeFormat('en-US', { timeZone: 'America/Chicago', month: 'numeric' }).format(new Date());
    return Number(m) - 1;
  }

  /* ---------- Site tint follows the season (every page) ---------- */
  root.setAttribute('data-season', seasonOf(chicagoMonth()));

  /* ---------- The Year in the Yard ---------- */
  function initSeasonRing() {
    var ring = $('[data-season-ring]');
    if (!ring) return;
    var buttons = $$('.month-btn', ring);
    var panels = $$('[data-season-panel]');
    var centerSeason = $('[data-ring-season]', ring);
    var centerMonth = $('[data-ring-month]', ring);
    var disc = $('.season-ring-disc', ring);
    var current = chicagoMonth();
    var rotation = current;
    var planner = ring.closest('.year-yard');
    var monthFeedback;

    function select(month, focus, pointer) {
      // Keep December and January one step apart, including mid-transition reversals.
      var delta = month - current;
      rotation += delta > 6 ? delta - 12 : delta < -6 ? delta + 12 : delta;
      current = (month + 12) % 12;
      var season = seasonOf(current);
      var animate = pointer && !motion.matches;
      planner.classList.toggle('month-pointer', Boolean(animate));
      buttons.forEach(function (btn, i) {
        var on = i === current;
        btn.setAttribute('aria-checked', String(on));
        btn.tabIndex = on ? 0 : -1;
        if (on && focus) btn.focus();
      });
      panels.forEach(function (p) { p.classList.toggle('is-current', p.getAttribute('data-season-panel') === season); });
      root.setAttribute('data-season', season);
      var panel = $('[data-season-panel="' + season + '"]');
      if (centerSeason && panel) centerSeason.textContent = ($('[data-season-name]', panel) || panel).textContent.trim();
      if (centerMonth) centerMonth.textContent = buttons[current].getAttribute('aria-label');
      if (disc) disc.style.transform = 'rotate(' + (-rotation * 30) + 'deg)';
      buttons.forEach(function (btn, i) { btn.style.setProperty('--a', ((i - rotation) * 30) + 'deg'); });
      monthFeedback?.cancel();
      if (animate && delta && centerMonth?.animate) {
        monthFeedback = centerMonth.animate([
          { opacity: .35, transform: 'translateY(4px)' }, { opacity: 1, transform: 'none' }
        ], { duration: 165, easing: 'cubic-bezier(.23,1,.32,1)' });
      }
    }
    motion.addEventListener('change', function () { monthFeedback?.cancel(); });
    buttons.forEach(function (btn, i) {
      btn.addEventListener('click', function (event) { select(i, false, event.detail > 0); });
      btn.addEventListener('keydown', function (e) {
        var k = e.key;
        if (k === 'ArrowRight' || k === 'ArrowDown') { e.preventDefault(); select(current + 1, true); }
        else if (k === 'ArrowLeft' || k === 'ArrowUp') { e.preventDefault(); select(current - 1, true); }
        else if (k === 'Home') { e.preventDefault(); select(0, true); }
        else if (k === 'End') { e.preventDefault(); select(11, true); }
      });
    });
    $$('[data-season-step]').forEach(function (b) {
      b.addEventListener('click', function (event) { select(current + Number(b.getAttribute('data-season-step')), false, event.detail > 0); });
    });
    select(current, false);
    if (window.siteI18n && window.siteI18n.onChange) window.siteI18n.onChange(function () { window.setTimeout(function () { select(current, false); }, 0); });
    /* Round 4: below 640px the ring is a month stepper (rings.css). The radiogroup is
       hidden there, so the month and season between the buttons become a polite status. */
    var center = $('.season-ring-center', ring);
    var stepper = window.matchMedia('(max-width: 639px)');
    var syncStepper = function () {
      if (!center) return;
      if (stepper.matches) { center.removeAttribute('aria-hidden'); center.setAttribute('role', 'status'); }
      else { center.setAttribute('aria-hidden', 'true'); center.removeAttribute('role'); }
    };
    syncStepper();
    if (stepper.addEventListener) stepper.addEventListener('change', syncStepper);
  }

  /* ---------- Walk your yard ---------- */
  var COPY = {
    en: { none: 'Nothing selected yet', one: '1 area selected', many: '{n} areas selected', notes: 'Yard areas', services: 'Services', start: 'Start a quote request', add: 'Add to my quote request', review: 'Review my quote request', applied: 'Yard areas in this request: {areas}.', cleared: 'Yard areas cleared from this request.' },
    es: { none: 'Nada seleccionado', one: '1 área seleccionada', many: '{n} áreas seleccionadas', notes: 'Áreas del jardín', services: 'Servicios', start: 'Empezar una solicitud de cotización', add: 'Agregar a mi solicitud', review: 'Revisar mi solicitud', applied: 'Áreas del jardín en esta solicitud: {areas}.', cleared: 'Se quitaron las áreas del jardín de esta solicitud.' }
  };
  function initYard() {
    var box = $('[data-yard]');
    if (!box) return;
    var inputs = $$('input[name="yard-zone"]', box);
    var zones = $$('.zone[data-zone]', box);
    var count = $('[data-yard-count]', box);
    var cta = $('[data-yard-cta]', box);
    if (!cta) return;
    var ctaLabel = $('span', cta);
    var service = document.getElementById('contactService');
    var yardField = document.getElementById('yardAreasField');
    var yardNotice = document.getElementById('yardSelectionNotice');
    var yardSummary = document.getElementById('yardSelectionText');
    var yardStatus = document.getElementById('yardSelectionStatus');
    var details = document.getElementById('projectDetails');
    var lastYardService = null;
    var lastPicked = [];
    var yardOwnsService = false;
    var yardApplied = false;
    var visitorChangedService = false;
    var settingService = false;
    // Round 5 · J2: a service the visitor already chose (in the form, or from the
    // price check's "Add this range to my request") is kept: adding a different
    // yard area makes the request "multiple services" instead of replacing it,
    // and clearing the yard gives the earlier choice back.
    var baseService = '';
    // Codex review: when that earlier service becomes part of "multiple services",
    // the summary names it (the service field alone would no longer say it).
    var namedService = '';

    function chosen() { return inputs.filter(function (i) { return i.checked; }); }
    function selectedValues() {
      return chosen().map(function (i) { return i.value; }).filter(function (v, i, values) { return values.indexOf(v) === i; });
    }
    function yardLabels(picked) {
      return picked.map(function (i) { var label = $('[data-yard-name]', i.closest('label')); return label ? label.textContent.trim() : i.value; });
    }
    function serviceLabel(value) {
      var option = service ? Array.prototype.filter.call(service.options, function (o) { return o.value === value; })[0] : null;
      return option ? option.textContent.replace(/\s+/g, ' ').trim() : '';
    }
    function syncTransferredYard(values) {
      var nextUrl = new URL(window.location.href);
      if (!nextUrl.searchParams.has('yard')) return;
      if (values.length) nextUrl.searchParams.set('yard', values.join(','));
      else nextUrl.searchParams.delete('yard');
      if (values.length && visitorChangedService) {
        nextUrl.searchParams.set('yardMode', 'manual');
        if (service.value) nextUrl.searchParams.set('service', service.value);
        else nextUrl.searchParams.delete('service');
      } else nextUrl.searchParams.delete('yardMode');
      if (nextUrl.href !== window.location.href) window.history.replaceState(window.history.state, '', nextUrl);
    }
    function renderAppliedYard(announce) {
      var labels = yardLabels(lastPicked);
      var t = COPY[lang()] || COPY.en;
      var named = labels.length && namedService ? serviceLabel(namedService) : '';
      if (yardField) yardField.value = labels.length ? (named ? t.services + ': ' + named + ' · ' : '') + t.notes + ': ' + labels.join(', ') : '';
      if (yardSummary) yardSummary.textContent = labels.join(', ');
      if (yardStatus && (announce || yardStatus.textContent)) yardStatus.textContent = labels.length ? t.applied.replace('{areas}', labels.join(', ')) : t.cleared;
      if (yardNotice) yardNotice.classList.toggle('hidden', !labels.length);
      // Pass only the applied option values, never localized text or a form draft.
      if (form) form.dispatchEvent(new CustomEvent('yardchange', {
        detail: yardApplied ? {
          areas: lastPicked.map(function (input) { return input.value; }),
          baseService: yardOwnsService ? baseService : null,
          manual: visitorChangedService
        } : null
      }));
      if (details) {
        details.required = !labels.length;
        if (labels.length) {
          details.classList.remove('border-red-500');
          details.removeAttribute('aria-invalid');
          // Clear an earlier inline validation error now that the areas
          // supply the description and the details field is optional.
          details.dispatchEvent(new Event('change', { bubbles: true }));
        }
      }
    }
    function setService(value) {
      if (!service || !Array.prototype.some.call(service.options, function (option) { return option.value === value; })) return false;
      settingService = true;
      service.value = value;
      service.dispatchEvent(new Event('change', { bubbles: true }));
      settingService = false;
      return true;
    }
    function sync() {
      var picked = chosen();
      var values = picked.map(function (i) { return i.value; });
      zones.forEach(function (z) { z.classList.toggle('is-on', values.indexOf(z.getAttribute('data-zone')) !== -1); });
      var t = COPY[lang()] || COPY.en;
      if (count) count.textContent = !picked.length ? t.none : picked.length === 1 ? t.one : t.many.replace('{n}', picked.length);
      if (ctaLabel) ctaLabel.textContent = picked.length ? (yardApplied ? t.review : t.add) : t.start;
      var unique = selectedValues();
      // Once added, the request follows edits immediately. Let this module
      // reconcile the service so main.js cannot replace a manual form choice.
      if (unique.length === 1 && !yardApplied) cta.setAttribute('data-prefill-service', unique[0]);
      else cta.removeAttribute('data-prefill-service');
      // A page without the request form sends the selection to the Spanish home's form.
      if (!service) {
        var query = unique.length === 1 ? '?service=' + encodeURIComponent(unique[0]) + '&yard=' + encodeURIComponent(unique[0]) :
          unique.length > 1 ? '?yard=' + encodeURIComponent(unique.join(',')) : '';
        cta.href = '/es/' + query + '#quoteFormCard';
      }
    }
    function changeYardSelection() {
      if (yardApplied) applyYardSelection();
      sync();
    }
    inputs.forEach(function (input) {
      var zone = zones.find(function (item) { return item.getAttribute('data-for') === input.id; });
      input.addEventListener('click', function (event) {
        box.classList.toggle('yard-pointer', event.detail > 0 || !input.matches(':focus-visible'));
      });
      input.addEventListener('change', changeYardSelection);
      input.addEventListener('focus', function () { zone?.classList.add('is-focused'); });
      input.addEventListener('blur', function () { zone?.classList.remove('is-focused'); });
    });
    zones.forEach(function (z) {
      z.addEventListener('click', function () {
        var input = inputs.filter(function (i) { return i.id === z.getAttribute('data-for'); })[0];
        if (!input) return;
        box.classList.add('yard-pointer');
        input.checked = !input.checked;
        changeYardSelection();
      });
    });
    function applyYardSelection(fromClick) {
      var picked = chosen();
      var values = selectedValues();
      var hadAppliedYard = yardApplied;
      // (on a click the earlier choice was read before main.js prefilled the service)
      if (!fromClick && !yardApplied && service) baseService = service.value;
      if (values.length === 0) {
        if (yardOwnsService && service && service.value === lastYardService) setService(baseService);
        yardOwnsService = false;
        lastYardService = null;
        lastPicked = [];
        namedService = '';
        yardApplied = false;
        visitorChangedService = false;
      } else {
        var yardService = values.length === 1 ? values[0] : 'multiple-services';
        var nextService = baseService && baseService !== yardService ? 'multiple-services' : yardService;
        yardOwnsService = !visitorChangedService && setService(nextService);
        lastYardService = yardOwnsService ? nextService : null;
        lastPicked = picked.slice();
        yardApplied = true;
        // Named unless a chosen yard area already stands for it.
        namedService = yardOwnsService && nextService === 'multiple-services' && baseService &&
          baseService !== 'multiple-services' && values.indexOf(baseService) === -1 ? baseService : '';
      }
      // A transferred URL must reflect edits, so a reload cannot bring back
      // removed areas. Locally started requests keep their existing URL.
      syncTransferredYard(values);
      renderAppliedYard(values.length > 0 || hadAppliedYard);
    }
    // main.js also prefills a single service from this link, and its listener runs
    // first; read the visitor's earlier choice before any click listener does.
    document.addEventListener('click', function (e) {
      if (!yardApplied && service && e.target && e.target.closest && e.target.closest('[data-yard-cta]') === cta) baseService = service.value;
    }, true);
    cta.addEventListener('click', function () {
      if (service) {
        applyYardSelection(true);
        sync();
      }
    });
    var edit = $('[data-yard-edit]', yardNotice);
    if (edit) edit.addEventListener('click', function (event) {
      if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      var heading = document.getElementById('walk-title');
      var yardSection = document.getElementById('walk-your-yard');
      if (!heading || !yardSection) return;
      event.preventDefault();
      var nextUrl = new URL(window.location.href);
      nextUrl.hash = 'walk-your-yard';
      window.history.replaceState(window.history.state, '', nextUrl);
      // Focus a heading, keeping the mobile keyboard closed while giving
      // keyboard and screen-reader visitors a clear place to resume editing.
      heading.focus({ preventScroll: true });
      var header = document.getElementById('header');
      var headerHeight = header ? header.getBoundingClientRect().height : 0;
      window.scrollTo({ top: Math.max(yardSection.getBoundingClientRect().top + window.scrollY - headerHeight - 16, 0), behavior: 'instant' });
    });
    var clear = $('[data-yard-clear]', yardNotice);
    if (clear) clear.addEventListener('click', function () {
      inputs.forEach(function (input) { input.checked = false; });
      applyYardSelection();
      sync();
      // The notice disappears; retain a useful, non-editable focus target.
      var card = document.getElementById('quoteFormCard');
      if (card) card.focus({ preventScroll: true });
    });
    if (service) service.addEventListener('change', function () {
      if (settingService) return;
      yardOwnsService = false;
      if (yardApplied) {
        visitorChangedService = true;
        namedService = '';
        syncTransferredYard(selectedValues());
        renderAppliedYard();
      }
    });
    var form = document.getElementById('contactForm');
    if (form) form.addEventListener('reset', function () {
      baseService = '';
      namedService = '';
      lastYardService = null;
      lastPicked = [];
      yardOwnsService = false;
      yardApplied = false;
      visitorChangedService = false;
      if (yardStatus) yardStatus.textContent = '';
      syncTransferredYard([]);
      inputs.forEach(function (input) { input.checked = false; });
      sync();
      renderAppliedYard();
    });
    sync();
    // A selection made on /es/ can be carried into the main site's Spanish form.
    var params = new URLSearchParams(window.location.search);
    var transferred = params.get('yard');
    if (transferred && service) {
      var requested = transferred.split(',');
      inputs.forEach(function (input) { input.checked = requested.indexOf(input.value) !== -1; });
      visitorChangedService = params.get('yardMode') === 'manual' && chosen().length > 0;
      sync();
      applyYardSelection();
      sync();
    }
    if (window.siteI18n && window.siteI18n.onChange) window.siteI18n.onChange(function () {
      window.setTimeout(function () {
        sync();
        renderAppliedYard();
      }, 0);
    });
  }

  /* ---------- Round 2 · The hero lives in the current season ----------
     Round 4: the weather arrives once and settles (WCAG 2.2.2: nothing moves
     for more than 5 s). Every particle is an HTML <span> wrapper animated with
     literal transform/opacity keyframes (rings.css wx-fall-* / wx-glow-*); the
     SVG inside never animates. Leaves and petals land on the ground edge, snow
     settles on the drift, fireflies fade to still glows. Deterministic
     positions (no RNG); paused off-screen and in hidden tabs while it plays.
     Reduced motion: the settled scene is drawn with no movement. */
  var SVGNS = 'http://www.w3.org/2000/svg';
  function svg(name, attrs) {
    var el = document.createElementNS(SVGNS, name);
    Object.keys(attrs || {}).forEach(function (k) { el.setAttribute(k, attrs[k]); });
    return el;
  }
  var SHAPES = {
    maple: 'M16 2L18.2 7.2 21 5.8 20 12 24.6 8.4 25.6 11 30 10.2 28.2 15 30.4 16.4 24.4 21 25.4 23.6 17 22.4 16.8 30H15.2L15 22.4 6.6 23.6 7.6 21 1.6 16.4 3.8 15 2 10.2 6.4 11 7.4 8.4 12 12 11 5.8 13.8 7.2Z',
    oak: 'M16 1.5C18.5 2 19.2 4.2 18.4 5.6C20.8 5 22.4 6.6 21 8.6C23.6 8.4 24.6 10.6 22.6 12.2C25.2 12.6 25.6 15.2 23 16.2C25 17.4 24.2 20 21.6 19.8C22.4 22 20.4 23.6 18.4 22.4L17 25.5 17.2 30.5H14.8L15 25.5 13.6 22.4C11.6 23.6 9.6 22 10.4 19.8C7.8 20 7 17.4 9 16.2C6.4 15.2 6.8 12.6 9.4 12.2C7.4 10.6 8.4 8.4 11 8.6C9.6 6.6 11.2 5 13.6 5.6C12.8 4.2 13.5 2 16 1.5Z',
    petal: 'M16 8.5L14.3 6C9.6 9 10.2 17.6 16 26.5C21.8 17.6 22.4 9 17.7 6Z'
  };
  var LEAF_COLORS = ['#b5532a', '#d99a2b', '#7f9a3a', '#c4692f', '#a8471f'];
  var PETAL_COLORS = ['#f6d3da', '#fbe8ec', '#f2c2cc', '#fff4f0'];
  /* [x 0-1 across the free column, size px, rest px above the ground edge,
     delay s, keyframe set 1-4, shape/colour index]. The first six are the
     phone set (CSS hides the rest below 1280px). Delay + duration <= 4.9 s. */
  var LEAVES = [
    [0.10, 26, 10, 0.00, 1, 0], [0.55, 21, 22, 0.35, 2, 1], [0.30, 29, 4, 0.70, 3, 2],
    [0.86, 19, 16, 0.15, 4, 3], [0.70, 23, 28, 0.95, 1, 4], [0.97, 27, 6, 0.50, 2, 0],
    [0.42, 18, 18, 1.10, 3, 1], [0.20, 24, 26, 0.80, 4, 2], [0.63, 20, 12, 1.20, 2, 3],
    [0.02, 22, 20, 0.25, 1, 4]
  ];
  var PETALS = [
    [0.12, 20, 14, 0.00, 2, 0], [0.48, 17, 24, 0.40, 1, 1], [0.80, 19, 8, 0.20, 3, 2],
    [0.30, 16, 20, 0.75, 4, 3], [0.64, 18, 30, 1.00, 2, 0], [0.94, 16, 12, 0.55, 1, 1],
    [0.04, 18, 26, 1.15, 3, 2], [0.56, 21, 6, 0.90, 4, 3], [0.22, 17, 18, 0.30, 1, 0],
    [0.88, 19, 22, 1.20, 2, 2]
  ];
  /* Snow finishes as scattered dots on the drift (rest 10-34px up). */
  var FLAKES = [
    [0.06, 7, 26, 0.00, 1, 1], [0.44, 5, 14, 0.30, 2, 0], [0.78, 6, 30, 0.60, 3, 1],
    [0.26, 4, 18, 0.15, 4, 0], [0.62, 7, 10, 0.90, 1, 1], [0.95, 5, 22, 0.45, 3, 0],
    [0.16, 5, 34, 1.05, 2, 0], [0.52, 7, 24, 0.75, 4, 1], [0.86, 4, 12, 1.20, 1, 0],
    [0.36, 6, 28, 0.55, 3, 1], [0.70, 5, 16, 1.10, 2, 0], [0.02, 4, 20, 0.85, 4, 0]
  ];
  /* Fireflies: [x, size, y 0-1 down the glow band, delay, set 1-3]. */
  var FLIES = [
    [0.10, 30, 0.62, 0.00, 1], [0.52, 26, 0.18, 0.30, 2], [0.86, 28, 0.84, 0.15, 3],
    [0.33, 24, 0.40, 0.60, 2], [0.70, 30, 0.94, 0.45, 1], [0.96, 26, 0.30, 0.75, 3],
    [0.20, 22, 0.08, 0.90, 1], [0.44, 28, 0.76, 0.20, 3], [0.62, 24, 0.50, 0.85, 2],
    [0.02, 26, 0.88, 0.50, 1]
  ];

  function particle(cls, p, draw) {
    var span = document.createElement('span');
    span.className = 'wx-p ' + cls + ' wx-k' + p[4];
    /* Keep arithmetic in JS: CSS calc() multiplication is unavailable in
       some browsers, and invalid positions/sizes can stack these SVGs. */
    span.style.setProperty('--wx-left-sm', (58 + p[0] * 20).toFixed(2) + '%');
    span.style.setProperty('--wx-left-lg', (63 + p[0] * 26).toFixed(2) + '%');
    span.style.setProperty('--wx-size-sm', (p[1] * 1.1).toFixed(2) + 'px');
    span.style.setProperty('--wx-size-lg', (p[1] * 1.7).toFixed(2) + 'px');
    span.style.animationDelay = p[3] + 's';
    var art = svg('svg', { viewBox: '0 0 32 32', focusable: 'false', 'aria-hidden': 'true' });
    draw(art, p);
    span.appendChild(art);
    return span;
  }
  function fall(cls, p, draw) {
    var span = particle(cls, p, draw);
    span.style.bottom = p[2] + 'px';
    return span;
  }
  function buildSky(season) {
    var sky = document.createElement('div');
    sky.className = 'wx-sky wx-live';
    sky.setAttribute('aria-hidden', 'true');
    if (season === 'fall') {
      LEAVES.forEach(function (p) {
        sky.appendChild(fall('wx-leaf', p, function (a) {
          a.appendChild(svg('path', { d: p[5] % 2 ? SHAPES.oak : SHAPES.maple, fill: LEAF_COLORS[p[5]] }));
          a.appendChild(svg('path', { d: 'M16 6V28', stroke: 'rgba(40,20,8,.35)', 'stroke-width': '0.9', fill: 'none' }));
        }));
      });
    } else if (season === 'spring') {
      PETALS.forEach(function (p) {
        sky.appendChild(fall('wx-petal', p, function (a) {
          a.appendChild(svg('path', { d: SHAPES.petal, fill: PETAL_COLORS[p[5]] }));
        }));
      });
    } else if (season === 'winter') {
      FLAKES.forEach(function (p) {
        sky.appendChild(fall('wx-flake', p, function (a) {
          a.appendChild(svg('circle', { cx: '16', cy: '16', r: p[5] ? '13' : '11', fill: '#fff', 'fill-opacity': p[5] ? '0.95' : '0.8' }));
        }));
      });
    } else {
      var defs = svg('svg', { width: '0', height: '0', class: 'wx-defs', focusable: 'false', 'aria-hidden': 'true' });
      var grad = svg('radialGradient', { id: 'wxGlow' });
      [['0', '#fff7b8', '1'], ['0.3', '#e8e46a', '0.55'], ['1', '#b8d98f', '0']].forEach(function (st) {
        grad.appendChild(svg('stop', { offset: st[0], 'stop-color': st[1], 'stop-opacity': st[2] }));
      });
      defs.appendChild(grad);
      sky.appendChild(defs);
      FLIES.forEach(function (p) {
        var span = particle('wx-fly', p, function (a) {
          a.appendChild(svg('circle', { cx: '16', cy: '16', r: '15', fill: 'url(#wxGlow)' }));
          a.appendChild(svg('circle', { cx: '16', cy: '16', r: '2.6', fill: '#fffbe0' }));
        });
        span.style.setProperty('--wx-top-sm', (62 + p[2] * 30).toFixed(2) + '%');
        span.style.setProperty('--wx-top-lg', (34 + p[2] * 58).toFixed(2) + '%');
        sky.appendChild(span);
      });
    }
    return sky;
  }
  var GRASS = {
    back: 'M2.6 40Q0.1 23.4 -2.9 9.7Q3.7 24.9 5.6 40ZM8.1 40Q9.2 22.4 12.4 8Q11.8 24 10.3 40ZM15.8 40Q18.4 20.7 24.7 4.8Q21.2 22.4 18.1 40ZM19.1 40Q20.1 22.4 24 8Q24.3 24 22.6 40ZM26.7 40Q26.1 30.8 26 23.2Q28.3 31.6 28.5 40ZM34 40Q34.2 29.5 36.3 20.9Q38 30.5 37.2 40ZM38.7 40Q39.7 24.8 43.6 12.3Q43.8 26.2 42.1 40ZM44 40Q45.3 24 49.6 11Q49.5 25.5 47.6 40ZM49.7 40Q50.3 21.4 53.4 6.3Q54.5 23.1 53.2 40ZM56.7 40Q55.9 30.7 55.7 23.1Q58.9 31.6 59.2 40ZM62.5 40Q65.6 22.1 72.5 7.5Q67.9 23.8 64.4 40ZM70.3 40Q73.2 21.3 80.3 6Q76.7 23 73.2 40ZM73.9 40Q73.6 28.9 74.1 19.7Q75.7 29.9 75.6 40ZM78.3 40Q77.4 24.6 77.2 12Q80.6 26 81 40ZM86 40Q88.5 22.8 95.1 8.7Q92.4 24.3 89.3 40ZM93.6 40Q96.8 22.9 104.7 8.9Q100.9 24.5 97 40ZM96.3 40Q98.9 25.5 105.5 13.7Q102.7 26.8 99.5 40ZM106.2 40Q104.9 31.3 103.4 24.3Q106.9 32.1 107.9 40ZM111.8 40Q113.6 22.1 118.8 7.5Q117.4 23.7 114.9 40ZM115.7 40Q119.4 20.7 128.1 4.9Q123.5 22.5 119.2 40Z',
    mid: 'M5.1 40Q4.3 29.5 4.5 20.8Q7.9 30.4 8.1 40ZM12.6 40Q11.3 29.6 11 21.1Q15.7 30.6 16.2 40ZM15.3 40Q13.5 27.5 12 17.2Q17.6 28.6 18.8 40ZM24.5 40Q22 25 18.8 12.8Q25 26.4 27 40ZM31.6 40Q29.6 27.4 27.9 17.2Q33.7 28.6 35 40ZM39.1 40Q37.8 29.1 36.7 20.3Q40.3 30.1 41.2 40ZM45.9 40Q43.4 29.8 40.1 21.4Q46.2 30.7 48.2 40ZM57.6 40Q57.4 32.7 58.1 26.8Q59.4 33.4 59.3 40ZM62.9 40Q60.8 29.6 58.9 21Q64.7 30.5 66.1 40ZM71.8 40Q69.8 30 67.6 21.8Q73.2 30.9 74.6 40ZM76.1 40Q74.1 27.4 71.9 17.1Q77.5 28.5 78.9 40ZM87.8 40Q84.9 27.4 80.7 17.2Q87.4 28.6 89.9 40ZM91.4 40Q90.1 34.5 89.1 30Q93.3 35 94.1 40ZM100.9 40Q101 33.2 102.7 27.7Q104 33.9 103.3 40ZM109.6 40Q107.3 30.6 104.9 23Q111.4 31.5 113.1 40ZM113.7 40Q114.2 28.9 117.2 19.8Q118.5 29.9 117.3 40Z',
    front: 'M5.9 40Q5.8 35.4 6.7 31.6Q8.1 35.8 7.8 40ZM13.7 40Q13.5 32.7 14.2 26.7Q16 33.4 15.9 40ZM24 40Q23.8 33.7 25.1 28.6Q27.2 34.3 26.8 40ZM32.9 40Q32.7 35.6 34.3 31.9Q36.8 36 36.3 40ZM42.7 40Q42.8 35.7 44.6 32.3Q46.5 36.1 45.8 40ZM57.9 40Q56.3 31.9 54.7 25.3Q59.5 32.6 60.6 40ZM63.4 40Q63.5 32.1 64.9 25.7Q66 32.8 65.5 40ZM71.6 40Q71.5 35.5 73.2 31.8Q75 35.9 74.5 40ZM80.2 40Q79.6 35.4 80.2 31.6Q83.1 35.8 83.2 40ZM91.7 40Q91.1 32.4 91.4 26.2Q94.1 33.1 94.2 40ZM101.8 40Q100.5 32.5 100.1 26.4Q104.9 33.2 105.5 40ZM110.6 40Q111.8 30.8 115.4 23.4Q114.8 31.7 113.1 40Z'
  };
  function buildGround(season) {
    if (season !== 'winter' && season !== 'spring') return null;
    var ground = document.createElement('div');
    ground.className = 'wx-ground';
    ground.setAttribute('aria-hidden', 'true');
    var s = svg('svg', { focusable: 'false', 'aria-hidden': 'true' });
    if (season === 'winter') {
      ground.className = 'wx-ground wx-drift';
      s.setAttribute('viewBox', '0 0 1440 48');
      s.setAttribute('preserveAspectRatio', 'none');
      var dg = svg('linearGradient', { id: 'wxDrift', x1: '0', y1: '0', x2: '0', y2: '1' });
      [['0', '#ffffff'], ['0.45', '#eef3f5'], ['1', '#f5f2e9']].forEach(function (st) { dg.appendChild(svg('stop', { offset: st[0], 'stop-color': st[1] })); });
      var dd = svg('defs');
      dd.appendChild(dg);
      s.appendChild(dd);
      s.appendChild(svg('path', { d: 'M0 48V20C80 12 150 9 240 9S380 18 470 17S600 11 660 14S760 26 800 26S900 15 980 13S1160 6 1260 7S1400 14 1440 15V48Z', fill: '#dfeaf0', 'fill-opacity': '0.5' }));
      s.appendChild(svg('path', { d: 'M0 48V26C70 20 130 14 200 14S330 24 420 24S520 18 560 18S660 34 720 34S820 24 880 22S930 18 960 18S1150 12 1220 12S1380 20 1440 22V48Z', fill: 'url(#wxDrift)' }));
      s.appendChild(svg('path', { d: 'M0 26C70 20 130 14 200 14S330 24 420 24S520 18 560 18S660 34 720 34S820 24 880 22S930 18 960 18S1150 12 1220 12S1380 20 1440 22', fill: 'none', stroke: '#b9cfdc', 'stroke-opacity': '0.6', 'stroke-width': '1.5', 'vector-effect': 'non-scaling-stroke' }));
    } else {
      /* Spring grass: the HTML wrapper grows once (rings.css); the SVG rows are still. */
      ground.className = 'wx-ground wx-grass';
      var defs = svg('defs');
      [['wxGrassA', GRASS.back, '#3f6b2e', '0'], ['wxGrassB', GRASS.mid, '#6f9a3a', '37'], ['wxGrassC', GRASS.front, '#a7c865', '71']].forEach(function (row) {
        var pat = svg('pattern', { id: row[0], x: row[3], width: '120', height: '40', patternUnits: 'userSpaceOnUse' });
        pat.appendChild(svg('path', { d: row[1], fill: row[2] }));
        defs.appendChild(pat);
      });
      s.appendChild(defs);
      s.setAttribute('width', '100%');
      s.setAttribute('height', '40');
      ['wxGrassA', 'wxGrassB', 'wxGrassC'].forEach(function (id) {
        s.appendChild(svg('rect', { width: '100%', height: '40', fill: 'url(#' + id + ')' }));
      });
    }
    ground.appendChild(s);
    return ground;
  }
  function initWeather() {
    var hero = $('[data-weather-hero]');
    if (!hero) return;
    var season = seasonOf(chicagoMonth());
    hero.setAttribute('data-weather', season);
    var ground = buildGround(season);
    if (ground) hero.appendChild(ground);
    var sky = buildSky(season);
    hero.appendChild(sky);
    if (motion.matches) { sky.classList.remove('wx-live'); return; }
    /* Drop will-change once every shown particle has landed (particles hidden
       by the phone cap never animate, so ask the sky, not a counter). */
    sky.addEventListener('animationend', function () {
      var busy = sky.getAnimations ? sky.getAnimations({ subtree: true }).some(function (a) { return a.playState !== 'finished'; }) : false;
      if (!busy) sky.classList.remove('wx-live');
    });
    var onScreen = true;
    var sync = function () {
      var paused = !onScreen || document.hidden;
      sky.classList.toggle('wx-paused', paused);
      if (ground) ground.classList.toggle('wx-paused', paused);
    };
    if ('IntersectionObserver' in window) {
      new IntersectionObserver(function (entries) { onScreen = entries[0].isIntersecting; sync(); }).observe(hero);
    }
    document.addEventListener('visibilitychange', sync);
  }

  /* ---------- Round 2 · "When we do this" on service pages ----------
     Months come from the page markup (the SEASONS mapping, owner-pending);
     this only marks today and writes the chip. */
  function monthName(m) {
    try {
      return new Intl.DateTimeFormat(lang() === 'es' ? 'es' : 'en', { month: 'long', timeZone: 'UTC' }).format(new Date(Date.UTC(2026, m, 15)));
    } catch (e) { return ''; }
  }
  function initWhen() {
    $$('[data-when]').forEach(function (card) {
      var raw = card.getAttribute('data-when-months') || '';
      if (!/^(1[01]|[0-9])(,(1[01]|[0-9]))*$/.test(raw)) return;
      var on = raw.split(',').map(Number);
      var now = chicagoMonth();
      $$('.when-seg', card).forEach(function (seg, i) { seg.classList.toggle('is-now', i === now); });
      $$('.when-months li', card).forEach(function (li, i) { li.classList.toggle('is-now', i === now); });
      var chip = $('[data-when-chip]', card);
      if (!chip) return;
      var inSeason = on.indexOf(now) !== -1;
      var next = -1;
      for (var step = 1; step <= 12 && next === -1; step++) { if (on.indexOf((now + step) % 12) !== -1) next = (now + step) % 12; }
      var nowEl = $('[data-when-now]', chip);
      var nextEl = $('[data-when-next]', chip);
      var monthEl = $('[data-when-month]', chip);
      if (nowEl) nowEl.hidden = !inSeason;
      if (nextEl) nextEl.hidden = inSeason;
      if (monthEl) monthEl.textContent = !inSeason && next !== -1 ? monthName(next) : '';
      chip.classList.toggle('is-now', inSeason);
      chip.hidden = !inSeason && next === -1;
    });
  }

  /* ---------- Storm mode (owner switch) ---------- */
  function initStorm() {
    if (!window.fetch) return;
    fetch('/assets/data/site-status.json', { cache: 'no-store' })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (status) {
        if (!status || status.storm !== true) return;
        var band = $('[data-storm-band]');
        if (!band) {
          var spanish = lang() === 'es';
          band = document.createElement('div');
          band.className = 'storm-band';
          band.setAttribute('data-storm-band', '');
          band.setAttribute('role', 'region');
          band.setAttribute('aria-label', spanish ? 'Aviso de tormenta' : 'Storm notice');
          var message = document.createElement('span');
          message.textContent = spanish ? '¿Daños por tormenta? Llame para consultar la disponibilidad' : 'Storm damage? Call about tree service availability';
          var call = document.createElement('a');
          call.className = 'storm-call';
          call.href = 'tel:18155011478';
          call.textContent = spanish ? 'Llame al (815) 501-1478' : 'Call (815) 501-1478';
          var help = document.createElement('a');
          help.href = spanish ? '/es/emergency-tree-removal/' : '/emergency-tree-removal/';
          help.textContent = spanish ? 'Ayuda de emergencia' : 'Emergency tree help';
          band.append(message, call, help);
          var pageHeader = $('body > header');
          if (pageHeader) pageHeader.after(band);
          else document.body.prepend(band);
        }
        var header = $('.site-header');
        if (header) {
          document.body.style.setProperty('--header-h', header.offsetHeight + 'px');
          document.body.classList.add('storm-header-offset');
        }
        band.hidden = false;
        document.body.classList.add('storm-on');
      })
      .catch(function () { /* stay quiet: the hero strip still offers the call */ });
  }

  /* ---------- Round 3 · Filmstrips (work photos, video tours) ----------
     The track is a labelled, focusable scroll region (arrow keys scroll it
     natively); the buttons step one frame and the count shows the frames in
     view. Without JS it is a plain horizontal scroller. */
  function initStrips() {
    $$('[data-strip]').forEach(function (strip) {
      var track = $('[data-strip-track]', strip);
      if (!track) return;
      var prev = $('[data-strip-prev]', strip);
      var next = $('[data-strip-next]', strip);
      var count = $('[data-strip-count]', strip);
      var queued = false;
      function frames() { return $$('.print, .video-card', track).filter(function (f) { return f.offsetWidth > 0; }); }
      function step() {
        var f = frames();
        return f.length > 1 ? Math.abs(f[1].getBoundingClientRect().left - f[0].getBoundingClientRect().left) : track.clientWidth;
      }
      function update() {
        queued = false;
        var n = frames().length;
        var max = track.scrollWidth - track.clientWidth;
        var atStart = track.scrollLeft <= 2;
        var atEnd = track.scrollLeft >= max - 2;
        strip.classList.toggle('is-static', max <= 2);
        var s = step() || 1;
        var visible = Math.max(1, Math.floor((track.clientWidth + 8) / s));
        var first = Math.min(n, Math.round(track.scrollLeft / s) + 1);
        if (atEnd) first = Math.max(1, n - visible + 1);
        var last = Math.min(n, first + visible - 1);
        if (count) count.textContent = (first === last ? String(first) : first + '–' + last) + ' / ' + n;
        if (prev) prev.setAttribute('aria-disabled', String(atStart));
        if (next) next.setAttribute('aria-disabled', String(atEnd));
      }
      function queue() { if (!queued) { queued = true; window.requestAnimationFrame(update); } }
      function go(dir, event) {
        var smooth = event.detail > 0 && !motion.matches;
        track.scrollBy({ left: dir * step(), behavior: smooth ? 'smooth' : 'instant' });
      }
      if (prev) prev.addEventListener('click', function (event) { if (prev.getAttribute('aria-disabled') !== 'true') go(-1, event); });
      if (next) next.addEventListener('click', function (event) { if (next.getAttribute('aria-disabled') !== 'true') go(1, event); });
      track.addEventListener('scroll', queue, { passive: true });
      window.addEventListener('resize', queue);
      if ('MutationObserver' in window) new MutationObserver(queue).observe(track, { childList: true, subtree: true });
      // Round 5: count the frames after the first frame is on screen, so reading the
      // strip's sizes never forces the page's first full layout inside this script.
      window.requestAnimationFrame(function () { window.setTimeout(update, 0); });
    });
  }

  /* ---------- Round 3 · The optional price check folds on phones ----------
     Open in the markup (so it is complete without JS) and on wide screens;
     closed on phones unless the visitor was sent to it (#instant-quote). */
  function initFolds() {
    $$('[data-fold-mobile]').forEach(function (fold) {
      var section = fold.closest('[id]');
      var id = section ? section.id : '';
      var targeted = function () { return id && window.location.hash === '#' + id; };
      if (window.matchMedia('(max-width: 1023px)').matches && !targeted()) fold.open = false;
      var openIt = function () { fold.open = true; };
      if (id) {
        $$('a[href="#' + id + '"]').forEach(function (a) { a.addEventListener('click', openIt); });
        window.addEventListener('hashchange', function () { if (targeted()) openIt(); });
      }
    });
  }

  /* ---------- Round 4 · Late fonts ----------
     The Stencil caps face and the Public Sans italic are not needed for the first
     paint, so their @font-face rules load after the page, when the browser is idle. */
  function initLateFonts() {
    if (document.querySelector('link[data-late-fonts]')) return;
    var add = function () {
      var link = document.createElement('link');
      link.rel = 'stylesheet';
      link.href = '/assets/css/fonts-late.css?v=20260924l';
      link.setAttribute('data-late-fonts', '');
      document.head.appendChild(link);
    };
    var later = function () {
      if ('requestIdleCallback' in window) window.requestIdleCallback(add, { timeout: 2000 });
      else window.setTimeout(add, 200);
    };
    if (document.readyState === 'complete') later();
    else window.addEventListener('load', later, { once: true });
  }

  /* ---------- Round 4 · Tour posters wait for the proof chapter ----------
     Video posters download even with preload="none", so the homepage tours keep
     theirs in data-poster until the strip is within ~600px of the viewport. */
  function initPosters() {
    // Only the homepage strips: /videos/ hydrates its own posters (video-gallery.js).
    var videos = $$('[data-strip-track] video[data-poster]');
    if (!videos.length) return;
    var show = function (v) {
      var src = v.getAttribute('data-poster');
      if (/^\/?hernandez_images\/w\/[A-Za-z0-9_.-]+\.webp$/.test(src)) v.setAttribute('poster', src);
      v.removeAttribute('data-poster');
    };
    if (!('IntersectionObserver' in window)) { videos.forEach(show); return; }
    // Watch each strip (its later cards are clipped by the scroller), then fill all of it.
    var groups = [];
    videos.forEach(function (v) { var g = v.closest('[data-strip-track]') || v; if (groups.indexOf(g) === -1) groups.push(g); });
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (!e.isIntersecting) return;
        io.unobserve(e.target);
        (e.target.matches('video[data-poster]') ? [e.target] : $$('video[data-poster]', e.target)).forEach(show);
      });
    }, { rootMargin: '600px 0px' });
    groups.forEach(function (g) { io.observe(g); });
  }

  function init() {
    initLateFonts();
    initPosters();
    initWeather();
    initSeasonRing();
    initYard();
    initWhen();
    initStrips();
    initFolds();
    initStorm();
  }
  // Deferred i18n initializes on DOMContentLoaded; let it set the requested
  // language before generating quote details or selecting a season panel.
  if (document.readyState !== 'complete') document.addEventListener('DOMContentLoaded', init, { once: true });
  else init();
})();
