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

// Pre-fill blank family when clicking a catalog bulk quote link
document.querySelectorAll('[data-sku]').forEach((link) => {
  link.addEventListener('click', () => {
    const select = document.getElementById('product');
    if (select) select.value = link.dataset.sku;
  });
});

// Interactive ERP buyer map region highlighting (progressive enhancement)
const buyerMap = document.querySelector('.buyer-map-svg');
const regionButtons = document.querySelectorAll('[data-region-btn]');
if (buyerMap && regionButtons.length) {
  let lockedRegion = null;
  const applyRegion = (reg) => {
    if (reg) buyerMap.setAttribute('data-active-region', reg);
    else buyerMap.removeAttribute('data-active-region');
  };
  regionButtons.forEach((btn) => {
    const reg = btn.dataset.regionBtn;
    btn.addEventListener('mouseenter', () => { if (!lockedRegion) applyRegion(reg); });
    btn.addEventListener('mouseleave', () => { if (!lockedRegion) applyRegion(null); });
    btn.addEventListener('focus', () => { if (!lockedRegion) applyRegion(reg); });
    btn.addEventListener('blur', () => { if (!lockedRegion) applyRegion(null); });
    btn.addEventListener('click', () => {
      const next = lockedRegion === reg ? null : reg;
      lockedRegion = next;
      regionButtons.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.regionBtn === next)));
      applyRegion(next);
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
    const summary = [
      'Bali Dupa Wholesale Brief',
      `Studio: ${data.get('name')}`,
      `Email: ${data.get('email')}`,
      `Blank family: ${data.get('product')}`,
      `Length / format: ${data.get('length')}`,
      `Estimated quantity: ${data.get('qty')}`,
      `Repeat refill: ${data.get('repeat') ? 'Yes (match prior spec)' : 'No'}`,
      `Destination / notes: ${data.get('country')}`
    ].join('\n');
    const output = document.getElementById('quote-output');
    const status = document.getElementById('copy-status');
    document.getElementById('quote-text').textContent = summary;
    output.classList.add('visible');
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
