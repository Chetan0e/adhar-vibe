/**
 * ADHIKAR — Accessibility Module
 * Text resizing, skip links, focus management, keyboard shortcuts.
 */

import storage from './storage.js';

const accessibility = (() => {

  const SIZES = ['sm', 'base', 'lg', 'xl'];

  function init() {
    // Apply saved text size
    storage.initTextSize();

    // Text size controls
    document.querySelectorAll('[data-textsize]').forEach(btn => {
      btn.addEventListener('click', () => {
        const action = btn.getAttribute('data-textsize');
        changeTextSize(action);
      });
    });

    // Keyboard accessibility
    initKeyboardNav();
  }

  function changeTextSize(action) {
    const current = storage.getTextSize();
    const idx = SIZES.indexOf(current);
    let newIdx = idx;

    if (action === 'increase') newIdx = Math.min(idx + 1, SIZES.length - 1);
    else if (action === 'decrease') newIdx = Math.max(idx - 1, 0);
    else if (action === 'reset') newIdx = 1; // 'base'

    const newSize = SIZES[newIdx];
    storage.setTextSize(newSize);
    updateTextSizeButtons(newSize);
  }

  function updateTextSizeButtons(size) {
    const idx = SIZES.indexOf(size);
    const decreaseBtn = document.querySelector('[data-textsize="decrease"]');
    const increaseBtn = document.querySelector('[data-textsize="increase"]');
    if (decreaseBtn) decreaseBtn.disabled = idx === 0;
    if (increaseBtn) increaseBtn.disabled = idx === SIZES.length - 1;
  }

  // ─── Keyboard Nav ─────────────────────────────────────────────
  function initKeyboardNav() {
    // Global Escape to close modals/drawers
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        // Close any open search suggestions
        document.querySelectorAll('.search-suggestions.open').forEach(s => s.classList.remove('open'));
      }
    });

    // Arrow key navigation for card grids
    document.addEventListener('keydown', (e) => {
      if (!['ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(e.key)) return;
      const focused = document.activeElement;
      if (!focused) return;
      const group = focused.closest('[role="grid"], [data-arrowkey]');
      if (!group) return;

      const items = Array.from(group.querySelectorAll('.filter-chip, .persona-card, .state-card'));
      const currentIdx = items.indexOf(focused);
      if (currentIdx === -1) return;

      let nextIdx = currentIdx;
      if (e.key === 'ArrowRight' || e.key === 'ArrowDown') nextIdx = Math.min(currentIdx + 1, items.length - 1);
      if (e.key === 'ArrowLeft'  || e.key === 'ArrowUp')   nextIdx = Math.max(currentIdx - 1, 0);

      if (nextIdx !== currentIdx) {
        e.preventDefault();
        items[nextIdx]?.focus();
      }
    });
  }

  // ─── Focus Trap ──────────────────────────────────────────────
  function trapFocus(container) {
    const focusableSelectors = [
      'a[href]',
      'button:not([disabled])',
      'input:not([disabled])',
      'select:not([disabled])',
      'textarea:not([disabled])',
      '[tabindex]:not([tabindex="-1"])',
    ].join(', ');

    const focusable = Array.from(container.querySelectorAll(focusableSelectors));
    const first = focusable[0];
    const last  = focusable[focusable.length - 1];

    function handleTab(e) {
      if (e.key !== 'Tab') return;
      if (e.shiftKey) {
        if (document.activeElement === first) { last?.focus(); e.preventDefault(); }
      } else {
        if (document.activeElement === last) { first?.focus(); e.preventDefault(); }
      }
    }

    container.addEventListener('keydown', handleTab);
    first?.focus();

    return () => container.removeEventListener('keydown', handleTab);
  }

  // ─── Announce to Screen Reader ─────────────────────────────────
  let announcer = null;

  function announce(message, assertive = false) {
    if (!announcer) {
      announcer = document.createElement('div');
      announcer.className = 'sr-only';
      announcer.setAttribute('aria-live', 'polite');
      announcer.setAttribute('aria-atomic', 'true');
      document.body.appendChild(announcer);
    }
    announcer.setAttribute('aria-live', assertive ? 'assertive' : 'polite');
    announcer.textContent = '';
    requestAnimationFrame(() => { announcer.textContent = message; });
  }

  // ─── Offline Detection ─────────────────────────────────────────
  function initOfflineDetection() {
    const notice = document.getElementById('offline-notice');
    if (!notice) return;
    window.addEventListener('offline', () => notice.classList.add('visible'));
    window.addEventListener('online',  () => notice.classList.remove('visible'));
  }

  return { init, changeTextSize, trapFocus, announce, initOfflineDetection };
})();

export default accessibility;
