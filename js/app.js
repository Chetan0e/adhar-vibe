/**
 * ADHIKAR — App Bootstrap
 * Initializes shared components and handles multilingual updates across all pages.
 */

import i18n from './i18n.js';
import ui from './ui.js';
import accessibility from './accessibility.js';
import storage from './storage.js';

async function init() {
  // 1. Init translations
  await i18n.init();

  // 2. Init accessibility (text size)
  accessibility.init();

  // 3. Init mobile nav drawer
  ui.initMobileNav();

  // 4. Highlight active nav item
  ui.highlightActiveNav();

  // 5. Init sticky header
  ui.initStickyHeader();

  // 6. Init accordions
  ui.initAccordions();

  // 7. Init scroll reveal animations
  ui.initScrollReveal();

  // 8. Language toggle buttons
  document.querySelectorAll('[data-lang-toggle]').forEach(btn => {
    btn.addEventListener('click', () => {
      const lang = btn.getAttribute('data-lang-toggle');
      i18n.setLanguage(lang);
    });
  });

  // 9. Offline detection
  accessibility.initOfflineDetection();

  // 10. Saved count badge
  updateSavedBadge();
  document.addEventListener('savedchange', updateSavedBadge);

  // 11. Run page-specific init
  const page = window.location.pathname.split('/').pop() || 'index.html';
  await runPageInit(page);

  // 12. Listen to language changes and re-render dynamic content
  document.addEventListener('langchange', async () => {
    const { default: schemes } = await import('./schemes.js');
    if (page === 'index.html' || page === '') {
      renderPersonaCards(schemes);
      renderCategories(schemes);
      renderFeaturedSchemes(schemes);
    } else if (page === 'schemes.html') {
      const { default: filtersMod } = await import('./filters.js');
      renderSchemesList(schemes, filtersMod);
    } else if (page === 'scheme.html') {
      const { default: searchMod } = await import('./search.js');
      const id = searchMod.getQueryParam('id');
      if (id) {
        const scheme = schemes.getById(id);
        if (scheme) renderSchemeDetail(scheme, schemes);
      }
    } else if (page === 'saved.html') {
      renderSavedPage(schemes);
    } else if (page === 'compare.html') {
      renderComparePage(schemes);
    }
  });
}

function updateSavedBadge() {
  const badge = document.getElementById('saved-count-badge');
  if (!badge) return;
  const count = storage.getSaved().length;
  badge.textContent = count > 0 ? count : '';
  badge.style.display = count > 0 ? 'inline-flex' : 'none';
}

async function runPageInit(page) {
  switch (page) {
    case 'index.html':
    case '':
      await initHomePage();
      break;
    case 'schemes.html':
      await initSchemesPage();
      break;
    case 'scheme.html':
      await initSchemeDetailPage();
      break;
    case 'eligibility.html':
      await initEligibilityPage();
      break;
    case 'saved.html':
      await initSavedPage();
      break;
    case 'compare.html':
      await initComparePage();
      break;
    case 'about.html':
    case 'help.html':
      // static pages, i18n.apply() handles data-i18n attributes
      break;
  }
}

// ─── Homepage ─────────────────────────────────────────────────────
async function initHomePage() {
  const { default: schemes } = await import('./schemes.js');
  const { default: searchMod } = await import('./search.js');

  await schemes.loadSchemes();
  await schemes.loadCategories();

  // Render persona cards with counts
  renderPersonaCards(schemes);

  // Render categories
  renderCategories(schemes);

  // Render featured schemes
  renderFeaturedSchemes(schemes);

  // Render states
  renderStatesSection();

  // Hero search
  searchMod.initSearchUI({
    inputId: 'hero-search',
    suggestionsId: 'hero-suggestions',
    clearBtnId: 'hero-search-clear',
    getSchemesForSuggestions: schemes.getAll,
    navigateOnEnter: true,
  });

  // Search example chips
  document.querySelectorAll('.search-example-chip').forEach(chip => {
    chip.addEventListener('click', () => {
      window.location.href = `schemes.html?q=${encodeURIComponent(chip.textContent.trim())}`;
    });
  });

  // Save buttons on featured cards
  schemes.bindSaveButtons(document);

  // Listen for saved events → toast
  document.addEventListener('scheme:saved', () => {
    ui.toast(i18n.t('toast.saved'), 'success');
  });
  document.addEventListener('scheme:unsaved', () => {
    ui.toast(i18n.t('toast.removed'), 'default');
  });

  // Persona card click
  document.querySelectorAll('.persona-card[data-persona]').forEach(card => {
    card.addEventListener('click', () => {
      const p = card.getAttribute('data-persona');
      window.location.href = `schemes.html?persona=${p}`;
    });
    card.addEventListener('keydown', e => {
      if (e.key === 'Enter' || e.key === ' ') card.click();
    });
    card.setAttribute('role', 'button');
    card.setAttribute('tabindex', '0');
  });
}

