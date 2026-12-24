const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

// Lenis smooth scroll (desktop wheel only; keeps native touch scroll crisp)
let lenis = null;
const overlayHeader = document.querySelector('.site-header--overlay');
const syncHeaderScroll = () => {
  if (overlayHeader) overlayHeader.classList.toggle('is-scrolled', window.scrollY > 36);
};
syncHeaderScroll();
window.addEventListener('scroll', syncHeaderScroll, { passive: true });

if (typeof window.Lenis === 'function' && !prefersReducedMotion) {
  lenis = new window.Lenis({
    duration: 1.05,
    smoothWheel: true,
    syncTouch: false
  });
  lenis.on('scroll', syncHeaderScroll);
  const raf = (time) => {
    lenis.raf(time);
    requestAnimationFrame(raf);
  };
  requestAnimationFrame(raf);

  document.querySelectorAll('a[href^="#"]').forEach((anchor) => {
    const id = anchor.getAttribute('href');
    if (!id || id === '#') return;
    anchor.addEventListener('click', (e) => {
      const target = document.querySelector(id);
      if (!target) return;
      e.preventDefault();
      lenis.scrollTo(target, { offset: -72 });
      history.replaceState(null, '', id);
    });
  });
}

// PhotoSwipe v5 lightbox for high-detail blank & cone zoom (graceful fallback offline / file://)
if (document.querySelector('a.zoom-trigger')) {
  (async () => {
    try {
      const { default: PhotoSwipeLightbox } = await import('./vendor/photoswipe/photoswipe-lightbox.esm.min.js');
      const lightbox = new PhotoSwipeLightbox({
        gallery: 'main',
        children: 'a.zoom-trigger',
        pswpModule: () => import('./vendor/photoswipe/photoswipe.esm.min.js'),
        bgOpacity: 0.92,
        padding: { top: 28, bottom: 28, left: 20, right: 20 }
      });
      lightbox.init();
    } catch {
      // Fallback: anchor links open full image directly
    }
  })();
}

// Progressive editorial reveal for below-the-fold cards (never hides hero)
if (!prefersReducedMotion && 'IntersectionObserver' in window) {
  const revealTargets = document.querySelectorAll('.craft-media, .product-card, .review-card, .track-card');
  if (revealTargets.length) {
    document.documentElement.classList.add('js-motion');
    const io = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-revealed');
          io.unobserve(entry.target);
        }
      });
    }, { threshold: 0.08, rootMargin: '0px 0px -24px 0px' });
    revealTargets.forEach((el) => {
      const rect = el.getBoundingClientRect();
      el.classList.add('js-reveal');
      if (rect.top < window.innerHeight * 0.98) {
        el.classList.add('is-revealed');
      } else {
        io.observe(el);
      }
    });
  }
}

// Mobile menu fallback and close-on-anchor-click (desktop inline nav is pure CSS >= 960px)
(() => {
  const menu = document.getElementById('site-menu');
  const menuButton = document.querySelector('.menu-button');
  if (!menu) return;
  const hasPopover = 'popover' in HTMLElement.prototype;

  if (!hasPopover) {
    menu.removeAttribute('popover');
    menuButton?.setAttribute('aria-expanded', 'false');
    menuButton?.addEventListener('click', () => {
      const open = menu.classList.toggle('is-open');
      menuButton.setAttribute('aria-expanded', String(open));
    });
  }

  menu.querySelectorAll('a[href^="#"]').forEach((link) => {
    link.addEventListener('click', () => {
      if (hasPopover && menu.matches(':popover-open') && typeof menu.hidePopover === 'function') {
        menu.hidePopover();
      } else if (!hasPopover) {
        menu.classList.remove('is-open');
        menuButton?.setAttribute('aria-expanded', 'false');
      }
    });
  });
})();

// Category filter tabs & Wellina-style horizontal product carousel
const catTabs = document.querySelectorAll('.category-tabs [data-cat-filter]');
const productCarousel = document.getElementById('product-carousel');
const carouselCards = productCarousel ? Array.from(productCarousel.querySelectorAll('.product-card[data-category]')) : [];
const prevBtn = document.getElementById('carousel-prev');
const nextBtn = document.getElementById('carousel-next');

