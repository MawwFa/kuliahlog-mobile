(function () {
    const STORAGE_KEY = 'kuliah_intro_seen';
    const mode = window.NB_INTRO_MODE || 'always';
    const forceIntro = !!window.NB_FORCE_INTRO;
    const prefersReduced =
        window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const MIN_DURATION = 1600;
    const MAX_WAIT = 4200;

    function getSeen() {
        try {
            return sessionStorage.getItem(STORAGE_KEY) === '1';
        } catch (err) {
            return false;
        }
    }

    function setSeen() {
        try {
            sessionStorage.setItem(STORAGE_KEY, '1');
        } catch (err) {
            // abaikan jika sessionStorage dibatasi
        }
    }

    function clearSeen() {
        try {
            sessionStorage.removeItem(STORAGE_KEY);
        } catch (err) {
            // abaikan
        }
    }

    function createOverlayElement(labelText) {
        const existing = document.getElementById('nbIntroOverlay');
        if (existing) return existing;

        const el = document.createElement('div');
        el.className = 'nb-intro-overlay';
        el.id = 'nbIntroOverlay';
        el.setAttribute('role', 'status');
        el.setAttribute('aria-live', 'polite');
        el.setAttribute('aria-label', labelText || 'Memuat KULIAH.LOG');
        el.innerHTML =
            '<div class="nb-intro-content">' +
                '<div class="nb-intro-logo-box">' +
                    '<img src="assets/img/logo.png" alt="Logo KULIAH.LOG" class="nb-intro-logo" width="96" height="96">' +
                '</div>' +
                '<div class="nb-intro-title mono">KULIAH.LOG</div>' +
                '<div class="nb-intro-bar" aria-hidden="true">' +
                    '<span class="nb-intro-bar-fill"></span>' +
                '</div>' +
                '<div class="nb-intro-meta mono" aria-hidden="true">' +
                    '<span id="nbIntroLabel"></span>' +
                    '<span id="nbIntroPercent">0%</span>' +
                '</div>' +
            '</div>';
        const lbl = el.querySelector('#nbIntroLabel');
        if (lbl) lbl.textContent = labelText || 'Menyiapkan workspace...';
        document.body.appendChild(el);
        return el;
    }

    function playOutro(onDone, labelText) {
        let done = false;
        const finish = () => {
            if (done) return;
            done = true;
            clearSeen();
            if (typeof onDone === 'function') onDone();
        };

        // Pengaman keras agar redirect logout tidak pernah macet
        const hardTimer = setTimeout(finish, 1450);

        try {
            document.documentElement.classList.remove('nb-intro-skip');
            document.documentElement.classList.add('nb-intro-lock');

            const old = document.getElementById('nbIntroOverlay');
            if (old) old.remove();

            const overlay = createOverlayElement(labelText || 'Keluar dari workspace...');
            const bar = overlay.querySelector('.nb-intro-bar-fill');
            const percentEl = overlay.querySelector('#nbIntroPercent');
            const DURATION = prefersReduced ? 350 : 900;

            if (bar) {
                bar.style.animation = `nbIntroLoad ${DURATION}ms cubic-bezier(0.35, 0, 0.25, 1) forwards, nbIntroStripes 0.65s linear infinite`;
            }

            const startTime = Date.now();
            const tick = () => {
                if (done) return;
                const ratio = Math.min(1, (Date.now() - startTime) / DURATION);
                if (percentEl) percentEl.textContent = `${Math.round(ratio * 100)}%`;
                if (ratio < 1) {
                    requestAnimationFrame(tick);
                }
            };
            requestAnimationFrame(tick);

            setTimeout(() => {
                clearTimeout(hardTimer);
                finish();
            }, DURATION + 80);
        } catch (err) {
            clearTimeout(hardTimer);
            finish();
        }
    }

    function initIntro() {
        const overlay = document.getElementById('nbIntroOverlay');
        if (!overlay) {
            document.documentElement.classList.remove('nb-intro-lock');
            return;
        }

        if (!forceIntro && mode === 'session' && getSeen()) {
            document.documentElement.classList.add('nb-intro-skip');
            document.documentElement.classList.remove('nb-intro-lock');
            overlay.remove();
            return;
        }

        const percentEl = document.getElementById('nbIntroPercent');
        const startTime = Date.now();
        let finished = false;
        let hideTimer = null;
        let maxTimer = null;
        let rafId = null;

        function tickPercent() {
            if (finished || !percentEl) return;
            const elapsed = Date.now() - startTime;
            const ratio = Math.min(1, elapsed / MIN_DURATION);
            const eased = 1 - Math.pow(1 - ratio, 2.2);
            percentEl.textContent = `${Math.round(eased * 100)}%`;
            if (ratio < 1) {
                rafId = requestAnimationFrame(tickPercent);
            }
        }
        if (percentEl) {
            rafId = requestAnimationFrame(tickPercent);
        }

        function cleanupListeners() {
            window.removeEventListener('load', scheduleClose);
            document.removeEventListener('keydown', onKeyDown);
            overlay.removeEventListener('click', closeIntro);
        }

        function closeIntro() {
            if (finished) return;
            finished = true;

            if (rafId) cancelAnimationFrame(rafId);
            if (percentEl) percentEl.textContent = '100%';
            if (hideTimer) clearTimeout(hideTimer);
            if (maxTimer) clearTimeout(maxTimer);
            cleanupListeners();

            if (mode === 'session') {
                setSeen();
            }

            overlay.classList.add('is-leaving');
            document.documentElement.classList.remove('nb-intro-lock');

            setTimeout(() => {
                overlay.remove();
            }, prefersReduced ? 160 : 380);
        }

        function scheduleClose() {
            const elapsed = Date.now() - startTime;
            const remaining = Math.max(0, MIN_DURATION - elapsed);
            hideTimer = setTimeout(closeIntro, remaining);
        }

        function onKeyDown(e) {
            if (e.key === 'Escape') {
                closeIntro();
            }
        }

        document.addEventListener('keydown', onKeyDown);
        overlay.addEventListener('click', closeIntro);

        // Hard safety timeout agar intro tidak pernah macet
        maxTimer = setTimeout(closeIntro, MAX_WAIT);
        if (document.readyState === 'complete') {
            scheduleClose();
        } else {
            window.addEventListener('load', scheduleClose);
        }
    }

    window.NBIntro = { playOutro, clearSeen };

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', initIntro);
    } else {
        initIntro();
    }
})();