function renderPersonaCards(schemes) {
  const personas = [
    { key: 'student',    emoji: '🎓', nameKey: 'persona.student',    descKey: 'persona.student.desc' },
    { key: 'farmer',     emoji: '🌾', nameKey: 'persona.farmer',     descKey: 'persona.farmer.desc' },
    { key: 'woman',      emoji: '👩', nameKey: 'persona.woman',      descKey: 'persona.woman.desc' },
    { key: 'senior',     emoji: '👴', nameKey: 'persona.senior',     descKey: 'persona.senior.desc' },
    { key: 'jobseeker',  emoji: '💼', nameKey: 'persona.jobseeker',  descKey: 'persona.jobseeker.desc' },
    { key: 'entrepreneur',emoji:'🏢', nameKey: 'persona.entrepreneur',descKey: 'persona.entrepreneur.desc' },
    { key: 'worker',     emoji: '🔧', nameKey: 'persona.worker',     descKey: 'persona.worker.desc' },
    { key: 'disabled',   emoji: '♿', nameKey: 'persona.disabled',   descKey: 'persona.disabled.desc' },
    { key: 'parent',     emoji: '👨‍👩‍👧', nameKey: 'persona.parent', descKey: 'persona.parent.desc' },
    { key: 'msme',       emoji: '🏭', nameKey: 'persona.msme',       descKey: 'persona.msme.desc' },
  ];

  const container = document.getElementById('persona-cards');
  if (!container) return;

  container.innerHTML = personas.map(p => {
    const count = schemes.getPersonaCount(p.key);
    return `
      <div class="persona-card" data-persona="${p.key}">
        <div class="persona-emoji">${p.emoji}</div>
        <div class="persona-name" data-i18n="${p.nameKey}">${i18n.t(p.nameKey)}</div>
        <div class="persona-desc" data-i18n="${p.descKey}">${i18n.t(p.descKey)}</div>
        <div class="persona-count">${count} ${i18n.t('persona.schemes')}</div>
      </div>
    `;
  }).join('');
}

function renderCategories(schemes) {
  const container = document.getElementById('categories-grid');
  if (!container) return;
  const categories = schemes.getCategories();
  const shown = categories.slice(0, 8); // Show first 8
  const lang = i18n.getLang();

  const iconMap = {
    education: '🎓', agriculture: '🌾', healthcare: '🏥', employment: '💼',
    skills: '🔧', business: '🏢', women: '👩', housing: '🏠',
    'social-welfare': '🤝', pension: '🛡', financial: '🏦', rural: '🗺',
    urban: '🏙', disability: '♿',
  };

  container.innerHTML = shown.map(cat => {
    let name = cat.name;
    if (lang === 'hi' && cat.nameHindi) name = cat.nameHindi;
    if (lang === 'mr' && cat.nameMarathi) name = cat.nameMarathi;

    let desc = cat.description;
    if (lang === 'hi' && cat.descriptionHindi) desc = cat.descriptionHindi;
    if (lang === 'mr' && cat.descriptionMarathi) desc = cat.descriptionMarathi;

    return `
      <a href="schemes.html?category=${cat.id}" class="category-card" style="--category-color:${cat.color}">
        <div class="category-icon">${iconMap[cat.id] || '📋'}</div>
        <div class="category-name">${name}</div>
        <div class="category-desc">${desc}</div>
        <div class="category-count">${cat.schemeCount} ${i18n.t('persona.schemes')} →</div>
      </a>
    `;
  }).join('');
}

function renderFeaturedSchemes(schemes) {
  const container = document.getElementById('featured-schemes');
  if (!container) return;
  const featured = schemes.getFeatured().slice(0, 6);
  if (!featured.length) { container.innerHTML = `<p class="text-muted">${i18n.t('empty.search')}</p>`; return; }
  container.innerHTML = featured.map(s => schemes.renderSchemeCard(s, { showCompare: true })).join('');
  ui.initScrollReveal();
}

