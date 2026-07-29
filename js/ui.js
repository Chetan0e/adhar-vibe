/**
 * ADHIKAR — UI Module
 * Toast, Modal, Drawer, Accordion, Tab management.
 */

const ui = (() => {

  // ─── Toast ───────────────────────────────────────────────────
  let toastContainer = null;

  function _getToastContainer() {
    if (!toastContainer) {
      toastContainer = document.createElement('div');
      toastContainer.className = 'toast-container';
      toastContainer.setAttribute('aria-live', 'polite');
      toastContainer.setAttribute('aria-atomic', 'false');
      document.body.appendChild(toastContainer);
    }
    return toastContainer;
  }

  function toast(message, type = 'default', duration = 3000) {
    const container = _getToastContainer();
    const el = document.createElement('div');
    el.className = `toast ${type !== 'default' ? `toast-${type}` : ''}`;
    el.setAttribute('role', 'status');

    const icons = {
      success: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M20 6 9 17l-5-5"/></svg>`,
      error:   `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><path d="m15 9-6 6M9 9l6 6"/></svg>`,
      warning: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3Z"/><path d="M12 9v4M12 17h.01"/></svg>`,
      default: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><path d="M12 16v-4M12 8h.01"/></svg>`,
    };

    el.innerHTML = `${icons[type] || icons.default}<span>${message}</span>`;
    container.appendChild(el);

    // Auto remove
    const timer = setTimeout(() => removeToast(el), duration);
    el.addEventListener('click', () => { clearTimeout(timer); removeToast(el); });

    return el;
  }

  function removeToast(el) {
    el.classList.add('toast-exit');
    el.addEventListener('animationend', () => el.remove(), { once: true });
    setTimeout(() => el.remove(), 400);
  }

  // ─── Modal ───────────────────────────────────────────────────
  let _modalStack = [];

  function openModal(id) {
    const overlay = document.getElementById(id);
    if (!overlay) return;
    overlay.classList.add('open');
    overlay.removeAttribute('hidden');
    document.body.style.overflow = 'hidden';
    _modalStack.push(id);

    // Focus management
    const focusable = overlay.querySelector('button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])');
    if (focusable) focusable.focus();

    // Close on overlay click
    overlay.addEventListener('click', (e) => {
      if (e.target === overlay) closeModal(id);
    }, { once: true });

    // Close on Escape
    const esc = (e) => { if (e.key === 'Escape') { closeModal(id); document.removeEventListener('keydown', esc); } };
    document.addEventListener('keydown', esc);
  }

  function closeModal(id) {
    const overlay = document.getElementById(id);
    if (!overlay) return;
    overlay.classList.remove('open');
    overlay.setAttribute('hidden', '');
    _modalStack = _modalStack.filter(m => m !== id);
    if (_modalStack.length === 0) document.body.style.overflow = '';
  }

  function createModal({ id, title, content, footer, size = '' }) {
    const existing = document.getElementById(id);
    if (existing) existing.remove();

    const overlay = document.createElement('div');
    overlay.id = id;
    overlay.className = 'modal-overlay';
    overlay.setAttribute('hidden', '');
    overlay.setAttribute('role', 'dialog');
    overlay.setAttribute('aria-modal', 'true');
    overlay.setAttribute('aria-labelledby', `${id}-title`);

    overlay.innerHTML = `
      <div class="modal ${size}">
        <div class="modal-header">
          <h2 class="modal-title" id="${id}-title">${title}</h2>
          <button class="modal-close" aria-label="Close dialog">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <path d="M18 6 6 18M6 6l12 12"/>
            </svg>
          </button>
        </div>
        <div class="modal-body">${content}</div>
        ${footer ? `<div class="modal-footer">${footer}</div>` : ''}
      </div>
    `;

    overlay.querySelector('.modal-close').addEventListener('click', () => closeModal(id));
    document.body.appendChild(overlay);
    return overlay;
  }

  // ─── Drawer (mobile filter / nav) ─────────────────────────────
  function openDrawer(id) {
    const drawer = document.getElementById(id);
    const overlay = document.getElementById(`${id}-overlay`);
    if (drawer) {
      drawer.classList.add('open');
      drawer.removeAttribute('hidden');
    }
    if (overlay) {
      overlay.classList.add('visible');
      overlay.removeAttribute('hidden');
    }
    document.body.style.overflow = 'hidden';

    const close = () => closeDrawer(id);
    if (overlay) overlay.addEventListener('click', close, { once: true });
    const esc = (e) => { if (e.key === 'Escape') { closeDrawer(id); document.removeEventListener('keydown', esc); } };
    document.addEventListener('keydown', esc);
  }

  function closeDrawer(id) {
    const drawer = document.getElementById(id);
    const overlay = document.getElementById(`${id}-overlay`);
    if (drawer) { drawer.classList.remove('open'); drawer.setAttribute('hidden', ''); }
    if (overlay) { overlay.classList.remove('visible'); overlay.setAttribute('hidden', ''); }
    document.body.style.overflow = '';
  }

  // ─── Mobile Navigation Drawer ─────────────────────────────────
  function initMobileNav() {
    const hamburger = document.getElementById('hamburger');
    const navDrawer  = document.getElementById('mobile-nav-drawer');
    const navOverlay = document.getElementById('mobile-nav-overlay');
    const drawerClose= document.getElementById('drawer-close');

    if (!hamburger || !navDrawer) return;

    hamburger.addEventListener('click', () => {
      const isOpen = hamburger.getAttribute('aria-expanded') === 'true';
      hamburger.setAttribute('aria-expanded', String(!isOpen));
      if (!isOpen) {
        openDrawer('mobile-nav-drawer');
      } else {
        closeDrawer('mobile-nav-drawer');
      }
    });

    if (drawerClose) {
      drawerClose.addEventListener('click', () => {
        hamburger.setAttribute('aria-expanded', 'false');
        closeDrawer('mobile-nav-drawer');
      });
    }

    // Close drawer when a link is clicked
    navDrawer.querySelectorAll('.drawer-nav-link').forEach(link => {
      link.addEventListener('click', () => {
        hamburger.setAttribute('aria-expanded', 'false');
        closeDrawer('mobile-nav-drawer');
      });
    });
  }

  // ─── Accordion ───────────────────────────────────────────────
  function initAccordions(container = document) {
    container.querySelectorAll('.accordion-trigger').forEach(trigger => {
      trigger.addEventListener('click', () => {
        const item = trigger.closest('.accordion-item');
        if (!item) return;
        const isOpen = item.classList.contains('open');
        // Close all siblings
        const parent = item.parentElement;
        if (parent) {
          parent.querySelectorAll('.accordion-item.open').forEach(openItem => {
            if (openItem !== item) {
              openItem.classList.remove('open');
              openItem.querySelector('.accordion-trigger')?.setAttribute('aria-expanded', 'false');
            }
          });
        }
        item.classList.toggle('open', !isOpen);
        trigger.setAttribute('aria-expanded', String(!isOpen));
      });
    });
  }

  // ─── Tabs ─────────────────────────────────────────────────────
  function initTabs(container = document) {
    container.querySelectorAll('.tab-list').forEach(tabList => {
      const tabs   = Array.from(tabList.querySelectorAll('.tab-btn'));
      const panels = Array.from(tabList.closest('.tabs')?.querySelectorAll('.tab-panel') || []);

      tabs.forEach((tab, i) => {
        tab.addEventListener('click', () => activateTab(tabs, panels, i));
        tab.addEventListener('keydown', (e) => {
          let next = i;
          if (e.key === 'ArrowRight') { next = (i + 1) % tabs.length; e.preventDefault(); }
          if (e.key === 'ArrowLeft')  { next = (i - 1 + tabs.length) % tabs.length; e.preventDefault(); }
          if (e.key === 'Home') { next = 0; e.preventDefault(); }
          if (e.key === 'End')  { next = tabs.length - 1; e.preventDefault(); }
          if (next !== i) { activateTab(tabs, panels, next); tabs[next].focus(); }
        });
      });
    });
  }

  function activateTab(tabs, panels, index) {
    tabs.forEach((tab, i) => {
      tab.classList.toggle('active', i === index);
      tab.setAttribute('aria-selected', String(i === index));
      tab.setAttribute('tabindex', i === index ? '0' : '-1');
    });
    panels.forEach((panel, i) => {
      panel.hidden = i !== index;
    });
  }

  // ─── Scroll Reveal ───────────────────────────────────────────
  function initScrollReveal() {
    if (!('IntersectionObserver' in window)) return;
    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) return;

    const observer = new IntersectionObserver((entries) => {
      entries.forEach(entry => {
        if (entry.isIntersecting) {
          entry.target.style.animationDelay = entry.target.dataset.delay || '0ms';
          entry.target.classList.add('card-animated');
          observer.unobserve(entry.target);
        }
      });
    }, { threshold: 0.1, rootMargin: '0px 0px -40px 0px' });

    document.querySelectorAll('.animate-on-scroll').forEach(el => {
      el.style.opacity = '0';
      observer.observe(el);
    });
  }

  // ─── Active Nav ───────────────────────────────────────────────
  function highlightActiveNav() {
    const path = window.location.pathname.split('/').pop() || 'index.html';
    document.querySelectorAll('.nav-link, .drawer-nav-link').forEach(link => {
      const href = link.getAttribute('href') || '';
      const isActive = href === path || (path === '' && href === 'index.html');
      link.classList.toggle('active', isActive);
    });
  }

  // ─── Sticky Header ───────────────────────────────────────────
  function initStickyHeader() {
    const header = document.querySelector('.site-header');
    if (!header) return;
    let lastScroll = 0;
    window.addEventListener('scroll', () => {
      const current = window.scrollY;
      if (current > 100 && current > lastScroll) {
        header.style.boxShadow = 'var(--shadow-lg)';
      } else {
        header.style.boxShadow = '';
      }
      lastScroll = current;
    }, { passive: true });
  }

  return {
    toast, openModal, closeModal, createModal,
    openDrawer, closeDrawer, initMobileNav,
    initAccordions, initTabs, initScrollReveal,
    highlightActiveNav, initStickyHeader,
  };
})();

export default ui;