if (catTabs.length && carouselCards.length) {
  catTabs.forEach((tab) => {
    tab.addEventListener('click', () => {
      const filter = tab.dataset.catFilter;
      catTabs.forEach((t) => t.setAttribute('aria-pressed', String(t === tab)));
      carouselCards.forEach((card) => {
        const show = filter === 'all' || card.dataset.category === filter;
        card.hidden = !show;
      });
      if (productCarousel) productCarousel.scrollTo({ left: 0, behavior: prefersReducedMotion ? 'auto' : 'smooth' });
    });
  });
}

if (productCarousel && prevBtn && nextBtn) {
  const scrollStep = () => {
    const visible = carouselCards.find((c) => !c.hidden);
    return (visible ? visible.getBoundingClientRect().width : 280) + 20;
  };
  prevBtn.addEventListener('click', () => {
    productCarousel.scrollBy({ left: -scrollStep(), behavior: prefersReducedMotion ? 'auto' : 'smooth' });
  });
  nextBtn.addEventListener('click', () => {
    productCarousel.scrollBy({ left: scrollStep(), behavior: prefersReducedMotion ? 'auto' : 'smooth' });
  });
}

// Multi-SKU wholesale quote basket & sticky tray (78.9% of repeat buyers mix families)
const selectedSkus = new Set();
const productSelect = document.getElementById('product');
const quoteTray = document.getElementById('quote-tray');
const quoteTrayCount = document.getElementById('quote-tray-count');
const quoteTrayItems = document.getElementById('quote-tray-items');
const quoteTrayClear = document.getElementById('quote-tray-clear');
const addSkuButtons = document.querySelectorAll('[data-add-sku]');

const syncQuoteBasket = () => {
  const list = Array.from(selectedSkus);
  addSkuButtons.forEach((btn) => {
    const sku = btn.dataset.addSku;
    const active = selectedSkus.has(sku);
    btn.setAttribute('aria-pressed', String(active));
    if (btn.classList.contains('btn-circle-add')) {
      btn.setAttribute('aria-label', active ? `Remove ${sku} from wholesale brief` : `Add ${sku} to wholesale brief`);
      const icon = btn.querySelector('.circle-icon');
      if (icon) icon.textContent = active ? '✓' : '+';
    } else {
      btn.textContent = active ? '✓ Added' : '+ Add to brief';
    }
  });

  if (quoteTray && quoteTrayCount && quoteTrayItems) {
    const show = list.length > 0;
    quoteTray.hidden = !show;
    document.body.classList.toggle('has-quote-tray', show);
    quoteTrayCount.textContent = `${list.length} ${list.length === 1 ? 'line' : 'lines'} in brief`;
    quoteTrayItems.textContent = list.join(' · ');
  }

  if (productSelect && list.length > 0) {
    productSelect.value = list.length === 1 ? list[0] : 'Multi-color / custom mix';
  }
};

addSkuButtons.forEach((btn) => {
  btn.addEventListener('click', () => {
    const sku = btn.dataset.addSku;
    if (selectedSkus.has(sku)) selectedSkus.delete(sku);
    else selectedSkus.add(sku);
    syncQuoteBasket();
  });
});

quoteTrayClear?.addEventListener('click', () => {
  selectedSkus.clear();
  syncQuoteBasket();
  if (productSelect) productSelect.value = '';
});