async function renderStatesSection() {
  const container = document.getElementById('states-grid');
  if (!container) return;

  try {
    const resp = await fetch('./data/states.json');
    const states = await resp.json();
    const major = states.filter(s => s.type === 'state').slice(0, 16);
    container.innerHTML = major.map(s => `
      <a href="schemes.html?state=${s.id}" class="state-card">
        <div class="state-name">${s.name}</div>
        <div class="state-type">${s.type === 'state' ? 'State' : 'UT'}</div>
      </a>
    `).join('');
  } catch (e) {
    console.error('Failed to load states for homepage', e);
  }
}

// ─── Schemes Page ──────────────────────────────────────────────────
async function initSchemesPage() {
  const { default: schemes } = await import('./schemes.js');
  const { default: searchMod } = await import('./search.js');
  const { default: filtersMod } = await import('./filters.js');

  await schemes.loadSchemes();
  await schemes.loadCategories();

  // Load URL params
  filtersMod.loadFromUrl();

  // Search in URL
  const urlQ = searchMod.getQueryParam('q') || searchMod.getQueryParam('persona');
  if (urlQ) {
    const searchInput = document.getElementById('schemes-search');
    if (searchInput) searchInput.value = urlQ;
    filtersMod.setState({ search: urlQ });
  }

  // Load category, state from URL
  const urlCat   = searchMod.getQueryParam('category');
  const urlState = searchMod.getQueryParam('state');
  if (urlCat)   filtersMod.setState({ category: urlCat });
  if (urlState) filtersMod.setState({ state: urlState });

  // Bind filters
  filtersMod.bindFilterUI('.filter-panel');

  // Init search
  searchMod.initSearchUI({
    inputId: 'schemes-search',
    suggestionsId: 'schemes-suggestions',
    clearBtnId: 'schemes-search-clear',
    getSchemesForSuggestions: schemes.getAll,
    onSearch: (q) => { filtersMod.setState({ search: q }); },
  });

  // Populate state select
  populateStateSelect('filter-state-select');

  // Populate category filter chips
  populateCategoryFilter(schemes.getCategories());

  // Render and listen
  renderSchemesList(schemes, filtersMod);

  document.addEventListener('filterschange', () => {
    renderSchemesList(schemes, filtersMod);
    filtersMod.syncToUrl();
  });

  // Save events
  schemes.bindSaveButtons(document);
  document.addEventListener('scheme:saved',   () => ui.toast(i18n.t('toast.saved'), 'success'));
  document.addEventListener('scheme:unsaved', () => ui.toast(i18n.t('toast.removed'), 'default'));

  // Mobile filter drawer
  document.getElementById('open-filter-drawer')?.addEventListener('click', () => {
    ui.openDrawer('filter-drawer');
  });
  document.getElementById('close-filter-drawer')?.addEventListener('click', () => {
    ui.closeDrawer('filter-drawer');
  });
  document.getElementById('apply-filter-drawer')?.addEventListener('click', () => {
    ui.closeDrawer('filter-drawer');
  });
}

function renderSchemesList(schemes, filtersMod) {
  const container = document.getElementById('schemes-list');
  const countEl   = document.getElementById('schemes-count');
  const activeFiltersEl = document.getElementById('active-filters');

  if (!container) return;

  const allSchemes = schemes.getAll().filter(s => s.status === 'active');
  const filtered   = filtersMod.applyFilters(allSchemes);

  // Active filter tags
  filtersMod.renderActiveFilterTags(activeFiltersEl);

  // Count
  if (countEl) {
    countEl.innerHTML = `<span>${filtered.length}</span> ${i18n.t('schemes.count')}`;
  }

  if (!filtered.length) {
    container.innerHTML = `
      <div class="empty-state" role="status">
        <div class="empty-state-icon">📋</div>
        <h3>${i18n.t('empty.filter')}</h3>
        <p>Try removing some filters or searching with different terms.</p>
        <button class="btn btn-outline" id="clear-all-filters">${i18n.t('empty.clear')}</button>
      </div>
    `;
    document.getElementById('clear-all-filters')?.addEventListener('click', () => {
      filtersMod.reset();
      document.querySelectorAll('.filter-chip.active').forEach(c => c.classList.remove('active'));
      document.querySelectorAll('select[data-filter-key]').forEach(s => s.value = '');
    });
    return;
  }

  // Paginate
  const PAGE_SIZE = 12;
  const currentCount = parseInt(container.dataset.loaded || PAGE_SIZE);
  const shown = filtered.slice(0, currentCount);
  const hasMore = filtered.length > currentCount;

  container.innerHTML = shown.map((s) =>
    schemes.renderSchemeCard(s, { showCompare: true })
  ).join('');

  // Load more
  const loadMoreWrap = document.getElementById('load-more-wrap');
  if (loadMoreWrap) {
    loadMoreWrap.innerHTML = hasMore
      ? `<button class="btn btn-outline" id="load-more-btn">Load More (${filtered.length - currentCount} remaining)</button>`
      : '';

    document.getElementById('load-more-btn')?.addEventListener('click', () => {
      container.dataset.loaded = currentCount + PAGE_SIZE;
      renderSchemesList(schemes, filtersMod);
    });
  }

  ui.initScrollReveal();
}

