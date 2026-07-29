/**
 * ADHIKAR — Schemes Module
 * Loads, stores, and renders scheme data for English, Hindi, and Marathi.
 */

import storage from './storage.js';
import i18n from './i18n.js';

let _allSchemes = [];
let _allCategories = [];

const schemes = (() => {

  // ─── Data Loading ─────────────────────────────────────────────
  async function loadSchemes() {
    if (_allSchemes.length) return _allSchemes;
    try {
      const resp = await fetch('./data/schemes.json');
      _allSchemes = await resp.json();
      return _allSchemes;
    } catch (e) {
      console.error('Failed to load schemes:', e);
      return [];
    }
  }

  async function loadCategories() {
    if (_allCategories.length) return _allCategories;
    try {
      const resp = await fetch('./data/categories.json');
      _allCategories = await resp.json();
      // Compute scheme counts
      _allCategories.forEach(cat => {
        cat.schemeCount = _allSchemes.filter(s => s.category === cat.id && s.status === 'active').length;
      });
      return _allCategories;
    } catch (e) {
      console.error('Failed to load categories:', e);
      return [];
    }
  }

  function getAll() { return _allSchemes; }
  function getCategories() { return _allCategories; }

  function getById(id) {
    return _allSchemes.find(s => s.id === id) || null;
  }

  function getByIds(ids) {
    return ids.map(id => getById(id)).filter(Boolean);
  }

  function getFeatured() {
    return _allSchemes.filter(s => s.featured && s.status === 'active');
  }

  function getByCategory(catId) {
    return _allSchemes.filter(s => s.category === catId && s.status === 'active');
  }

  function getByState(stateId) {
    return _allSchemes.filter(s =>
      (s.state === 'all' || s.state === stateId) && s.status === 'active'
    );
  }

  // ─── Persona Mapping ──────────────────────────────────────────
  const PERSONA_MAP = {
    student:      s => s.beneficiaries?.includes('students') || s.eligibilityRules?.studentRequired,
    farmer:       s => s.beneficiaries?.includes('farmers'),
    woman:        s => s.beneficiaries?.includes('women') || s.eligibilityRules?.gender === 'female',
    senior:       s => s.beneficiaries?.includes('senior-citizens') || (s.eligibilityRules?.minAge >= 60),
    jobseeker:    s => s.beneficiaries?.includes('job-seekers') || s.beneficiaries?.includes('unemployed'),
    entrepreneur: s => s.beneficiaries?.includes('entrepreneurs'),
    worker:       s => s.beneficiaries?.includes('workers'),
    disabled:     s => s.beneficiaries?.includes('persons-with-disabilities') || s.eligibilityRules?.disabilityRequired,
    parent:       s => s.beneficiaries?.includes('parents') || s.beneficiaries?.includes('girls'),
    msme:         s => s.beneficiaries?.includes('msme'),
  };

  function getByPersona(personaKey) {
    const filter = PERSONA_MAP[personaKey];
    if (!filter) return _allSchemes.filter(s => s.status === 'active');
    return _allSchemes.filter(s => s.status === 'active' && filter(s));
  }

  function getPersonaCount(personaKey) {
    return getByPersona(personaKey).length;
  }

  // ─── Rendering Helpers ────────────────────────────────────────
  function renderGovernmentBadge(scheme) {
    const lang = i18n.getLang();
    if (scheme.governmentLevel === 'central') {
      const label = lang === 'hi' ? '🏛 केंद्र सरकार' : (lang === 'mr' ? '🏛 केंद्र सरकार' : '🏛 Central');
      return `<span class="badge badge-central">${label}</span>`;
    } else {
      const label = lang === 'hi' ? '🗺 राज्य सरकार' : (lang === 'mr' ? '🗺 राज्य सरकार' : '🗺 State');
      return `<span class="badge badge-state">${label}</span>`;
    }
  }

  function renderCategoryBadge(scheme) {
    const cat = _allCategories.find(c => c.id === scheme.category);
    if (!cat) return '';
    const lang = i18n.getLang();
    let name = cat.name;
    if (lang === 'hi' && cat.nameHindi) name = cat.nameHindi;
    if (lang === 'mr' && cat.nameMarathi) name = cat.nameMarathi;
    return `<span class="badge badge-neutral">${name}</span>`;
  }

  function renderSaveButton(schemeId) {
    const saved = storage.isSaved(schemeId);
    const saveLabel = i18n.t('scheme.save');
    const savedLabel = i18n.t('scheme.saved');
    return `
      <button class="scheme-card-save ${saved ? 'saved' : ''}"
              data-save-id="${schemeId}"
              aria-label="${saved ? savedLabel : saveLabel}"
              title="${saved ? savedLabel : saveLabel}">
        <svg viewBox="0 0 24 24" fill="${saved ? 'currentColor' : 'none'}" stroke="currentColor" stroke-width="2">
          <path d="m19 21-7-4-7 4V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v16z"/>
        </svg>
      </button>
    `;
  }

  function renderSchemeCard(scheme, opts = {}) {
    const { showDemo = true, showCompare = false } = opts;
    const govBadge = renderGovernmentBadge(scheme);
    const catBadge = renderCategoryBadge(scheme);
    const saveBtn  = renderSaveButton(scheme.id);
    const verifiedDate = scheme.lastVerified
      ? i18n.formatDate(scheme.lastVerified, { year: 'numeric', month: 'short' })
      : i18n.t('scheme.lastverified');
    const lang = i18n.getLang();

    let name = scheme.name;
    if (lang === 'hi' && scheme.nameHindi) name = scheme.nameHindi;
    if (lang === 'mr' && scheme.nameMarathi) name = scheme.nameMarathi;

    let desc = scheme.shortDescription;
    if (lang === 'hi' && scheme.descriptionHindi) desc = scheme.descriptionHindi;
    if (lang === 'mr' && scheme.shortDescriptionMarathi) desc = scheme.shortDescriptionMarathi;

    const viewLabel = i18n.t('scheme.view');
    const compareLabel = i18n.t('scheme.compare');
    const verifiedLabel = i18n.t('scheme.lastverified');

    return `
      <article class="scheme-card animate-on-scroll" data-scheme-id="${scheme.id}">
        <div class="scheme-card-accent accent-${scheme.governmentLevel}"></div>
        <div class="scheme-card-body">
          <div class="scheme-card-top">
            <div class="scheme-card-badges">
              ${govBadge}
              ${catBadge}
            </div>
            ${saveBtn}
          </div>
          <h3 class="scheme-card-name">${name}</h3>
          <p class="scheme-card-ministry text-muted text-xs">${scheme.ministry}</p>
          <p class="scheme-card-desc line-clamp-3">${desc || ''}</p>
          <div class="scheme-card-benefit">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="14" height="14">
              <path d="M12 2v20M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"/>
            </svg>
            <span class="scheme-card-benefit-text">${scheme.benefits?.summary || 'Benefits available'}</span>
          </div>
          <div class="scheme-card-meta">
            <span class="scheme-card-verified text-xs">
              ${verifiedLabel}: ${verifiedDate}
            </span>
            <span class="badge ${scheme.status === 'active' ? 'badge-success' : 'badge-warning'}">
              <span class="badge-dot ${scheme.status === 'active' ? 'badge-dot-success' : 'badge-dot-warning'}"></span>
              ${scheme.status === 'active' ? 'Active' : 'Check Status'}
            </span>
          </div>
        </div>
        ${showDemo && scheme.dataStatus === 'demo' ? `
          <div class="scheme-card-demo-notice">
            ⚠ ${i18n.t('scheme.demo.notice')}
          </div>
        ` : ''}
        <div class="scheme-card-footer">
          <a href="scheme.html?id=${scheme.id}" class="btn btn-outline btn-sm">${viewLabel}</a>
          ${showCompare ? `<button class="btn btn-ghost btn-sm" data-compare-id="${scheme.id}">${compareLabel}</button>` : ''}
        </div>
      </article>
    `;
  }

  function renderSkeletonCards(count = 6) {
    return Array.from({ length: count }, () => `
      <div class="skeleton skeleton-card"></div>
    `).join('');
  }

  function renderEmptyState(message, subMessage, clearBtn = false) {
    return `
      <div class="empty-state" role="status">
        <div class="empty-state-icon">📋</div>
        <h3>${message}</h3>
        <p>${subMessage}</p>
        ${clearBtn ? `<button class="btn btn-outline" onclick="window.location.reload()">${i18n.t('empty.clear')}</button>` : ''}
      </div>
    `;
  }

  // ─── Save Button Handler ──────────────────────────────────────
  function bindSaveButtons(container = document) {
    container.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-save-id]');
      if (!btn) return;
      const id = btn.getAttribute('data-save-id');
      if (!id) return;

      const saveLabel = i18n.t('scheme.save');
      const savedLabel = i18n.t('scheme.saved');

      if (storage.isSaved(id)) {
        storage.removeScheme(id);
        btn.classList.remove('saved');
        btn.querySelector('svg')?.setAttribute('fill', 'none');
        btn.setAttribute('aria-label', saveLabel);
        _dispatchEvent('scheme:unsaved', { id });
      } else {
        storage.saveScheme(id);
        btn.classList.add('saved');
        btn.querySelector('svg')?.setAttribute('fill', 'currentColor');
        btn.setAttribute('aria-label', savedLabel);
        _dispatchEvent('scheme:saved', { id });
      }
    });
  }

  function _dispatchEvent(type, detail) {
    document.dispatchEvent(new CustomEvent(type, { detail }));
  }

  return {
    loadSchemes, loadCategories,
    getAll, getCategories, getById, getByIds, getFeatured,
    getByCategory, getByState, getByPersona, getPersonaCount,
    renderGovernmentBadge, renderCategoryBadge, renderSaveButton,
    renderSchemeCard, renderSkeletonCards, renderEmptyState,
    bindSaveButtons,
    PERSONA_MAP,
  };
})();

export default schemes;
