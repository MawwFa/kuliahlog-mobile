(function () {
    function esc(s) {
        return String(s || '').replace(/[<>&"']/g, (c) => ({'<':'&lt;','>':'&gt;','&':'&amp;','"':'&quot;',"'":'&#39;'}[c]));
    }

    function update(state) {
        if (!state) return;
        const fab = document.getElementById('streakFabBtn');
        const clipRect = document.getElementById('flameClipRect');
        const stop1 = document.getElementById('flameStop1');
        const stop2 = document.getElementById('flameStop2');
        const stop3 = document.getElementById('flameStop3');
        const corePath = document.getElementById('flameInnerCore');
        const spark1 = document.getElementById('flameSpark1');
        const spark2 = document.getElementById('flameSpark2');
        const lvPill = document.getElementById('streakLevelPill');
        const dayEl = document.getElementById('streakDaysBadge');
        const listEl = document.getElementById('streakMissionList');
        const haloEl = document.getElementById('flameCrownHalo');
        const modeChip = document.getElementById('streakModeChip');

        const tier = state.tier || {};
        const ratio = Math.max(0, Math.min(1, Number(state.fill_ratio || 0)));

        if (fab && tier.glow) {
            fab.style.setProperty('--flame-glow', ratio > 0 ? tier.glow : 'rgba(148,163,184,0.22)');
        }
        if (clipRect) {
            const clipH = ratio <= 0 ? 0 : Math.round((60 * ratio + 4) * 100) / 100;
            const clipY = ratio <= 0 ? 64 : Math.round((64 - clipH) * 100) / 100;
            clipRect.setAttribute('y', String(clipY));
            clipRect.setAttribute('height', String(clipH));
        }
        if (stop1 && tier.c1) stop1.setAttribute('stop-color', tier.c1);
        if (stop2 && tier.c2) stop2.setAttribute('stop-color', tier.c2);
        if (stop3 && tier.c3) stop3.setAttribute('stop-color', tier.c3);
        if (corePath && tier.c3) corePath.setAttribute('fill', tier.c3);
        if (spark1 && tier.c3) spark1.setAttribute('fill', tier.c3);
        if (spark2 && tier.c2) spark2.setAttribute('fill', tier.c2);
        if (haloEl) haloEl.style.opacity = ((tier.lv || 1) >= 8 && ratio > 0) ? '0.95' : '0';

        if (lvPill && tier.lv) {
            lvPill.textContent = `Level ${tier.lv} · ${tier.name}`;
            lvPill.style.setProperty('--lv-c1', tier.c1);
            lvPill.style.setProperty('--lv-c2', tier.c2);
        }
        if (dayEl && typeof state.current_streak === 'number') {
            dayEl.textContent = `${state.current_streak}H`;
        }
        if (modeChip && state.period) {
            const isKuliah = state.period.mode === 'kuliah';
            modeChip.className = `streak-mode-chip ${isKuliah ? 'is-kuliah' : 'is-libur'}`;
            modeChip.innerHTML = `<i class='bx ${isKuliah ? 'bxs-graduation' : 'bxs-sun'}'></i><span>${esc(state.period.label || state.period.short_label)}</span>`;
        }
        if (listEl && Array.isArray(state.missions)) {
            listEl.innerHTML = state.missions.map((m) => `
                <li class="${m.done ? 'is-done' : ''}">
                    <a href="${esc(m.href || 'checklist.php')}" class="streak-mission-link">
                        <span class="mission-check">${m.done ? "<i class='bx bx-check'></i>" : ''}</span>
                        <span>${esc(m.label)}</span>
                    </a>
                </li>
            `).join('');
        }
    }

    function init() {
        if (window.__nbStreakWidgetBound) return;
        const fab = document.getElementById('streakFabBtn');
        const pop = document.getElementById('streakPopover');
        if (!fab || !pop) return;
        window.__nbStreakWidgetBound = true;

        function setOpen(next) {
            pop.classList.toggle('open', next);
            pop.setAttribute('aria-hidden', String(!next));
            fab.setAttribute('aria-expanded', String(next));
        }

        fab.addEventListener('click', (e) => {
            e.preventDefault();
            e.stopPropagation();
            setOpen(!pop.classList.contains('open'));
        });
        document.addEventListener('click', (e) => {
            if (!pop.contains(e.target) && !fab.contains(e.target)) setOpen(false);
        });
        document.addEventListener('keydown', (e) => {
            if (e.key === 'Escape') setOpen(false);
        });
        if (window.NB_STREAK_STATE) update(window.NB_STREAK_STATE);
    }

    window.NBStreakWidget = { update };
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
    else init();
})();