async function populateStateSelect(selectId) {
  const sel = document.getElementById(selectId);
  if (!sel) return;
  try {
    const resp = await fetch('./data/states.json');
    const states = await resp.json();
    const sorted = states.sort((a, b) => a.name.localeCompare(b.name));
    sel.innerHTML = `<option value="">All States</option>` +
      `<optgroup label="States">` +
      sorted.filter(s => s.type === 'state').map(s => `<option value="${s.id}">${s.name}</option>`).join('') +
      `</optgroup><optgroup label="Union Territories">` +
      sorted.filter(s => s.type === 'ut').map(s => `<option value="${s.id}">${s.name}</option>`).join('') +
      `</optgroup>`;

    const { default: filtersMod } = await import('./filters.js');
    const state = filtersMod.getState().state;
    if (state) sel.value = state;
  } catch (e) { console.warn('Could not load states for select', e); }
}

function populateCategoryFilter(categories) {
  const container = document.getElementById('category-filter-chips');
  if (!container) return;
  const lang = i18n.getLang();
  const iconMap = { education:'🎓', agriculture:'🌾', healthcare:'🏥', employment:'💼', skills:'🔧', business:'🏢', women:'👩', housing:'🏠', 'social-welfare':'🤝', pension:'🛡', financial:'🏦', rural:'🗺', urban:'🏙', disability:'♿' };
  
  container.innerHTML = categories.map(cat => {
    let name = cat.name;
    if (lang === 'hi' && cat.nameHindi) name = cat.nameHindi;
    if (lang === 'mr' && cat.nameMarathi) name = cat.nameMarathi;

    return `
      <button class="filter-chip" data-filter-key="category" data-filter-value="${cat.id}" type="button">
        ${iconMap[cat.id] || '📋'} ${name}
      </button>
    `;
  }).join('');
  
  import('./filters.js').then(m => m.default.bindFilterUI('.filter-panel'));
}

// ─── Scheme Detail Page ────────────────────────────────────────────
async function initSchemeDetailPage() {
  const { default: schemes } = await import('./schemes.js');
  const { default: searchMod } = await import('./search.js');

  await schemes.loadSchemes();
  await schemes.loadCategories();

  const id = searchMod.getQueryParam('id');
  if (!id) {
    document.getElementById('scheme-content')?.insertAdjacentHTML('beforeend',
      '<div class="empty-state"><div class="empty-state-icon">❌</div><h3>Scheme not found</h3><p>The requested scheme could not be found.</p><a href="schemes.html" class="btn btn-outline">Browse Schemes</a></div>'
    );
    return;
  }

  const scheme = schemes.getById(id);
  if (!scheme) {
    window.location.href = 'schemes.html';
    return;
  }

  renderSchemeDetail(scheme, schemes);
  schemes.bindSaveButtons(document);

  document.addEventListener('scheme:saved',   () => ui.toast(i18n.t('toast.saved'), 'success'));
  document.addEventListener('scheme:unsaved', () => ui.toast(i18n.t('toast.removed'), 'default'));
}