// Interactive 8-color swatch filter for the B2B comparison ledger
const swatchButtons = document.querySelectorAll('.swatch-btn');
const swatchReset = document.getElementById('swatch-reset');
const ledgerBody = document.querySelector('.spec-table tbody');
const ledgerRows = document.querySelectorAll('.spec-table tbody tr[data-colors]');
if (swatchButtons.length && ledgerBody) {
  let activeColor = null;
  const applyColor = (color, sku = null) => {
    activeColor = color;
    swatchButtons.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.color === color)));
    if (swatchReset) swatchReset.hidden = !color;
    ledgerBody.classList.toggle('has-color-filter', Boolean(color));
    ledgerRows.forEach((row) => {
      const colors = (row.dataset.colors || '').split(',');
      row.classList.toggle('is-color-match', Boolean(color) && colors.includes(color));
    });
    if (color && sku && selectedSkus.size === 0 && productSelect) {
      productSelect.value = sku;
    }
  };
  swatchButtons.forEach((btn) => {
    btn.addEventListener('click', () => {
      const next = activeColor === btn.dataset.color ? null : btn.dataset.color;
      applyColor(next, btn.dataset.sku);
    });
  });
  swatchReset?.addEventListener('click', () => applyColor(null));
}

// Lazy-loaded interactive ERP buyer map (extracts 55 KB SVG off initial HTML)
const mapSlot = document.getElementById('buyer-map-slot');
const regionButtons = document.querySelectorAll('[data-region-btn]');
if (mapSlot || document.querySelector('.buyer-map-svg')) {
  let buyerMap = document.querySelector('.buyer-map-svg');
  let lockedRegion = null;
  let hoveredRegion = null;
  let loadingMap = null;

  const applyRegion = (reg) => {
    if (buyerMap && buyerMap.tagName.toLowerCase() === 'svg') {
      if (reg) buyerMap.setAttribute('data-active-region', reg);
      else buyerMap.removeAttribute('data-active-region');
    }
  };

  const ensureMapLoaded = () => {
    if (buyerMap || !mapSlot) return Promise.resolve(buyerMap);
    if (loadingMap) return loadingMap;
    const src = mapSlot.dataset.mapSrc;
    loadingMap = fetch(src)
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.text();
      })
      .then((svgText) => {
        const doc = new DOMParser().parseFromString(svgText, 'image/svg+xml');
        const svgEl = doc.documentElement;
        if (!svgEl || svgEl.tagName.toLowerCase() !== 'svg') throw new Error('Invalid SVG');
        const imported = document.importNode(svgEl, true);
        mapSlot.replaceChildren(imported);
        buyerMap = imported;
        applyRegion(lockedRegion || hoveredRegion);
        return buyerMap;
      })
      .catch(() => {
        const img = document.createElement('img');
        img.src = src;
        img.width = 960;
        img.height = 422;
        img.alt = 'Global export buyer distribution from Bali, Indonesia across 26 countries';
        img.className = 'buyer-map-svg';
        mapSlot.replaceChildren(img);
        buyerMap = img;
        return buyerMap;
      });
    return loadingMap;
  };

  if (mapSlot) {
    if ('IntersectionObserver' in window) {
      const mapIo = new IntersectionObserver((entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          mapIo.disconnect();
          ensureMapLoaded();
        }
      }, { rootMargin: '400px 0px' });
      mapIo.observe(mapSlot);
    } else {
      ensureMapLoaded();
    }
  }

  regionButtons.forEach((btn) => {
    const reg = btn.dataset.regionBtn;
    btn.addEventListener('mouseenter', () => {
      hoveredRegion = reg;
      ensureMapLoaded();
      if (!lockedRegion) applyRegion(reg);
    });
    btn.addEventListener('mouseleave', () => {
      hoveredRegion = null;
      if (!lockedRegion) applyRegion(null);
    });
    btn.addEventListener('focus', () => {
      hoveredRegion = reg;
      ensureMapLoaded();
      if (!lockedRegion) applyRegion(reg);
    });
    btn.addEventListener('blur', () => {
      hoveredRegion = null;
      if (!lockedRegion) applyRegion(null);
    });
    btn.addEventListener('click', () => {
      const next = lockedRegion === reg ? null : reg;
      lockedRegion = next;
      regionButtons.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.regionBtn === next)));
      ensureMapLoaded().then(() => applyRegion(next));
    });
  });
}

