/**
 * ADHIKAR — i18n (Internationalization)
 * Manages English, Hindi, and Marathi (en, hi, mr) translations.
 */

const i18n = (() => {
  let _currentLang = 'en';
  let _translations = {};

  const LOCALES = {
    en: 'en-IN',
    hi: 'hi-IN',
    mr: 'mr-IN',
  };

  const ANNOUNCEMENTS = {
    en: 'Language changed to English.',
    hi: 'भाषा हिन्दी में बदल दी गई है।',
    mr: 'भाषा मराठीमध्ये बदलली आहे.',
  };

  async function init() {
    // Load translations
    try {
      const resp = await fetch('./data/translations.json');
      _translations = await resp.json();
    } catch (e) {
      console.warn('i18n: Could not load translations', e);
      _translations = { en: {}, hi: {}, mr: {} };
    }

    // Restore saved language (support both 'adhikar_lang' and 'adhikar-language')
    const saved = localStorage.getItem('adhikar_lang') || localStorage.getItem('adhikar-language');
    if (saved && ['en', 'hi', 'mr'].includes(saved)) {
      _currentLang = saved;
    } else {
      // Detect browser language
      const browserLang = (navigator.language || '').toLowerCase();
      if (browserLang.startsWith('hi')) _currentLang = 'hi';
      else if (browserLang.startsWith('mr')) _currentLang = 'mr';
    }

    apply(false); // Initial apply without voice announcement
  }

  function t(key, fallback) {
    const dict = _translations[_currentLang] || {};
    const enDict = _translations['en'] || {};
    if (dict[key] !== undefined) return dict[key];
    if (enDict[key] !== undefined) return enDict[key];
    if (fallback !== undefined) return fallback;
    return null; // Return null so apply() does not overwrite inner text with raw key string
  }

  function apply(announceChoice = true) {
    // Update data-i18n elements
    document.querySelectorAll('[data-i18n]').forEach(el => {
      const key = el.getAttribute('data-i18n');
      const text = t(key);
      if (text !== null && text !== undefined) {
        if (el.tagName === 'INPUT' && (el.type === 'text' || el.type === 'search')) {
          el.placeholder = text;
        } else {
          el.textContent = text;
        }
      }
    });

    document.querySelectorAll('[data-i18n-placeholder]').forEach(el => {
      const key = el.getAttribute('data-i18n-placeholder');
      const text = t(key);
      if (text !== null && text !== undefined) el.placeholder = text;
    });

    document.querySelectorAll('[data-i18n-title]').forEach(el => {
      const key = el.getAttribute('data-i18n-title');
      const text = t(key);
      if (text !== null && text !== undefined) el.title = text;
    });

    document.querySelectorAll('[data-i18n-aria]').forEach(el => {
      const key = el.getAttribute('data-i18n-aria');
      const text = t(key);
      if (text !== null && text !== undefined) el.setAttribute('aria-label', text);
    });

    // Update lang attribute on html tag
    document.documentElement.lang = _currentLang;

    // Update active language buttons across all selectors
    document.querySelectorAll('[data-lang-toggle]').forEach(btn => {
      const lang = btn.getAttribute('data-lang-toggle');
      const isActive = lang === _currentLang;
      btn.classList.toggle('active', isActive);
      btn.setAttribute('aria-pressed', String(isActive));
    });

    // Screen reader announcement on language change
    if (announceChoice && ANNOUNCEMENTS[_currentLang]) {
      announceToScreenReader(ANNOUNCEMENTS[_currentLang]);
    }

    // Emit event
    document.dispatchEvent(new CustomEvent('langchange', { detail: { lang: _currentLang } }));
  }

  function setLanguage(lang) {
    if (!['en', 'hi', 'mr'].includes(lang)) return;
    _currentLang = lang;
    localStorage.setItem('adhikar_lang', lang);
    localStorage.setItem('adhikar-language', lang);
    apply(true);
  }

  function getLang() { return _currentLang; }

  function getLocale() { return LOCALES[_currentLang] || 'en-IN'; }

  function getAll() { return _translations[_currentLang] || {}; }

  // ── Locale-Sensitive Formatting Helpers ──────────────────────
  function formatNumber(num) {
    if (num === null || num === undefined) return '';
    try {
      return new Intl.NumberFormat(getLocale()).format(num);
    } catch {
      return String(num);
    }
  }

  function formatCurrency(amount) {
    if (amount === null || amount === undefined) return '';
    try {
      return new Intl.NumberFormat(getLocale(), {
        style: 'currency',
        currency: 'INR',
        maximumFractionDigits: 0
      }).format(amount);
    } catch {
      return `₹${amount}`;
    }
  }

  function formatDate(dateInput, options = { year: 'numeric', month: 'long', day: 'numeric' }) {
    if (!dateInput) return '';
    try {
      const date = new Date(dateInput);
      return new Intl.DateTimeFormat(getLocale(), options).format(date);
    } catch {
      return String(dateInput);
    }
  }

  function announceToScreenReader(message) {
    let liveRegion = document.getElementById('a11y-announcer');
    if (!liveRegion) {
      liveRegion = document.createElement('div');
      liveRegion.id = 'a11y-announcer';
      liveRegion.className = 'sr-only';
      liveRegion.setAttribute('aria-live', 'polite');
      liveRegion.setAttribute('aria-atomic', 'true');
      document.body.appendChild(liveRegion);
    }
    liveRegion.textContent = '';
    requestAnimationFrame(() => {
      liveRegion.textContent = message;
    });
  }

  return {
    init, t, apply, setLanguage, getLang, getLocale, getAll,
    formatNumber, formatCurrency, formatDate, announceToScreenReader
  };
})();

export default i18n;