function renderSchemeDetail(scheme, schemes) {
  const lang = i18n.getLang();
  let name = scheme.name;
  if (lang === 'hi' && scheme.nameHindi) name = scheme.nameHindi;
  if (lang === 'mr' && scheme.nameMarathi) name = scheme.nameMarathi;

  document.title = `${name} — ADHIKAR`;

  // Breadcrumb
  const breadcrumb = document.getElementById('scheme-breadcrumb');
  if (breadcrumb) {
    const cat = schemes.getCategories().find(c => c.id === scheme.category);
    let catName = cat ? cat.name : '';
    if (cat && lang === 'hi' && cat.nameHindi) catName = cat.nameHindi;
    if (cat && lang === 'mr' && cat.nameMarathi) catName = cat.nameMarathi;

    breadcrumb.innerHTML = `
      <a href="index.html">${i18n.t('nav.home')}</a>
      <span class="breadcrumb-sep">›</span>
      <a href="schemes.html">${i18n.t('nav.find')}</a>
      <span class="breadcrumb-sep">›</span>
      ${cat ? `<a href="schemes.html?category=${cat.id}">${catName}</a><span class="breadcrumb-sep">›</span>` : ''}
      <span class="breadcrumb-current">${name}</span>
    `;
  }

  const content = document.getElementById('scheme-content');
  if (!content) return;

  const verifiedDate = scheme.lastVerified
    ? i18n.formatDate(scheme.lastVerified, { year: 'numeric', month: 'long', day: 'numeric' })
    : i18n.t('scheme.lastverified');

  let desc = scheme.description || scheme.shortDescription;
  if (lang === 'hi' && scheme.descriptionHindi) desc = scheme.descriptionHindi;
  if (lang === 'mr' && scheme.descriptionMarathi) desc = scheme.descriptionMarathi;

  content.innerHTML = `
    ${scheme.dataStatus === 'demo' ? `
      <div class="demo-notice" style="margin-bottom:1rem">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3Z"/><path d="M12 9v4M12 17h.01"/></svg>
        <span><strong>Demo Data:</strong> ${i18n.t('scheme.demo.notice')}</span>
      </div>
    ` : ''}

    <div class="scheme-detail-header">
      <div class="scheme-card-badges" style="margin-bottom:1rem;gap:0.5rem;display:flex;flex-wrap:wrap">
        ${schemes.renderGovernmentBadge(scheme)}
        ${schemes.renderCategoryBadge(scheme)}
        <span class="badge badge-success"><span class="badge-dot badge-dot-success"></span> Active</span>
      </div>
      <h1 class="scheme-detail-name">${name}</h1>
      ${scheme.nameHindi && lang !== 'hi' ? `<div class="scheme-detail-name-hindi">${scheme.nameHindi}</div>` : ''}
      ${scheme.nameMarathi && lang !== 'mr' ? `<div class="scheme-detail-name-hindi">${scheme.nameMarathi}</div>` : ''}
      <p style="color:var(--color-text-muted);font-size:var(--text-sm);margin-top:0.5rem">
        <strong>${scheme.ministry}</strong> · ${scheme.department || ''}
        <span style="margin-left:1rem;color:var(--color-text-disabled)">${i18n.t('scheme.lastverified')}: ${verifiedDate}</span>
      </p>
      <div class="scheme-detail-actions">
        ${scheme.officialUrl ? `<a href="${scheme.officialUrl}" target="_blank" rel="noopener noreferrer" class="btn btn-accent">${i18n.t('scheme.apply')}</a>` : ''}
        <button class="btn btn-outline" data-save-id="${scheme.id}">
          <svg viewBox="0 0 24 24" fill="${storage.isSaved(scheme.id) ? 'currentColor' : 'none'}" stroke="currentColor" stroke-width="2" width="16" height="16"><path d="m19 21-7-4-7 4V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v16z"/></svg>
          ${storage.isSaved(scheme.id) ? i18n.t('scheme.saved') : i18n.t('scheme.save')}
        </button>
        <button class="btn btn-ghost" onclick="navigator.share ? navigator.share({title:'${name}',url:location.href}) : (navigator.clipboard.writeText(location.href).then(()=>{}))">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="16" height="16"><path d="M4 12v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8"/><polyline points="16 6 12 2 8 6"/><line x1="12" x2="12" y1="2" y2="15"/></svg>
          Share
        </button>
      </div>
    </div>

    <div class="scheme-section">
      <div class="tabs">
        <div class="tab-list" role="tablist">
          <button class="tab-btn active" role="tab" aria-selected="true" data-tab="overview">📋 Overview</button>
          <button class="tab-btn" role="tab" aria-selected="false" data-tab="benefits">💰 Benefits</button>
          <button class="tab-btn" role="tab" aria-selected="false" data-tab="eligibility">✅ Eligibility</button>
          <button class="tab-btn" role="tab" aria-selected="false" data-tab="documents">📄 Documents</button>
          <button class="tab-btn" role="tab" aria-selected="false" data-tab="apply">📝 How to Apply</button>
          <button class="tab-btn" role="tab" aria-selected="false" data-tab="dates">📅 Important Dates</button>
          <button class="tab-btn" role="tab" aria-selected="false" data-tab="faq">❓ FAQs</button>
        </div>

        <div class="tab-panel" id="tab-overview" role="tabpanel">
          <p style="font-size:var(--text-base);line-height:var(--leading-relaxed);color:var(--color-text-secondary)">
            ${desc || 'No description available.'}
          </p>
          ${scheme.tags?.length ? `
            <div style="margin-top:1.5rem;display:flex;flex-wrap:wrap;gap:0.5rem">
              ${scheme.tags.map(t => `<span class="badge badge-neutral">${t}</span>`).join('')}
            </div>
          ` : ''}
        </div>

        <div class="tab-panel" id="tab-benefits" role="tabpanel" hidden>
          <div class="benefit-highlight">
            <div class="benefit-highlight-amount">${scheme.benefits?.summary || 'Benefits available'}</div>
            <div class="benefit-highlight-label">Primary Benefit</div>
          </div>
          ${scheme.benefits?.details?.length ? `
            <ul style="margin-top:1rem">
              ${scheme.benefits.details.map(d => `
                <li style="display:flex;align-items:flex-start;gap:0.75rem;padding:0.5rem 0;border-bottom:1px solid var(--color-border-light);font-size:var(--text-sm);color:var(--color-text-secondary)">
                  <svg viewBox="0 0 24 24" fill="none" stroke="var(--color-success)" stroke-width="2.5" width="16" height="16" style="flex-shrink:0;margin-top:2px"><path d="M20 6 9 17l-5-5"/></svg>
                  ${d}
                </li>
              `).join('')}
            </ul>
          ` : ''}
        </div>

        <div class="tab-panel" id="tab-eligibility" role="tabpanel" hidden>
          <p style="font-size:var(--text-base);color:var(--color-text-secondary);margin-bottom:1rem">${scheme.eligibility?.summary || ''}</p>
          <div class="eligibility-criteria-list">
            ${(scheme.eligibility?.criteria || []).map(c => `
              <div class="eligibility-criterion">${c}</div>
            `).join('')}
          </div>
        </div>

        <div class="tab-panel" id="tab-documents" role="tabpanel" hidden>
          <div class="doc-checklist">
            ${(scheme.documents || []).map(doc => `
              <div class="doc-item">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M14.5 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7.5L14.5 2z"/><polyline points="14 2 14 8 20 8"/></svg>
                ${doc}
              </div>
            `).join('')}
          </div>
        </div>

        <div class="tab-panel" id="tab-apply" role="tabpanel" hidden>
          <div class="steps-list">
            ${(scheme.applicationProcess?.steps || []).map((step, i) => `
              <div class="step-item">
                <div class="step-number-circle">${i + 1}</div>
                <div class="step-content">${step}</div>
              </div>
            `).join('')}
          </div>
          ${scheme.officialUrl ? `
            <a href="${scheme.officialUrl}" target="_blank" rel="noopener noreferrer" class="btn btn-accent" style="margin-top:1rem;width:100%;justify-content:center">
              ${i18n.t('scheme.apply')}
            </a>
          ` : ''}
        </div>

        <div class="tab-panel" id="tab-dates" role="tabpanel" hidden>
          ${scheme.importantDates ? `
            <div style="padding:1rem;background:var(--color-surface-2);border-radius:var(--radius-lg);margin-bottom:1rem">
              <div style="font-size:var(--text-sm);font-weight:var(--weight-semibold);margin-bottom:0.5rem">Application Deadline</div>
              <div style="font-size:var(--text-base);color:var(--color-text-secondary)">${scheme.importantDates.applicationDeadline || 'Not specified'}</div>
            </div>
          ` : '<p class="text-muted">No specific dates available. Check the official portal for current deadlines.</p>'}
        </div>

        <div class="tab-panel" id="tab-faq" role="tabpanel" hidden>
          <div class="accordion-item">
            <button class="accordion-trigger" aria-expanded="false">
              <h4>Is this scheme currently active?</h4>
              <svg class="accordion-chevron" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="m6 9 6 6 6-6"/></svg>
            </button>
            <div class="accordion-content"><div class="accordion-inner"><div class="accordion-body">The scheme is shown as <strong>${scheme.status === 'active' ? 'Active' : 'Status Unknown'}</strong> based on our last verification on ${verifiedDate}. Please check the official portal for the latest status.</div></div></div>
          </div>
        </div>
      </div>
    </div>
  `;

  ui.initTabs(content);
  content.querySelectorAll('.tab-btn[data-tab]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const tabId = btn.getAttribute('data-tab');
      content.querySelectorAll('.tab-btn').forEach(b => { b.classList.remove('active'); b.setAttribute('aria-selected', 'false'); });
      btn.classList.add('active'); btn.setAttribute('aria-selected', 'true');
      content.querySelectorAll('.tab-panel').forEach(p => p.setAttribute('hidden', ''));
      const panel = document.getElementById(`tab-${tabId}`);
      if (panel) panel.removeAttribute('hidden');
    });
  });

  const firstPanel = document.getElementById('tab-overview');
  if (firstPanel) firstPanel.removeAttribute('hidden');

  ui.initAccordions(content);
  renderSchemeSidebar(scheme, schemes);
}

