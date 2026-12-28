(function () {
    const hasCoreUI = !!window.NBModal;

    // Fallback modal manager jika ui.js belum terload
    if (!window.NBModal) {
        window.NBModal = {
            open(id) {
                const el = document.getElementById(id);
                if (!el) return;
                el.classList.add('open');
                el.setAttribute('aria-hidden', 'false');
                document.body.style.overflow = 'hidden';
            },
            close(idOrEl) {
                const el = typeof idOrEl === 'string' ? document.getElementById(idOrEl) : idOrEl;
                if (!el) return;
                el.classList.remove('open');
                el.setAttribute('aria-hidden', 'true');
                if (!document.querySelector('.nb-modal-backdrop.open')) {
                    document.body.style.overflow = '';
                }
            },
            forceClose(id) {
                this.close(id);
            },
            requestCloseTop() {
                const openModals = document.querySelectorAll('.nb-modal-backdrop.open');
                if (openModals.length > 0) this.close(openModals[openModals.length - 1]);
            }
        };
    }
    if (!window.NBToast) {
        window.NBToast = {
            show(message, type = 'info', duration = 3200) {
                let c = document.getElementById('nbToastContainer');
                if (!c) {
                    c = document.createElement('div');
                    c.id = 'nbToastContainer';
                    c.className = 'nb-toast-container';
                    document.body.appendChild(c);
                }
                const el = document.createElement('div');
                el.className = 'nb-toast toast-' + type;
                el.innerHTML = '<span></span>';
                el.firstChild.textContent = message;
                c.appendChild(el);
                setTimeout(() => { el.remove(); }, duration);
            }
        };
    }

    function resetSubmittingState() {
        document.querySelectorAll('form[data-submitting="1"]').forEach((form) => {
            delete form.dataset.submitting;
        });
        document.querySelectorAll('button[data-orig-html]').forEach((btn) => {
            btn.disabled = false;
            btn.innerHTML = btn.dataset.origHtml;
            delete btn.dataset.origHtml;
        });
    }

    window.addEventListener('pageshow', (e) => {
        if (e.persisted) {
            resetSubmittingState();
            const lb = document.getElementById('logoutConfirmAccept');
            if (lb) lb.disabled = false;
        }
    });

    document.addEventListener('DOMContentLoaded', () => {
        // Hanya pasang fallback klik modal jika ui.js tidak aktif
        if (!hasCoreUI) {
            document.addEventListener('click', (e) => {
                const opener = e.target.closest('[data-open-modal]');
                if (opener) {
                    e.preventDefault();
                    window.NBModal.open(opener.getAttribute('data-open-modal'), opener);
                    return;
                }
                const closer = e.target.closest('[data-close-modal]');
                if (closer) {
                    const backdrop = closer.closest('.nb-modal-backdrop');
                    if (backdrop) window.NBModal.close(backdrop);
                    return;
                }
                if (e.target.classList && e.target.classList.contains('nb-modal-backdrop')) {
                    window.NBModal.close(e.target);
                }
            });

            document.addEventListener('keydown', (e) => {
                if (e.key === 'Escape') {
                    document.querySelectorAll('.nb-modal-backdrop.open').forEach((m) => window.NBModal.close(m));
                }
            });
        }

        // Cegah double-submit pada form POST biasa (hormati validasi gagal)
        document.addEventListener('submit', (e) => {
            const form = e.target;
            if (!form || (form.getAttribute('method') || '').toLowerCase() !== 'post') return;
            if (form.dataset.noGuard === 'true' || form.hasAttribute('data-ajax')) return;
            if (e.defaultPrevented) return;
            if (form.dataset.submitting === '1') {
                e.preventDefault();
                return;
            }
            form.dataset.submitting = '1';
            const btn = e.submitter || form.querySelector('button[type="submit"]:not([disabled])');
            if (btn) {
                btn.dataset.origHtml = btn.innerHTML;
                setTimeout(() => {
                    if (form.dataset.submitting === '1') btn.disabled = true;
                }, 20);
            }
        });

        // Global confirm handler untuk tombol [data-confirm-text] (pakai NBConfirm agar tidak merusak listener ui.js)
        document.addEventListener('click', (e) => {
            const btn = e.target.closest('[data-confirm-text]');
            if (!btn) return;
            if (btn.dataset.confirmed === '1') {
                btn.dataset.confirmed = '';
                return;
            }
            const msg = btn.getAttribute('data-confirm-text') || 'Yakin melanjutkan aksi ini?';
            e.preventDefault();

            const executeConfirm = () => {
                if (btn.form) {
                    if (btn.form.dataset.submitting === '1') return;
                    btn.form.dataset.submitting = '1';
                    if (btn.name) {
                        const tmp = document.createElement('input');
                        tmp.type = 'hidden';
                        tmp.name = btn.name;
                        tmp.value = btn.value || '1';
                        btn.form.appendChild(tmp);
                    }
                    btn.form.submit();
                } else {
                    btn.dataset.confirmed = '1';
                    btn.click();
                }
            };

            if (window.NBConfirm && typeof window.NBConfirm.ask === 'function') {
                window.NBConfirm.ask(msg, executeConfirm);
            } else if (confirm(msg)) {
                executeConfirm();
            }
        });

        // Dismiss flash banner
        document.querySelectorAll('[data-dismiss-flash]').forEach((b) => {
            b.addEventListener('click', () => {
                const wrap = b.closest('.nb-flash-banner');
                if (wrap) wrap.remove();
            });
        });

        // Scroll-to-top FAB visibility toggle
        const scrollTopBtn = document.getElementById('scrollTopFabBtn');
        if (scrollTopBtn) {
            const syncScrollTop = () => {
                scrollTopBtn.classList.toggle('is-visible', window.scrollY > 220);
            };
            window.addEventListener('scroll', syncScrollTop, { passive: true });
            syncScrollTop();
        }

        // Global Logout Confirmation Modal + Push Cleanup + Exit Loading Intro
        let pendingLogoutUrl = 'logout.php';
        let logoutInProgress = false;

        document.addEventListener('click', (e) => {
            const link = e.target.closest('a[href="logout.php"], a[href="/logout.php"]');
            if (!link) return;
            e.preventDefault();
            pendingLogoutUrl = link.getAttribute('href') || 'logout.php';

            const modal = document.getElementById('logoutConfirmModal');
            if (modal && window.NBModal && typeof window.NBModal.open === 'function') {
                window.NBModal.open('logoutConfirmModal', link);
            } else if (window.NBConfirm && typeof window.NBConfirm.ask === 'function') {
                window.NBConfirm.ask('Apakah Anda yakin ingin keluar?', runLogoutSequence);
            } else if (confirm('Apakah Anda yakin ingin keluar?')) {
                runLogoutSequence();
            }
        });

        function runLogoutSequence() {
            if (logoutInProgress) return;
            logoutInProgress = true;

            if (window.NBModal && typeof window.NBModal.forceClose === 'function') {
                window.NBModal.forceClose('logoutConfirmModal');
            }

            let redirected = false;
            const doRedirect = () => {
                if (redirected) return;
                redirected = true;
                try { sessionStorage.removeItem('kuliah_intro_seen'); } catch (err) {}
                window.location.href = pendingLogoutUrl;
            };

            // Pengaman keras agar logout tidak pernah macet
            setTimeout(doRedirect, 1800);

            const pushPromise = (window.NBPush && typeof window.NBPush.unsubscribeSilent === 'function')
                ? Promise.race([
                    window.NBPush.unsubscribeSilent().catch(() => {}),
                    new Promise((resolve) => setTimeout(resolve, 650))
                ])
                : Promise.resolve();

            const fcmPromise = (window.NBNative && typeof window.NBNative.cleanupOnLogout === 'function')
                ? Promise.race([
                    window.NBNative.cleanupOnLogout().catch(() => {}),
                    new Promise((resolve) => setTimeout(resolve, 650))
                ])
                : Promise.resolve();

            const outroPromise = (window.NBIntro && typeof window.NBIntro.playOutro === 'function')
                ? new Promise((resolve) => window.NBIntro.playOutro(resolve, 'Keluar dari KULIAH.LOG...'))
                : Promise.resolve();

            Promise.all([pushPromise, fcmPromise, outroPromise]).finally(doRedirect);
        }

        const logoutAcceptBtn = document.getElementById('logoutConfirmAccept');
        if (logoutAcceptBtn) {
            logoutAcceptBtn.addEventListener('click', () => {
                logoutAcceptBtn.disabled = true;
                runLogoutSequence();
            });
        }

        // Copy helper [data-copy-target] atau [data-copy-text]
        document.addEventListener('click', async (e) => {
            const btn = e.target.closest('[data-copy-text], [data-copy-target]');
            if (!btn) return;
            let text = btn.getAttribute('data-copy-text') || '';
            const targetId = btn.getAttribute('data-copy-target');
            if (targetId) {
                const el = document.getElementById(targetId);
                if (el) text = el.value !== undefined ? el.value : el.textContent;
            }
            try {
                await navigator.clipboard.writeText(text);
                window.NBToast.show('Disalin ke clipboard!', 'success', 2000);
            } catch (err) {
                const ta = document.createElement('textarea');
                ta.value = text;
                document.body.appendChild(ta);
                ta.select();
                document.execCommand('copy');
                ta.remove();
                window.NBToast.show('Disalin ke clipboard!', 'success', 2000);
            }
        });
    });
})();
