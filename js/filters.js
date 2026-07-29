/**
 * ADHIKAR — Filters Module
 * Client-side filter state management and application.
 */

const filters = (() => {

  // ─── Filter State ─────────────────────────────────────────────
  const _state = {
    govtLevel:  '',     // 'central' | 'state' | ''
    state:      '',     // state id
    category:   '',     // category id
    beneficiary:'',
    gender:     '',     // 'male' | 'female' | ''
    area:       '',     // 'rural' | 'urban' | ''
    occupation: '',
    search:     '',
    sort:       'relevance', // 'relevance' | 'alpha' | 'newest'
  };

  function getState() { return { ..._state }; }

  function setState(updates) {
    Object.assign(_state, updates);
    _broadcastChange();
  }

  function reset() {
    Object.keys(_state).forEach(k => {
      if (k === 'sort') _state[k] = 'relevance';
      else _state[k] = '';
    });
    _broadcastChange();
  }

  function _broadcastChange() {
    document.dispatchEvent(new CustomEvent('filterschange', { detail: { ..._state } }));
  }

  // ─── Apply Filters ────────────────────────────────────────────
  function applyFilters(allSchemes) {
    let results = [...allSchemes];

    // Government level
    if (_state.govtLevel) {
      results = results.filter(s => s.governmentLevel === _state.govtLevel);
    }

    // State (handle 'all' schemes too)
    if (_state.state) {
      results = results.filter(s =>
        s.state === 'all' || s.state === _state.state
      );
    }

    // Category
    if (_state.category) {
      results = results.filter(s => s.category === _state.category);
    }

    // Beneficiary
    if (_state.beneficiary) {
      results = results.filter(s =>
        s.beneficiaries?.some(b => b.toLowerCase().includes(_state.beneficiary.toLowerCase()))
      );
    }

    // Gender
    if (_state.gender) {
      results = results.filter(s => {
        const g = s.eligibilityRules?.gender;
        return !g || g === 'all' || g === _state.gender;
      });
    }

    // Area
    if (_state.area) {
      results = results.filter(s => {
        const rural = s.eligibilityRules?.rural;
        if (rural === null || rural === undefined) return true;
        if (_state.area === 'rural')  return rural === true;
        if (_state.area === 'urban')  return rural === false;
        return true;
      });
    }

    // Occupation
    if (_state.occupation) {
      results = results.filter(s => {
        const occs = s.eligibilityRules?.occupations || [];
        return !occs.length || occs.includes(_state.occupation);
      });
    }

    // Text search (applied separately via search module, but can be combined)
    if (_state.search) {
      const q = _state.search.toLowerCase();
      results = results.filter(s => {
        const text = [s.name, s.nameHindi, s.shortDescription, ...(s.tags || []), ...(s.beneficiaries || [])].join(' ').toLowerCase();
        return text.includes(q);
      });
    }

    // Sort
    results = sortSchemes(results, _state.sort);

    return results;
  }

  function sortSchemes(schemes, sortBy) {
    switch (sortBy) {
      case 'alpha':
        return [...schemes].sort((a, b) => a.name.localeCompare(b.name));
      case 'newest':
        return [...schemes].sort((a, b) => {
          const da = new Date(a.lastVerified || '2000-01-01');
          const db = new Date(b.lastVerified || '2000-01-01');
          return db - da;
        });
      case 'relevance':
      default:
        return [...schemes].sort((a, b) => {
          const fa = a.featured ? 1 : 0;
          const fb = b.featured ? 1 : 0;
          return fb - fa;
        });
    }
  }

  // ─── Active Filter Count ──────────────────────────────────────
  function getActiveCount() {
    const keys = ['govtLevel', 'state', 'category', 'beneficiary', 'gender', 'area', 'occupation', 'search'];
    return keys.filter(k => !!_state[k]).length;
  }

  function getActiveFilters() {
    const labels = {
      govtLevel:   { 'central': 'Central Government', 'state': 'State Government' },
      gender:      { 'male': 'Male', 'female': 'Female' },
      area:        { 'rural': 'Rural', 'urban': 'Urban' },
    };

    const active = [];
    if (_state.govtLevel)  active.push({ key: 'govtLevel',   label: labels.govtLevel[_state.govtLevel] || _state.govtLevel });
    if (_state.state)      active.push({ key: 'state',       label: `State: ${_state.state.toUpperCase()}` });
    if (_state.category)   active.push({ key: 'category',    label: `Category: ${_state.category}` });
    if (_state.beneficiary)active.push({ key: 'beneficiary', label: `Beneficiary: ${_state.beneficiary}` });
    if (_state.gender)     active.push({ key: 'gender',      label: labels.gender[_state.gender] || _state.gender });
    if (_state.area)       active.push({ key: 'area',        label: labels.area[_state.area] || _state.area });
    if (_state.occupation) active.push({ key: 'occupation',  label: `Occupation: ${_state.occupation}` });

    return active;
  }

  // ─── UI Binding ───────────────────────────────────────────────
  function bindFilterUI(containerSelector = '.filter-panel') {
    const container = document.querySelector(containerSelector);
    if (!container) return;

    // Chip filters
    container.querySelectorAll('.filter-chip[data-filter-key]').forEach(chip => {
      chip.addEventListener('click', () => {
        const key   = chip.getAttribute('data-filter-key');
        const value = chip.getAttribute('data-filter-value');
        const current = _state[key];

        // Toggle off if already active
        const newVal = current === value ? '' : value;
        setState({ [key]: newVal });

        // Update UI
        container.querySelectorAll(`.filter-chip[data-filter-key="${key}"]`).forEach(c => {
          c.classList.toggle('active', c.getAttribute('data-filter-value') === newVal && newVal !== '');
        });
      });
    });

    // Select filters
    container.querySelectorAll('select[data-filter-key]').forEach(sel => {
      sel.addEventListener('change', () => {
        setState({ [sel.getAttribute('data-filter-key')]: sel.value });
      });
    });

    // Clear button
    container.querySelector('.filter-clear-btn')?.addEventListener('click', () => {
      reset();
      container.querySelectorAll('.filter-chip.active').forEach(c => c.classList.remove('active'));
      container.querySelectorAll('select[data-filter-key]').forEach(s => s.value = '');
    });

    // Sort select
    document.querySelector('#sort-select')?.addEventListener('change', (e) => {
      setState({ sort: e.target.value });
    });
  }

  function renderActiveFilterTags(container) {
    if (!container) return;
    const active = getActiveFilters();
    container.innerHTML = active.map(f => `
      <div class="active-filter-tag">
        ${f.label}
        <button class="active-filter-remove" data-filter-key="${f.key}" aria-label="Remove ${f.label} filter">
          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <path d="M18 6 6 18M6 6l12 12"/>
          </svg>
        </button>
      </div>
    `).join('');

    container.querySelectorAll('.active-filter-remove').forEach(btn => {
      btn.addEventListener('click', () => {
        const key = btn.getAttribute('data-filter-key');
        setState({ [key]: '' });
        // Sync filter panel UI
        document.querySelectorAll(`.filter-chip[data-filter-key="${key}"]`).forEach(c => c.classList.remove('active'));
        const sel = document.querySelector(`select[data-filter-key="${key}"]`);
        if (sel) sel.value = '';
      });
    });
  }

  // ─── URL Params Sync ──────────────────────────────────────────
  function loadFromUrl() {
    const params = new URLSearchParams(window.location.search);
    const updates = {};
    ['govtLevel','state','category','beneficiary','gender','area','occupation','search','sort'].forEach(k => {
      const v = params.get(k);
      if (v) updates[k] = v;
    });
    // Also handle 'q' as search
    const q = params.get('q') || params.get('persona');
    if (q) updates.search = q;
    if (Object.keys(updates).length) Object.assign(_state, updates);
  }

  function syncToUrl() {
    const params = new URLSearchParams();
    Object.entries(_state).forEach(([k, v]) => {
      if (v && v !== 'relevance') params.set(k, v);
    });
    const newUrl = `${window.location.pathname}${params.toString() ? '?' + params.toString() : ''}`;
    window.history.replaceState({}, '', newUrl);
  }

  return {
    getState, setState, reset,
    applyFilters, sortSchemes,
    getActiveCount, getActiveFilters,
    bindFilterUI, renderActiveFilterTags,
    loadFromUrl, syncToUrl,
  };
})();

export default filters;