function renderSchemeSidebar(scheme, schemes) {
  const sidebar = document.getElementById('scheme-sidebar');
  if (!sidebar) return;
  const lang = i18n.getLang();
  const cat = schemes.getCategories().find(c => c.id === scheme.category);
  let catName = cat ? cat.name : scheme.category;
  if (cat && lang === 'hi' && cat.nameHindi) catName = cat.nameHindi;
  if (cat && lang === 'mr' && cat.nameMarathi) catName = cat.nameMarathi;

  sidebar.innerHTML = `
    <div class="scheme-sidebar-card">
      <div class="scheme-sidebar-header">
        <h3>Scheme at a Glance</h3>
      </div>
      ${[
        { label: 'Category', value: catName },
        { label: 'Government', value: scheme.governmentLevel === 'central' ? '🏛 Central' : '🗺 State' },
        { label: 'State', value: scheme.state === 'all' ? 'All India' : scheme.state?.toUpperCase() },
        { label: 'Ministry', value: scheme.ministry },
        { label: 'Application Mode', value: scheme.applicationMode },
        { label: 'Status', value: scheme.status === 'active' ? '🟢 Active' : '🟡 Check Status' },
      ].map(item => `
        <div class="scheme-sidebar-item">
          <span class="scheme-sidebar-label">${item.label}</span>
          <span class="scheme-sidebar-value">${item.value || '-'}</span>
        </div>
      `).join('')}
      ${scheme.officialUrl ? `<a href="${scheme.officialUrl}" target="_blank" rel="noopener noreferrer" class="scheme-apply-btn">${i18n.t('scheme.apply')}</a>` : ''}
    </div>
  `;
}