// Accessible :user-invalid ARIA sync and single polite live announcer
const form = document.getElementById('rfq-form');
if (form) {
  const flagged = new WeakSet();
  const announced = new WeakSet();
  const announcer = document.createElement('div');
  announcer.setAttribute('aria-live', 'polite');
  announcer.classList.add('visually-hidden');
  document.body.append(announcer);
  let announceTimer;
  let announcedField;

  const linkError = (el, shown) => {
    const errorId = el.dataset.error;
    if (!errorId) return;
    const ids = (el.getAttribute('aria-describedby') || '').split(/\s+/).filter((id) => id && id !== errorId);
    if (shown) ids.push(errorId);
    if (ids.length) el.setAttribute('aria-describedby', ids.join(' '));
    else el.removeAttribute('aria-describedby');
  };

  const syncAria = (el, announce = false) => {
    if (!el.matches?.('input[type="text"], input[type="email"], select, textarea')) return;
    if (el.matches(':user-invalid')) {
      if (announce && !announced.has(el)) {
        const error = document.getElementById(el.dataset.error);
        if (error) {
          const label = el.labels?.[0] ? `${el.labels[0].textContent.trim()}: ` : '';
          clearTimeout(announceTimer);
          announcer.textContent = '';
          announcedField = el;
          announceTimer = setTimeout(() => {
            announcer.textContent = label + error.textContent.replace(/\s+/g, ' ').trim();
          }, 500);
        }
        announced.add(el);
      }
      el.setAttribute('aria-invalid', 'true');
      linkError(el, true);
      flagged.add(el);
    } else if (flagged.has(el) || el.getAttribute('aria-invalid') !== 'true') {
      el.setAttribute('aria-invalid', 'false');
      linkError(el, false);
      flagged.delete(el);
      announced.delete(el);
      if (announcedField === el) {
        clearTimeout(announceTimer);
        announcer.textContent = '';
      }
    }
  };

  form.querySelectorAll('input[type="text"], input[type="email"], select, textarea').forEach((el) => syncAria(el));
  form.addEventListener('blur', (e) => syncAria(e.target, true), true);
  form.addEventListener('input', (e) => { if (e.target.hasAttribute('aria-invalid')) syncAria(e.target); });
  form.addEventListener('change', (e) => syncAria(e.target, true), true);
  form.addEventListener('invalid', (e) => { announced.add(e.target); syncAria(e.target); }, true);

  const copyText = async (text) => {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      const tmp = document.createElement('textarea');
      tmp.value = text;
      tmp.setAttribute('readonly', '');
      tmp.style.position = 'fixed';
      tmp.style.opacity = '0';
      document.body.append(tmp);
      tmp.select();
      const ok = document.execCommand('copy');
      tmp.remove();
      return ok;
    }
  };

  // shortcut: auto-copies a brief for Instagram DM or Etsy Messages; wire to Formspree or hello@thebalidupa.com once custom domain is live
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!form.checkValidity()) {
      form.querySelector(':invalid')?.focus();
      return;
    }
    const data = new FormData(form);
    const chosenLines = selectedSkus.size > 0 ? Array.from(selectedSkus).join(', ') : null;
    const summary = [
      'Bali Dupa Wholesale Brief',
      `Studio: ${data.get('name')}`,
      `Email: ${data.get('email')}`,
      `Blank family: ${data.get('product')}`,
      ...(chosenLines ? [`Selected lines: ${chosenLines}`] : []),
      `Length / format: ${data.get('length')}`,
      `Estimated quantity: ${data.get('qty')}`,
      `Repeat refill: ${data.get('repeat') ? 'Yes (match prior spec)' : 'No'}`,
      `Destination / notes: ${data.get('country')}`
    ].join('\n');
    const output = document.getElementById('quote-output');
    const status = document.getElementById('copy-status');
    document.getElementById('quote-text').textContent = summary;
    output.classList.add('visible');
    window.dispatchEvent(new CustomEvent('balidupa:rfq-submit', {
      detail: {
        product_family: String(data.get('product') || ''),
        length_format: String(data.get('length') || ''),
        qty_tier: String(data.get('qty') || ''),
        repeat_refill: Boolean(data.get('repeat')),
        sku_count: selectedSkus.size
      }
    }));
    const ok = await copyText(summary);
    status.textContent = ok
      ? 'Copied automatically. Paste into Instagram DM or Etsy Messages.'
      : 'Select and copy the text above';
    output.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  });

  document.getElementById('copy-quote').addEventListener('click', async () => {
    const text = document.getElementById('quote-text').textContent;
    const status = document.getElementById('copy-status');
    const ok = await copyText(text);
    status.textContent = ok ? 'Copied to clipboard' : 'Select and copy the text above';
  });
}

