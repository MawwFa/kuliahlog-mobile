(function () {
    const THEME_STORAGE_KEY = 'kuliah_theme';
    const SIDEBAR_STORAGE_KEY = 'kuliah_sidebar';
    const LAST_LIGHT_KEY = 'kuliah_last_light_theme';
    const LAST_DARK_KEY = 'kuliah_last_dark_theme';

    const THEMES = {
        'paper-volt': { name: 'Paper Volt', mode: 'light' },
        'ocean-press': { name: 'Ocean Press', mode: 'light' },
        'matcha-studio': { name: 'Matcha Studio', mode: 'light' },
        'coral-atelier': { name: 'Coral Atelier', mode: 'light' },
        'iris-editorial': { name: 'Iris Editorial', mode: 'light' },
        'obsidian-volt': { name: 'Obsidian Volt', mode: 'dark' },
        'midnight-cyan': { name: 'Midnight Cyan', mode: 'dark' },
        'emerald-night': { name: 'Emerald Night', mode: 'dark' },
        'aurora-violet': { name: 'Aurora Violet', mode: 'dark' },
        'crimson-slate': { name: 'Crimson Slate', mode: 'dark' }
    };

    const LEGACY_MAP = {
        light: 'paper-volt',
        dark: 'obsidian-volt'
    };

    function safeGet(key) {
        try { return localStorage.getItem(key); } catch (e) { return null; }
    }

    function safeSet(key, val) {
        try { localStorage.setItem(key, val); } catch (e) {}
    }

    function normalizeTheme(raw) {
        if (!raw) return null;
        if (LEGACY_MAP[raw]) return LEGACY_MAP[raw];
        return THEMES[raw] ? raw : null;
    }

    function getPreferredTheme() {
        const saved = normalizeTheme(safeGet(THEME_STORAGE_KEY));
        if (saved) return saved;
        return window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches
            ? 'obsidian-volt'
            : 'paper-volt';
    }

    function applyTheme(themeId, persist = false) {
        const resolved = normalizeTheme(themeId) || 'paper-volt';
        const meta = THEMES[resolved];

        document.documentElement.setAttribute('data-theme', resolved);
        document.documentElement.setAttribute('data-mode', meta.mode);
        document.documentElement.style.colorScheme = meta.mode;

        if (persist) {
            safeSet(THEME_STORAGE_KEY, resolved);
            if (meta.mode === 'light') safeSet(LAST_LIGHT_KEY, resolved);
            if (meta.mode === 'dark') safeSet(LAST_DARK_KEY, resolved);
        }

        const currentLabel = document.getElementById('themeCurrentLabel');
        if (currentLabel) currentLabel.textContent = meta.name;

        const footerLabel = document.getElementById('footerThemeLabel');
        if (footerLabel) footerLabel.textContent = meta.name;

        document.querySelectorAll('[data-theme-option]').forEach((btn) => {
            const active = btn.getAttribute('data-theme-option') === resolved;
            btn.classList.toggle('is-active', active);
            btn.setAttribute('aria-checked', String(active));
        });
    }

    function setTheme(themeId) {
        applyTheme(themeId, true);
    }

    function toggleTheme() {
        const current = normalizeTheme(document.documentElement.getAttribute('data-theme')) || getPreferredTheme();
        const currentMode = THEMES[current].mode;
        if (currentMode === 'dark') {
            const nextLight = normalizeTheme(safeGet(LAST_LIGHT_KEY)) || 'paper-volt';
            applyTheme(THEMES[nextLight].mode === 'light' ? nextLight : 'paper-volt', true);
        } else {
            const nextDark = normalizeTheme(safeGet(LAST_DARK_KEY)) || 'obsidian-volt';
            applyTheme(THEMES[nextDark].mode === 'dark' ? nextDark : 'obsidian-volt', true);
        }
    }

    function toggleSidebarCollapse() {
        if (window.innerWidth <= 1024) return;
        const collapsed = document.documentElement.classList.toggle('nb-sidebar-collapsed');
        safeSet(SIDEBAR_STORAGE_KEY, collapsed ? 'collapsed' : 'expanded');
    }

    function closeMobileSidebar(sidebar, overlay, navToggle) {
        if (!sidebar) return;
        sidebar.classList.remove('open');
        if (overlay) overlay.classList.remove('open');
        if (navToggle) navToggle.setAttribute('aria-expanded', 'false');
    }

    function initDashboardShell() {
        applyTheme(getPreferredTheme(), false);

        const sidebar = document.getElementById('appSidebar');
        const overlay = document.getElementById('sidebarOverlay');
        const navToggle = document.getElementById('navToggleBtn');
        const sidebarClose = document.getElementById('sidebarCloseBtn');
        const sidebarCollapse = document.getElementById('sidebarCollapseBtn');

        const notifBtn = document.getElementById('notifToggleBtn');
        const notifDropdown = document.getElementById('notifDropdown');

        const themeBtn = document.getElementById('themePickerBtn');
        const themeDropdown = document.getElementById('themePickerDropdown');

        function closeAllPopovers() {
            if (notifDropdown) notifDropdown.classList.remove('open');
            if (notifBtn) notifBtn.setAttribute('aria-expanded', 'false');
            if (themeDropdown) themeDropdown.classList.remove('open');
            if (themeBtn) themeBtn.setAttribute('aria-expanded', 'false');
        }

        if (navToggle && sidebar) {
            navToggle.addEventListener('click', (e) => {
                e.stopPropagation();
                closeAllPopovers();
                const isOpen = sidebar.classList.toggle('open');
                if (overlay) overlay.classList.toggle('open', isOpen);
                navToggle.setAttribute('aria-expanded', String(isOpen));
            });
        }

        if (sidebarClose) {
            sidebarClose.addEventListener('click', () => closeMobileSidebar(sidebar, overlay, navToggle));
        }

        if (overlay) {
            overlay.addEventListener('click', () => closeMobileSidebar(sidebar, overlay, navToggle));
        }

        if (sidebarCollapse) {
            sidebarCollapse.addEventListener('click', toggleSidebarCollapse);
        }

        if (notifBtn && notifDropdown) {
            notifBtn.addEventListener('click', (e) => {
                e.stopPropagation();
                const wasOpen = notifDropdown.classList.contains('open');
                closeAllPopovers();
                if (!wasOpen) {
                    notifDropdown.classList.add('open');
                    notifBtn.setAttribute('aria-expanded', 'true');
                }
            });
        }

        if (themeBtn && themeDropdown) {
            themeBtn.addEventListener('click', (e) => {
                e.stopPropagation();
                const wasOpen = themeDropdown.classList.contains('open');
                closeAllPopovers();
                if (!wasOpen) {
                    themeDropdown.classList.add('open');
                    themeBtn.setAttribute('aria-expanded', 'true');
                }
            });
        }

        document.querySelectorAll('[data-theme-option]').forEach((btn) => {
            btn.addEventListener('click', (e) => {
                e.stopPropagation();
                const chosen = btn.getAttribute('data-theme-option');
                if (chosen) setTheme(chosen);
            });
        });

        document.querySelectorAll('[data-open-theme-picker]').forEach((btn) => {
            btn.addEventListener('click', (e) => {
                e.stopPropagation();
                if (!themeBtn || !themeDropdown) return;
                window.scrollTo({ top: 0, behavior: 'smooth' });
                closeAllPopovers();
                themeDropdown.classList.add('open');
                themeBtn.setAttribute('aria-expanded', 'true');
            });
        });

        document.querySelectorAll('[data-toggle-sidebar]').forEach((btn) => {
            btn.addEventListener('click', () => {
                if (window.innerWidth <= 1024 && sidebar) {
                    const isOpen = sidebar.classList.toggle('open');
                    if (overlay) overlay.classList.toggle('open', isOpen);
                    if (navToggle) navToggle.setAttribute('aria-expanded', String(isOpen));
                } else {
                    toggleSidebarCollapse();
                }
            });
        });

        document.querySelectorAll('[data-scroll-top]').forEach((btn) => {
            btn.addEventListener('click', () => {
                window.scrollTo({ top: 0, behavior: 'smooth' });
            });
        });

        document.addEventListener('click', (e) => {
            const inNotif = notifDropdown && (notifDropdown.contains(e.target) || e.target === notifBtn || (notifBtn && notifBtn.contains(e.target)));
            const inTheme = themeDropdown && (themeDropdown.contains(e.target) || e.target === themeBtn || (themeBtn && themeBtn.contains(e.target)));
            if (!inNotif && !inTheme) {
                closeAllPopovers();
            }
        });

        document.addEventListener('keydown', (e) => {
            if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'b') {
                const tag = (document.activeElement && document.activeElement.tagName) || '';
                if (!['INPUT', 'TEXTAREA', 'SELECT'].includes(tag) && sidebar) {
                    e.preventDefault();
                    toggleSidebarCollapse();
                }
                return;
            }
            if (e.altKey && e.key.toLowerCase() === 't') {
                e.preventDefault();
                toggleTheme();
                return;
            }
            if (e.key === 'Escape') {
                closeAllPopovers();
                closeMobileSidebar(sidebar, overlay, navToggle);
            }
        });

        if (window.matchMedia) {
            window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', (e) => {
                if (!normalizeTheme(safeGet(THEME_STORAGE_KEY))) {
                    applyTheme(e.matches ? 'obsidian-volt' : 'paper-volt', false);
                }
            });
        }
    }

    window.NBThemes = THEMES;
    window.setTheme = setTheme;
    window.toggleTheme = toggleTheme;
    window.toggleSidebarCollapse = toggleSidebarCollapse;

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', initDashboardShell);
    } else {
        initDashboardShell();
    }
})();