// ─── Eligibility Page ──────────────────────────────────────────────
async function initEligibilityPage() {
  const { default: eligibilityMod } = await import('./eligibility.js');
  await import('./schemes.js').then(m => m.default.loadSchemes());

  populateStateSelect('q-state');
  eligibilityMod.initForm();
  ui.initAccordions();
}

// ─── Saved Page ────────────────────────────────────────────────────
async function initSavedPage() {
  const { default: schemes } = await import('./schemes.js');
  await schemes.loadSchemes();
  await schemes.loadCategories();

  renderSavedPage(schemes);

  document.addEventListener('savedchange', () => renderSavedPage(schemes));
  schemes.bindSaveButtons(document);
  document.addEventListener('scheme:saved',   () => ui.toast(i18n.t('toast.saved'), 'success'));
  document.addEventListener('scheme:unsaved', () => ui.toast(i18n.t('toast.removed'), 'default'));

  document.getElementById('clear-all-saved')?.addEventListener('click', () => {
    if (confirm('Clear all saved schemes?')) {
      storage.clearSaved();
      ui.toast('All saved schemes cleared', 'default');
    }
  });

  document.getElementById('compare-saved-btn')?.addEventListener('click', () => {
    const savedIds = storage.getSaved().slice(0, 3);
    if (savedIds.length < 2) { ui.toast(i18n.t('toast.compare.max'), 'warning'); return; }
    savedIds.forEach(id => storage.addToCompare(id));
    window.location.href = 'compare.html';
  });
}

