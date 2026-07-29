/**
 * ADHIKAR — Eligibility Engine
 * Multi-step questionnaire and rule-based matching engine.
 */

import ui from './ui.js';
import i18n from './i18n.js';
import storage from './storage.js';

const eligibility = (() => {

  // ─── Profile State ────────────────────────────────────────────
  let _profile = {
    age:        null,
    gender:     null,   // 'male' | 'female' | 'other'
    state:      null,
    area:       null,   // 'rural' | 'urban'
    situations: [],     // ['student','farmer','unemployed', ...]
    education:  null,   // 'class5' | 'class8' | 'class10' | 'class12' | 'graduate' | 'postgraduate'
    studentStatus: null,// 'full-time' | 'part-time' | 'dropout'
    income:     null,   // annual family income in INR
    hasDisability: false,
    isFarmer:   false,
    hasBusiness: false,
    caste:      null,   // 'general' | 'obc' | 'sc' | 'st' | 'minority'
  };

  function getProfile() { return { ..._profile }; }
  function updateProfile(data) { Object.assign(_profile, data); }
  function resetProfile() {
    Object.keys(_profile).forEach(k => {
      if (Array.isArray(_profile[k])) _profile[k] = [];
      else if (typeof _profile[k] === 'boolean') _profile[k] = false;
      else _profile[k] = null;
    });
  }

  // ─── Match Engine ─────────────────────────────────────────────
  const MATCH_STRONG   = 'strong';
  const MATCH_POSSIBLE = 'possible';
  const MATCH_NO       = 'no';

  function matchScheme(scheme, profile) {
    const rules = scheme.eligibilityRules;
    if (!rules) return { level: MATCH_POSSIBLE, criteria: [] };

    const criteria = [];
    let hardFail = false;
    let possibleIssues = 0;

    // Age check
    if (profile.age !== null) {
      if (rules.minAge !== null && rules.minAge !== undefined && profile.age < rules.minAge) {
        criteria.push({ label: `Minimum age: ${rules.minAge} years`, status: 'failed' });
        hardFail = true;
      } else if (rules.maxAge !== null && rules.maxAge !== undefined && profile.age > rules.maxAge) {
        criteria.push({ label: `Maximum age: ${rules.maxAge} years`, status: 'failed' });
        hardFail = true;
      } else if (rules.minAge !== null || rules.maxAge !== null) {
        const ageLabel = rules.minAge && rules.maxAge
          ? `Age ${rules.minAge}–${rules.maxAge} years`
          : rules.minAge ? `Age ${rules.minAge}+` : `Age up to ${rules.maxAge}`;
        criteria.push({ label: ageLabel, status: 'matched' });
      }
    } else if (rules.minAge || rules.maxAge) {
      criteria.push({ label: 'Age criteria', status: 'unknown' });
      possibleIssues++;
    }

    // Gender
    if (rules.gender && rules.gender !== 'all') {
      if (profile.gender && profile.gender !== rules.gender) {
        criteria.push({ label: `Gender: ${rules.gender}`, status: 'failed' });
        hardFail = true;
      } else if (profile.gender === rules.gender) {
        criteria.push({ label: `${_capitalize(rules.gender)} applicant`, status: 'matched' });
      } else {
        criteria.push({ label: `Gender: ${rules.gender} only`, status: 'unknown' });
        possibleIssues++;
      }
    }

    // State
    if (rules.states && rules.states.length > 0) {
      if (profile.state && !rules.states.includes(profile.state)) {
        criteria.push({ label: `Only for: ${rules.states.join(', ').toUpperCase()}`, status: 'failed' });
        hardFail = true;
      } else if (profile.state && rules.states.includes(profile.state)) {
        criteria.push({ label: `Available in your state`, status: 'matched' });
      } else {
        criteria.push({ label: `State-specific scheme`, status: 'unknown' });
        possibleIssues++;
      }
    } else {
      criteria.push({ label: 'All India scheme', status: 'matched' });
    }

    // Rural/Urban
    if (rules.rural !== null && rules.rural !== undefined) {
      if (profile.area) {
        const profileRural = profile.area === 'rural';
        if (profileRural !== rules.rural) {
          criteria.push({ label: `${rules.rural ? 'Rural' : 'Urban'} area only`, status: 'failed' });
          hardFail = true;
        } else {
          criteria.push({ label: `${rules.rural ? 'Rural' : 'Urban'} area`, status: 'matched' });
        }
      } else {
        criteria.push({ label: `${rules.rural ? 'Rural' : 'Urban'} area requirement`, status: 'unknown' });
        possibleIssues++;
      }
    }

    // Occupation
    if (rules.occupations && rules.occupations.length > 0) {
      const profileOccs = profile.situations || [];
      const match = rules.occupations.some(occ =>
        profileOccs.includes(occ) ||
        (occ === 'farmer'       && profile.isFarmer) ||
        (occ === 'entrepreneur' && profile.hasBusiness) ||
        (occ === 'student'      && profileOccs.includes('student')) ||
        (occ === 'unemployed'   && profileOccs.includes('unemployed')) ||
        (occ === 'worker'       && profileOccs.includes('worker')) ||
        (occ === 'self-employed'&& profileOccs.includes('self-employed'))
      );
      if (match) {
        criteria.push({ label: `Occupation match`, status: 'matched' });
      } else if (profileOccs.length > 0) {
        criteria.push({ label: `Occupation: ${rules.occupations.join(', ')}`, status: 'failed' });
        hardFail = true;
      } else {
        criteria.push({ label: `Occupation requirements apply`, status: 'unknown' });
        possibleIssues++;
      }
    }

    // Student required
    if (rules.studentRequired) {
      if (profile.situations?.includes('student') || profile.studentStatus) {
        criteria.push({ label: 'Student status', status: 'matched' });
      } else if (profile.situations?.length > 0) {
        criteria.push({ label: 'Must be a student', status: 'failed' });
        hardFail = true;
      } else {
        criteria.push({ label: 'Student status required', status: 'unknown' });
        possibleIssues++;
      }
    }

    // Disability required
    if (rules.disabilityRequired) {
      if (profile.hasDisability) {
        criteria.push({ label: 'Disability status', status: 'matched' });
      } else if (profile.hasDisability === false && profile.situations?.length > 0) {
        criteria.push({ label: 'Must have disability', status: 'failed' });
        hardFail = true;
      } else {
        criteria.push({ label: 'Disability status required', status: 'unknown' });
        possibleIssues++;
      }
    }

    // Income
    if (rules.maxIncome !== null && rules.maxIncome !== undefined) {
      if (profile.income !== null) {
        if (profile.income > rules.maxIncome) {
          criteria.push({ label: `Income limit: ₹${_formatIncome(rules.maxIncome)}/year`, status: 'failed' });
          hardFail = true;
        } else {
          criteria.push({ label: `Income within limit`, status: 'matched' });
        }
      } else {
        criteria.push({ label: `Income verification required (max ₹${_formatIncome(rules.maxIncome)}/year)`, status: 'unknown' });
        possibleIssues++;
      }
    }

    // Category (SC/ST/OBC)
    if (rules.categories && rules.categories.length > 0) {
      const nonGeneralCats = rules.categories.filter(c => c !== 'bpl');
      if (nonGeneralCats.length > 0) {
        if (profile.caste && nonGeneralCats.includes(profile.caste)) {
          criteria.push({ label: `${profile.caste.toUpperCase()} community eligible`, status: 'matched' });
        } else if (profile.caste && !nonGeneralCats.includes(profile.caste) && nonGeneralCats.includes('sc') && !rules.notes?.includes('OR')) {
          // Only fail if it's strictly required and not an alternative
          criteria.push({ label: `Community requirements`, status: 'unknown' });
          possibleIssues++;
        } else {
          criteria.push({ label: `Community requirements`, status: 'unknown' });
          possibleIssues++;
        }
      }
    }

    // Determine overall level
    let level;
    if (hardFail) {
      level = MATCH_NO;
    } else if (possibleIssues > 0) {
      level = MATCH_POSSIBLE;
    } else {
      level = MATCH_STRONG;
    }

    return { level, criteria };
  }

  function matchAll(schemes, profile) {
    return schemes
      .map(scheme => {
        const result = matchScheme(scheme, profile);
        return { scheme, ...result };
      })
      .filter(r => r.level !== MATCH_NO)
      .sort((a, b) => {
        const order = { strong: 0, possible: 1 };
        return (order[a.level] ?? 2) - (order[b.level] ?? 2);
      });
  }

  // ─── Form Multi-Step Controller ────────────────────────────────
  let _currentStep = 1;
  const TOTAL_STEPS = 5;

  function initForm() {
    _currentStep = 1;
    resetProfile();
    _showStep(1);
    _updateProgress();

    // Bind navigation
    document.getElementById('btn-next')?.addEventListener('click', nextStep);
    document.getElementById('btn-prev')?.addEventListener('click', prevStep);
    document.getElementById('btn-skip')?.addEventListener('click', nextStep);

    // Bind persona selectors (multi-select cards)
    document.querySelectorAll('.persona-select-item').forEach(item => {
      item.addEventListener('click', () => {
        item.classList.toggle('selected');
      });
    });

    // Bind situation checkboxes
    document.querySelectorAll('[name="situation"]').forEach(cb => {
      cb.addEventListener('change', _updateConditionalFields);
    });
  }

  function nextStep() {
    if (!_validateStep(_currentStep)) return;
    _collectStep(_currentStep);
    if (_currentStep < TOTAL_STEPS) {
      _currentStep++;
      _showStep(_currentStep);
      _updateProgress();
    } else {
      _showResults();
    }
  }

  function prevStep() {
    if (_currentStep > 1) {
      _currentStep--;
      _showStep(_currentStep);
      _updateProgress();
    }
  }

  function _showStep(step) {
    document.querySelectorAll('.eligibility-form-step').forEach(el => {
      el.classList.remove('active');
    });
    const stepEl = document.getElementById(`step-${step}`);
    if (stepEl) stepEl.classList.add('active');

    // Update prev/next/skip buttons
    const btnPrev = document.getElementById('btn-prev');
    const btnNext = document.getElementById('btn-next');
    const btnSkip = document.getElementById('btn-skip');

    if (btnPrev) btnPrev.style.visibility = step > 1 ? 'visible' : 'hidden';
    if (btnNext) btnNext.textContent = step === TOTAL_STEPS ? 'See Matching Schemes' : 'Continue';
    if (btnSkip) btnSkip.style.display = step >= 3 ? 'inline-flex' : 'none';
  }

  function _updateProgress() {
    const bar = document.getElementById('eligibility-progress-bar');
    if (bar) bar.style.width = `${(_currentStep / TOTAL_STEPS) * 100}%`;

    const steps = document.querySelectorAll('.step-number');
    steps.forEach((el, i) => {
      const stepNum = i + 1;
      el.classList.remove('active', 'complete');
      if (stepNum < _currentStep) el.classList.add('complete');
      else if (stepNum === _currentStep) el.classList.add('active');
    });

    const connectors = document.querySelectorAll('.step-connector');
    connectors.forEach((el, i) => {
      el.classList.toggle('complete', i + 1 < _currentStep);
    });
  }

  function _validateStep(step) {
    // Step 1: age, gender, state required
    if (step === 1) {
      const age = document.getElementById('q-age')?.value;
      const gender = document.querySelector('[name="gender"]:checked')?.value;
      const state = document.getElementById('q-state')?.value;
      if (!age || age < 0 || age > 120) {
        ui.toast('Please enter a valid age', 'error');
        document.getElementById('q-age')?.focus();
        return false;
      }
      return true; // Make gender/state optional for ease of use
    }
    return true; // Other steps are optional
  }

  function _collectStep(step) {
    if (step === 1) {
      const age    = parseInt(document.getElementById('q-age')?.value) || null;
      const gender = document.querySelector('[name="gender"]:checked')?.value || null;
      const state  = document.getElementById('q-state')?.value || null;
      const area   = document.querySelector('[name="area"]:checked')?.value || null;
      updateProfile({ age, gender, state, area });
    }
    if (step === 2) {
      const situations = Array.from(document.querySelectorAll('[name="situation"]:checked')).map(cb => cb.value);
      const isFarmer   = situations.includes('farmer');
      const hasBusiness = situations.includes('entrepreneur') || situations.includes('self-employed');
      updateProfile({ situations, isFarmer, hasBusiness });
    }
    if (step === 3) {
      const education    = document.getElementById('q-education')?.value || null;
      const studentStatus= document.querySelector('[name="student-status"]:checked')?.value || null;
      updateProfile({ education, studentStatus });
    }
    if (step === 4) {
      const incomeRange = document.getElementById('q-income')?.value || null;
      const INCOME_MAP  = {
        'below1': 100000, 'between1_3': 300000, 'between3_6': 600000,
        'between6_8': 800000, 'between8_18': 1800000, 'above18': 2000000,
      };
      updateProfile({ income: incomeRange ? INCOME_MAP[incomeRange] || null : null });
    }
    if (step === 5) {
      const hasDisability = document.getElementById('q-disability')?.checked || false;
      const caste = document.getElementById('q-caste')?.value || null;
      updateProfile({ hasDisability, caste });
    }
  }

  function _updateConditionalFields() {
    const situations = Array.from(document.querySelectorAll('[name="situation"]:checked')).map(cb => cb.value);
    // Show/hide conditional sections based on selections
    const farmerSection = document.getElementById('conditional-farmer');
    const businessSection = document.getElementById('conditional-business');
    if (farmerSection) farmerSection.style.display = situations.includes('farmer') ? '' : 'none';
    if (businessSection) businessSection.style.display = (situations.includes('entrepreneur') || situations.includes('self-employed')) ? '' : 'none';
  }

  async function _showResults() {
    const profile = getProfile();
    storage.saveProfile(profile);

    // Load schemes
    const { default: schemes } = await import('./schemes.js');
    await schemes.loadSchemes();
    const allSchemes = schemes.getAll().filter(s => s.status === 'active');

    const matches = matchAll(allSchemes, profile);
    _renderResults(matches, profile);
  }

  async function _renderResults(matches, profile) {
    const container = document.getElementById('eligibility-results');
    const formContainer = document.getElementById('eligibility-form-container');
    if (!container) return;

    if (formContainer) formContainer.style.display = 'none';
    container.style.display = 'block';

    const strong   = matches.filter(m => m.level === MATCH_STRONG);
    const possible = matches.filter(m => m.level === MATCH_POSSIBLE);

    if (!matches.length) {
      container.innerHTML = `
        <div class="eligibility-card">
          <div class="results-header" style="background: linear-gradient(135deg,var(--color-primary-dark),var(--color-primary))">
            <h2>No Exact Matches Found</h2>
            <p>We couldn't find schemes matching all your criteria. Try adjusting your profile or explore all schemes.</p>
          </div>
          <div class="results-body">
            <div class="empty-state">
              <div class="empty-state-icon">🔍</div>
              <h3>No schemes matched your profile</h3>
              <p>Try browsing all schemes or adjusting your eligibility answers.</p>
              <div style="display:flex;gap:1rem;justify-content:center;flex-wrap:wrap;margin-top:1rem">
                <a href="schemes.html" class="btn btn-primary">Browse All Schemes</a>
                <button class="btn btn-outline" onclick="window.location.reload()">Try Again</button>
              </div>
            </div>
          </div>
        </div>
      `;
      return;
    }

    container.innerHTML = `
      <div class="eligibility-card">
        <div class="results-header">
          <div style="display:flex;align-items:center;gap:0.75rem;margin-bottom:0.5rem">
            <span style="font-size:2rem">✅</span>
            <h2 data-i18n="eligibility.results.heading">Matching Schemes Found</h2>
          </div>
          <p>We found <strong>${matches.length} scheme${matches.length !== 1 ? 's' : ''}</strong> that may match your profile (${strong.length} strong match${strong.length !== 1 ? 'es' : ''}, ${possible.length} possible).</p>
        </div>
        <div class="results-body">
          <div class="alert alert-warning" style="margin-bottom:1.5rem">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3Z"/><path d="M12 9v4M12 17h.01"/></svg>
            <div class="alert-content">
              <p class="alert-text" data-i18n="eligibility.results.disclaimer">These results are indicative only. Verify eligibility from official government sources before applying.</p>
            </div>
          </div>

          ${strong.length ? `
            <p class="results-group-heading">✅ Strong Match (${strong.length})</p>
            ${strong.map(m => _renderMatchCard(m)).join('')}
          ` : ''}

          ${possible.length ? `
            <p class="results-group-heading">🔶 Possible Match (${possible.length})</p>
            ${possible.map(m => _renderMatchCard(m)).join('')}
          ` : ''}

          <div style="display:flex;gap:1rem;justify-content:center;flex-wrap:wrap;margin-top:2rem;padding-top:1.5rem;border-top:1px solid var(--color-border-light)">
            <a href="schemes.html" class="btn btn-outline">Browse All Schemes</a>
            <button class="btn btn-ghost" onclick="window.location.reload()">Start Over</button>
          </div>
        </div>
      </div>
    `;

    // Bind save buttons in results
    const { default: schemesModule } = await import('./schemes.js');
    schemesModule.bindSaveButtons(container);

    // Re-apply translations
    const { default: i18nModule } = await import('./i18n.js');
    i18nModule.apply();
  }

  function _renderMatchCard(match) {
    const { scheme, level, criteria } = match;
    const matchClass = level === MATCH_STRONG ? 'strong' : 'possible';
    const matchLabel = level === MATCH_STRONG ? '✅ Strong Match' : '🔶 Possible Match';

    return `
      <div class="match-result-card" style="margin-bottom:1rem">
        <div class="match-badge ${matchClass}">${matchLabel}</div>
        <h3 style="font-size:var(--text-base);font-weight:var(--weight-bold);margin-bottom:0.25rem">${scheme.name}</h3>
        <p style="font-size:var(--text-xs);color:var(--color-text-muted);margin-bottom:0.5rem">${scheme.ministry}</p>
        <p style="font-size:var(--text-sm);color:var(--color-text-secondary);margin-bottom:1rem">${scheme.shortDescription || ''}</p>
        <div class="match-criteria">
          ${criteria.slice(0, 5).map(c => `
            <div class="match-criterion ${c.status}">
              ${_criterionIcon(c.status)}
              <span>${c.label}</span>
            </div>
          `).join('')}
        </div>
        <div style="display:flex;gap:0.5rem;margin-top:1rem;flex-wrap:wrap">
          <a href="scheme.html?id=${scheme.id}" class="btn btn-primary btn-sm">View Scheme</a>
          <button class="btn btn-ghost btn-sm" data-save-id="${scheme.id}">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="14" height="14"><path d="m19 21-7-4-7 4V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v16z"/></svg>
            Save
          </button>
          ${scheme.officialUrl ? `<a href="${scheme.officialUrl}" target="_blank" rel="noopener noreferrer" class="btn btn-outline-accent btn-sm">Official Site ↗</a>` : ''}
        </div>
      </div>
    `;
  }

  function _criterionIcon(status) {
    const icons = {
      matched: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" width="16" height="16"><path d="M20 6 9 17l-5-5"/></svg>`,
      failed:  `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" width="16" height="16"><path d="M18 6 6 18M6 6l12 12"/></svg>`,
      unknown: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="16" height="16"><circle cx="12" cy="12" r="10"/><path d="M12 16v-4M12 8h.01"/></svg>`,
    };
    return icons[status] || icons.unknown;
  }

  function _capitalize(str) { return str ? str.charAt(0).toUpperCase() + str.slice(1) : ''; }

  function _formatIncome(n) {
    if (n >= 100000) return `${n/100000}L`;
    return n.toLocaleString('en-IN');
  }

  return {
    getProfile, updateProfile, resetProfile,
    matchScheme, matchAll,
    initForm, nextStep, prevStep,
    MATCH_STRONG, MATCH_POSSIBLE, MATCH_NO,
  };
})();

export default eligibility;
