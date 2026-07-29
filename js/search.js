/**
 * ADHIKAR — Multilingual Search Module
 * Real-time client-side search supporting English, Hindi, and Marathi queries.
 */

import storage from './storage.js';

const search = (() => {

  // ─── Core Multilingual Search Logic ────────────────────────────
  function searchSchemes(schemes, query) {
    if (!query || query.trim().length < 1) return schemes;
    const q = query.trim().toLowerCase();
    const tokens = q.split(/\s+/);

    return schemes
      .map(scheme => {
        const searchText = [
          scheme.name,
          scheme.nameHindi,
          scheme.nameMarathi,
          scheme.shortDescription,
          scheme.shortDescriptionMarathi,
          scheme.description,
          scheme.descriptionHindi,
          scheme.descriptionMarathi,
          scheme.category,
          scheme.ministry,
          scheme.department,
          scheme.governmentLevel,
          scheme.state,
          ...(scheme.beneficiaries || []),
          ...(scheme.tags || []),
        ].filter(Boolean).join(' ').toLowerCase();

        // Score: exact name match > multilingual name > tags > text content
        let score = 0;
        tokens.forEach(token => {
          if (scheme.name?.toLowerCase().includes(token)) score += 10;
          if (scheme.nameHindi?.toLowerCase().includes(token)) score += 10;
          if (scheme.nameMarathi?.toLowerCase().includes(token)) score += 10;
          if (scheme.shortDescription?.toLowerCase().includes(token)) score += 5;
          if (scheme.shortDescriptionMarathi?.toLowerCase().includes(token)) score += 5;
          if ((scheme.tags || []).some(t => t.toLowerCase().includes(token))) score += 7;
          if ((scheme.beneficiaries || []).some(b => b.toLowerCase().includes(token))) score += 4;
          if (searchText.includes(token)) score += 1;
        });

        return { scheme, score };
      })
      .filter(r => r.score > 0)
      .sort((a, b) => b.score - a.score)
      .map(r => r.scheme);
  }

  // ─── Search UI Controller ─────────────────────────────────────
  function initSearchUI({
    inputId,
    suggestionsId,
    clearBtnId,
    onSearch,
    getSchemesForSuggestions,
    navigateOnEnter = false,
  }) {
    const input       = document.getElementById(inputId);
    const suggestions = document.getElementById(suggestionsId);
    const clearBtn    = document.getElementById(clearBtnId);

    if (!input) return;

    let debounceTimer = null;

    input.addEventListener('input', () => {
      const val = input.value;
      if (clearBtn) clearBtn.classList.toggle('visible', val.length > 0);
      clearTimeout(debounceTimer);
      debounceTimer = setTimeout(() => {
        if (onSearch) onSearch(val);
        if (suggestions && getSchemesForSuggestions) {
          showSuggestions(input, suggestions, val, getSchemesForSuggestions, navigateOnEnter);
        }
      }, 150);
    });

    input.addEventListener('keydown', (e) => {
      if (!suggestions) return;
      const items = suggestions.querySelectorAll('.suggestion-item');
      const highlighted = suggestions.querySelector('.suggestion-item.highlighted');
      const idx = highlighted ? Array.from(items).indexOf(highlighted) : -1;

      if (e.key === 'ArrowDown') {
        e.preventDefault();
        const next = items[Math.min(idx + 1, items.length - 1)];
        if (highlighted) highlighted.classList.remove('highlighted');
        next?.classList.add('highlighted');
        next?.scrollIntoView({ block: 'nearest' });
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        const prev = items[Math.max(idx - 1, 0)];
        if (highlighted) highlighted.classList.remove('highlighted');
        prev?.classList.add('highlighted');
        prev?.scrollIntoView({ block: 'nearest' });
      } else if (e.key === 'Enter') {
        e.preventDefault();
        if (highlighted) {
          highlighted.click();
        } else if (navigateOnEnter && input.value.trim()) {
          storage.addRecentSearch(input.value.trim());
          window.location.href = `schemes.html?q=${encodeURIComponent(input.value.trim())}`;
        } else if (onSearch) {
          storage.addRecentSearch(input.value.trim());
          onSearch(input.value);
          hideSuggestions(suggestions);
        }
      } else if (e.key === 'Escape') {
        hideSuggestions(suggestions);
        input.blur();
      }
    });

    input.addEventListener('focus', () => {
      if (input.value.length === 0 && suggestions) {
        showRecentSearches(input, suggestions, getSchemesForSuggestions, navigateOnEnter);
      }
    });

    document.addEventListener('click', (e) => {
      if (suggestions && !input.contains(e.target) && !suggestions.contains(e.target)) {
        hideSuggestions(suggestions);
      }
    });

    if (clearBtn) {
      clearBtn.addEventListener('click', () => {
        input.value = '';
        clearBtn.classList.remove('visible');
        if (onSearch) onSearch('');
        if (suggestions) hideSuggestions(suggestions);
        input.focus();
      });
    }
  }

  function showSuggestions(input, suggestionsEl, query, getSchemesForSuggestions, navigate) {
    if (!query || query.trim().length < 1) {
      showRecentSearches(input, suggestionsEl, getSchemesForSuggestions, navigate);
      return;
    }

    const allSchemes = getSchemesForSuggestions();
    const results = searchSchemes(allSchemes, query).slice(0, 5);

    if (!results.length) {
      hideSuggestions(suggestionsEl);
      return;
    }

    suggestionsEl.innerHTML = `
      <div class="suggestion-group-label">Scheme suggestions</div>
      ${results.map(s => `
        <div class="suggestion-item" data-id="${s.id}" data-name="${s.name}" tabindex="-1" role="option">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <rect width="14" height="20" x="5" y="2" rx="2" ry="2"/>
            <path d="M9 7h6M9 11h6M9 15h4"/>
          </svg>
          <div>
            <div class="suggestion-text">${highlight(s.name, query)}</div>
            <div class="suggestion-meta">${s.ministry || ''}</div>
          </div>
        </div>
      `).join('')}
    `;

    bindSuggestionClicks(suggestionsEl, input, navigate);
    openSuggestions(suggestionsEl);
  }

  function showRecentSearches(input, suggestionsEl, getSchemesForSuggestions, navigate) {
    const recents = storage.getRecentSearches();
    if (!recents.length) { hideSuggestions(suggestionsEl); return; }

    suggestionsEl.innerHTML = `
      <div class="suggestion-group-label">Recent searches</div>
      ${recents.map(q => `
        <div class="suggestion-item" data-query="${q}" tabindex="-1" role="option">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <circle cx="11" cy="11" r="8"/><path d="m21 21-4.35-4.35"/>
          </svg>
          <div class="suggestion-text">${q}</div>
        </div>
      `).join('')}
    `;

    suggestionsEl.querySelectorAll('.suggestion-item[data-query]').forEach(item => {
      item.addEventListener('click', () => {
        const q = item.getAttribute('data-query');
        input.value = q;
        hideSuggestions(suggestionsEl);
        if (navigate) {
          storage.addRecentSearch(q);
          window.location.href = `schemes.html?q=${encodeURIComponent(q)}`;
        }
      });
    });

    openSuggestions(suggestionsEl);
  }

  function bindSuggestionClicks(suggestionsEl, input, navigate) {
    suggestionsEl.querySelectorAll('.suggestion-item[data-id]').forEach(item => {
      item.addEventListener('click', () => {
        const id   = item.getAttribute('data-id');
        const name = item.getAttribute('data-name');
        if (input) input.value = name;
        hideSuggestions(suggestionsEl);
        storage.addRecentSearch(name);
        if (navigate) {
          window.location.href = `scheme.html?id=${id}`;
        }
      });
    });
  }

  function openSuggestions(el)  { el.classList.add('open'); }
  function hideSuggestions(el)  { if (el) el.classList.remove('open'); }

  function highlight(text, query) {
    if (!query) return text;
    const escaped = query.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    return text.replace(new RegExp(`(${escaped})`, 'gi'), '<mark style="background:var(--color-accent-light);color:var(--color-accent-dark)">$1</mark>');
  }

  function getQueryParam(name) {
    const params = new URLSearchParams(window.location.search);
    return params.get(name) || '';
  }

  function setQueryParam(name, value) {
    const params = new URLSearchParams(window.location.search);
    if (value) params.set(name, value);
    else        params.delete(name);
    const newUrl = `${window.location.pathname}?${params.toString()}`;
    window.history.replaceState({}, '', newUrl);
  }

  return { searchSchemes, initSearchUI, getQueryParam, setQueryParam, highlight };
})();

export default search;