function renderSavedPage(schemes) {
  const container = document.getElementById('saved-list');
  if (!container) return;
  const savedIds = storage.getSaved();
  const savedSchemes = schemes.getByIds(savedIds);

  if (!savedSchemes.length) {
    container.innerHTML = `
      <div class="empty-state">
        <div class="empty-state-icon">🔖</div>
        <h3>${i18n.t('saved.empty')}</h3>
        <p>Browse schemes and click the bookmark icon to save them for later.</p>
        <a href="schemes.html" class="btn btn-primary">${i18n.t('saved.empty.cta')}</a>
      </div>
    `;
    return;
  }

  container.innerHTML = savedSchemes.map(s => schemes.renderSchemeCard(s, { showCompare: true })).join('');
  ui.initScrollReveal();
}

// ─── Compare Page ──────────────────────────────────────────────────
async function initComparePage() {
  const { default: schemes } = await import('./schemes.js');
  await schemes.loadSchemes();
  await schemes.loadCategories();

  const compareIds = storage.getCompare();
  if (!compareIds.length) {
    const saved = storage.getSaved().slice(0, 3);
    saved.forEach(id => storage.addToCompare(id));
  }

  renderComparePage(schemes);
  document.addEventListener('comparechange', () => renderComparePage(schemes));
}

function renderComparePage(schemes) {
  const container = document.getElementById('compare-content');
  if (!container) return;

  const compareIds = storage.getCompare();
  const compareSchemes = schemes.getByIds(compareIds);

  if (compareSchemes.length < 2) {
    container.innerHTML = `
      <div class="empty-state">
        <div class="empty-state-icon">⚖️</div>
        <h3>${i18n.t('compare.empty')}</h3>
        <a href="schemes.html" class="btn btn-primary" style="margin-top:1rem">${i18n.t('saved.empty.cta')}</a>
      </div>
    `;
    return;
  }

  const lang = i18n.getLang();

  const fields = [
    { label: i18n.t('compare.level'), fn: s => s.governmentLevel === 'central' ? '🏛 Central' : '🗺 State' },
    { label: i18n.t('compare.dept'), fn: s => s.ministry },
    { label: i18n.t('compare.benefits'), fn: s => s.benefits?.summary || '-' },
    { label: i18n.t('compare.eligibility'), fn: s => s.eligibility?.summary || '-' },
    { label: i18n.t('compare.mode'), fn: s => s.applicationMode || '-' },
  ];

  container.innerHTML = `
    <div class="compare-wrap">
      <table class="compare-table">
        <thead>
          <tr>
            <th style="width:160px">Criteria</th>
            ${compareSchemes.map(s => {
              let name = s.name;
              if (lang === 'hi' && s.nameHindi) name = s.nameHindi;
              if (lang === 'mr' && s.nameMarathi) name = s.nameMarathi;

              return `
                <th>
                  <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:0.5rem">
                    <div>
                      <div style="font-size:var(--text-sm);line-height:var(--leading-snug)">${name}</div>
                      <a href="scheme.html?id=${s.id}" style="font-size:var(--text-xs);font-weight:normal;color:var(--color-accent);text-decoration:underline">${i18n.t('scheme.view')} →</a>
                    </div>
                    <button class="btn btn-icon btn-icon-sm btn-ghost" onclick="removeFromCompare('${s.id}')" title="Remove">✕</button>
                  </div>
                </th>
              `;
            }).join('')}
          </tr>
        </thead>
        <tbody>
          ${fields.map(f => `
            <tr>
              <th>${f.label}</th>
              ${compareSchemes.map(s => `<td>${f.fn(s)}</td>`).join('')}
            </tr>
          `).join('')}
          <tr>
            <th>${i18n.t('compare.apply')}</th>
            ${compareSchemes.map(s => `
              <td>${s.officialUrl ? `<a href="${s.officialUrl}" target="_blank" rel="noopener noreferrer" class="btn btn-accent btn-sm">${i18n.t('scheme.apply')}</a>` : '-'}</td>
            `).join('')}
          </tr>
        </tbody>
      </table>
    </div>
  `;

  window.removeFromCompare = (id) => {
    storage.removeFromCompare(id);
    renderComparePage(schemes);
  };
}

// ─── Start ──────────────────────────────────────────────────────────
document.addEventListener('DOMContentLoaded', init);
