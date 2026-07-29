/**
 * ADHIKAR — Storage Module
 * localStorage facade for saved schemes, preferences, recent searches.
 */

const KEYS = {
  SAVED:    'adhikar_saved',
  SEARCHES: 'adhikar_searches',
  COMPARE:  'adhikar_compare',
  LANG:     'adhikar_lang',
  TEXT_SIZE:'adhikar_textsize',
  PROFILE:  'adhikar_profile',
};

const storage = (() => {

  // ─── Saved Schemes ──────────────────────────────────────────
  function getSaved() {
    try { return JSON.parse(localStorage.getItem(KEYS.SAVED)) || []; }
    catch { return []; }
  }

  function saveScheme(id) {
    const saved = getSaved();
    if (!saved.includes(id)) {
      saved.push(id);
      localStorage.setItem(KEYS.SAVED, JSON.stringify(saved));
      _broadcastSavedChange();
    }
  }

  function removeScheme(id) {
    const saved = getSaved().filter(s => s !== id);
    localStorage.setItem(KEYS.SAVED, JSON.stringify(saved));
    _broadcastSavedChange();
  }

  function isSaved(id) { return getSaved().includes(id); }

  function clearSaved() {
    localStorage.removeItem(KEYS.SAVED);
    _broadcastSavedChange();
  }

  function _broadcastSavedChange() {
    document.dispatchEvent(new CustomEvent('savedchange'));
  }

  // ─── Compare List ────────────────────────────────────────────
  function getCompare() {
    try { return JSON.parse(localStorage.getItem(KEYS.COMPARE)) || []; }
    catch { return []; }
  }

  function addToCompare(id) {
    const list = getCompare();
    if (list.includes(id)) return false;
    if (list.length >= 3) return false;
    list.push(id);
    localStorage.setItem(KEYS.COMPARE, JSON.stringify(list));
    _broadcastCompareChange();
    return true;
  }

  function removeFromCompare(id) {
    const list = getCompare().filter(s => s !== id);
    localStorage.setItem(KEYS.COMPARE, JSON.stringify(list));
    _broadcastCompareChange();
  }

  function clearCompare() {
    localStorage.removeItem(KEYS.COMPARE);
    _broadcastCompareChange();
  }

  function isInCompare(id) { return getCompare().includes(id); }

  function _broadcastCompareChange() {
    document.dispatchEvent(new CustomEvent('comparechange'));
  }

  // ─── Recent Searches ─────────────────────────────────────────
  function getRecentSearches() {
    try { return JSON.parse(localStorage.getItem(KEYS.SEARCHES)) || []; }
    catch { return []; }
  }

  function addRecentSearch(query) {
    if (!query || query.trim().length < 2) return;
    const searches = getRecentSearches().filter(s => s !== query.trim());
    searches.unshift(query.trim());
    const trimmed = searches.slice(0, 8); // keep last 8
    localStorage.setItem(KEYS.SEARCHES, JSON.stringify(trimmed));
  }

  function clearRecentSearches() {
    localStorage.removeItem(KEYS.SEARCHES);
  }

  // ─── Text Size ───────────────────────────────────────────────
  function getTextSize() {
    return localStorage.getItem(KEYS.TEXT_SIZE) || 'base';
  }

  function setTextSize(size) {
    localStorage.setItem(KEYS.TEXT_SIZE, size);
    _applyTextSize(size);
  }

  function _applyTextSize(size) {
    const html = document.documentElement;
    html.classList.remove('text-size-sm', 'text-size-base', 'text-size-lg', 'text-size-xl');
    if (size !== 'base') html.classList.add(`text-size-${size}`);
  }

  function initTextSize() {
    _applyTextSize(getTextSize());
  }

  // ─── User Profile (eligibility answers) ──────────────────────
  function getProfile() {
    try { return JSON.parse(sessionStorage.getItem(KEYS.PROFILE)) || {}; }
    catch { return {}; }
  }

  function saveProfile(profile) {
    // Use sessionStorage so profile is not persisted across sessions
    sessionStorage.setItem(KEYS.PROFILE, JSON.stringify(profile));
  }

  function clearProfile() {
    sessionStorage.removeItem(KEYS.PROFILE);
  }

  return {
    getSaved, saveScheme, removeScheme, isSaved, clearSaved,
    getCompare, addToCompare, removeFromCompare, clearCompare, isInCompare,
    getRecentSearches, addRecentSearch, clearRecentSearches,
    getTextSize, setTextSize, initTextSize,
    getProfile, saveProfile, clearProfile,
    KEYS,
  };
})();

export default storage;