// Analytics & conversion tracking (idle-loaded so LCP stays fast; inactive until IDs are set)
(() => {
  const ANALYTICS = {
    ga4Id: 'G-4ZZTV8WPPW',
    clarityId: 'zy4x2itozo'
  };

  const trackEvent = (name, params = {}) => {
    if (typeof window.gtag === 'function') {
      window.gtag('event', name, params);
    }
    if (typeof window.clarity === 'function') {
      window.clarity('event', name);
    }
  };

  const loadAnalytics = () => {
    if (ANALYTICS.ga4Id) {
      window.dataLayer = window.dataLayer || [];
      window.gtag = function gtag() { window.dataLayer.push(arguments); };
      window.gtag('js', new Date());
      window.gtag('config', ANALYTICS.ga4Id, { anonymize_ip: true });
      const gaScript = document.createElement('script');
      gaScript.async = true;
      gaScript.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(ANALYTICS.ga4Id)}`;
      document.head.appendChild(gaScript);
    }

    if (ANALYTICS.clarityId) {
      window.clarity = window.clarity || function clarity() {
        (window.clarity.q = window.clarity.q || []).push(arguments);
      };
      const clarityScript = document.createElement('script');
      clarityScript.async = true;
      clarityScript.src = `https://www.clarity.ms/tag/${encodeURIComponent(ANALYTICS.clarityId)}`;
      document.head.appendChild(clarityScript);
    }
  };

  if (ANALYTICS.ga4Id || ANALYTICS.clarityId) {
    const scheduleInit = () => {
      if ('requestIdleCallback' in window) {
        window.requestIdleCallback(loadAnalytics, { timeout: 2000 });
      } else {
        setTimeout(loadAnalytics, 1500);
      }
    };
    if (document.readyState === 'complete') scheduleInit();
    else window.addEventListener('load', scheduleInit, { once: true });
  }

  document.addEventListener('click', (e) => {
    const link = e.target.closest?.('a[href]');
    if (link) {
      const href = link.getAttribute('href') || '';
      const label = (link.textContent || link.getAttribute('aria-label') || '').replace(/\s+/g, ' ').trim().slice(0, 60);

      if (href.includes('etsy.com/messages')) {
        trackEvent('etsy_message_click', {
          location: link.classList.contains('fab-message') ? 'floating_button' : 'quote_output'
        });
      } else if (href.includes('thebalidupa.etsy.com')) {
        const match = href.match(/\/listing\/(\d+)/);
        if (match) {
          trackEvent('etsy_listing_click', { listing_id: match[1], link_text: label });
        } else {
          trackEvent('etsy_shop_click', { link_text: label });
        }
      } else if (href.includes('instagram.com/thebalidupa')) {
        trackEvent('instagram_dm_click', { link_text: label });
      } else if (/\.pdf(\?|#|$)/i.test(href)) {
        const fileName = href.split('?')[0].split('#')[0].split('/').pop() || href;
        trackEvent('spec_pdf_download', { file_name: fileName });
      }
    }

    const skuBtn = e.target.closest?.('[data-add-sku]');
    if (skuBtn) {
      const sku = skuBtn.dataset.addSku || '';
      if (skuBtn.getAttribute('aria-pressed') === 'true') {
        trackEvent('quote_sku_add', { sku });
      }
    }
  });

  window.addEventListener('balidupa:rfq-submit', (e) => {
    trackEvent('quote_brief_submit', e.detail || {});
  });
})();
