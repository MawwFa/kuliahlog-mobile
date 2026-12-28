(function () {
    // 1. Toast Notification Manager
    const NBToast = {
        show(message, type = 'success', duration = 3500) {
            const container = document.getElementById('nbToastContainer');
            if (!container) return;

            const toast = document.createElement('div');
            toast.className = `nb-toast toast-${type}`;
            toast.setAttribute('role', 'status');
            toast.setAttribute('aria-live', 'polite');

            const text = document.createElement('span');
            text.textContent = message;

            const closeBtn = document.createElement('button');
            closeBtn.type = 'button';
            closeBtn.className = 'nb-icon-btn';
            closeBtn.style.minWidth = '32px';
            closeBtn.style.minHeight = '32px';
            closeBtn.setAttribute('aria-label', 'Tutup notifikasi');
            closeBtn.innerHTML = "<i class='bx bx-x'></i>";

            let timer = null;
            const removeToast = () => {
                if (timer) clearTimeout(timer);
                toast.remove();
            };

            closeBtn.addEventListener('click', removeToast);
            toast.appendChild(text);
            toast.appendChild(closeBtn);
            container.appendChild(toast);

            timer = setTimeout(removeToast, duration);
        }
    };

    // 2. Accessible Modal Manager (Focus Trap, ESC, Overlay, Dirty Warning, Body Scroll Lock)
    const NBModal = {
        stack: [],

        getFocusable(container) {
            return Array.from(
                container.querySelectorAll(
                    'a[href], button:not([disabled]), input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
                )
            );
        },

        clearValidation(container) {
            if (!container) return;
            container.querySelectorAll('.nb-field-error').forEach((el) => el.remove());
            container.querySelectorAll('[aria-invalid="true"]').forEach((el) => el.removeAttribute('aria-invalid'));
        },

        serializeForm(form) {
            if (!form) return '';
            const pairs = [];
            const fd = new FormData(form);
            for (const [k, v] of fd.entries()) {
                if (v instanceof File) {
                    pairs.push(`${k}:${v.name}`);
                } else {
                    pairs.push(`${k}:${v}`);
                }
            }
            return pairs.join('|');
        },

        open(modalId, triggerEl = null) {
            const backdrop = document.getElementById(modalId);
            if (!backdrop) return;

            const form = backdrop.querySelector('form');
            const initialSnapshot = this.serializeForm(form);

            this.stack.push({
                id: modalId,
                backdrop,
                trigger: triggerEl || document.activeElement,
                initialSnapshot
            });

            backdrop.classList.add('open');
            backdrop.setAttribute('aria-hidden', 'false');
            document.body.style.overflow = 'hidden';

            const focusables = this.getFocusable(backdrop);
            if (focusables.length > 0) {
                focusables[0].focus();
            }
        },

        isTopDirty(entry) {
            const form = entry.backdrop.querySelector('form');
            if (!form || entry.backdrop.dataset.skipDirtyCheck === 'true') return false;
            return this.serializeForm(form) !== entry.initialSnapshot;
        },

        requestCloseTop() {
            if (this.stack.length === 0) return;
            const top = this.stack[this.stack.length - 1];

            if (top.id !== 'globalConfirmModal' && this.isTopDirty(top)) {
                NBConfirm.ask('Perubahan belum disimpan. Tutup form ini?', () => {
                    this.forceClose(top.id);
                });
                return;
            }
            this.forceClose(top.id);
        },

        forceClose(modalId) {
            const idx = this.stack.findIndex((item) => item.id === modalId);
            if (idx === -1) {
                const el = typeof modalId === 'string' ? document.getElementById(modalId) : modalId;
                if (el && el.classList) {
                    this.clearValidation(el);
                    el.classList.remove('open');
                    el.setAttribute('aria-hidden', 'true');
                }
                if (this.stack.length === 0) {
                    document.body.style.overflow = '';
                }
                return;
            }

            const [removed] = this.stack.splice(idx, 1);
            this.clearValidation(removed.backdrop);
            removed.backdrop.classList.remove('open');
            removed.backdrop.setAttribute('aria-hidden', 'true');

            if (this.stack.length === 0) {
                document.body.style.overflow = '';
            }

            if (removed.trigger && typeof removed.trigger.focus === 'function') {
                removed.trigger.focus();
            }
        },

        close(modalIdOrEl) {
            if (!modalIdOrEl) {
                this.requestCloseTop();
                return;
            }
            const id = typeof modalIdOrEl === 'string' ? modalIdOrEl : modalIdOrEl.id;
            if (id) this.forceClose(id);
            else if (modalIdOrEl.classList) {
                this.clearValidation(modalIdOrEl);
                modalIdOrEl.classList.remove('open');
                modalIdOrEl.setAttribute('aria-hidden', 'true');
            }
        }
    };

    // 3. Destructive Action Confirm Modal
    const NBConfirm = {
        callback: null,

        ask(message, onConfirm) {
            const msgEl = document.getElementById('globalConfirmMessage');
            if (!msgEl) return;
            msgEl.textContent = message;
            this.callback = onConfirm;
            NBModal.open('globalConfirmModal');
        }
    };

    // 4. Inline Field Validation & Double Submit Protection
    function validateField(field) {
        const wrapper = field.closest('.nb-field') || field.parentElement;
        let errEl = wrapper ? wrapper.querySelector('.nb-field-error') : null;

        let errorMessage = '';
        if (field.hasAttribute('required') && !field.disabled) {
            if (field.type === 'file') {
                if (!field.files || field.files.length === 0) {
                    errorMessage = 'Pilih file terlebih dahulu.';
                }
            } else if (field.value.trim() === '') {
                errorMessage = 'Bagian ini wajib diisi.';
            }
        }

        if (!errorMessage && field.hasAttribute('minlength')) {
            const min = parseInt(field.getAttribute('minlength'), 10);
            if (field.value.trim().length > 0 && field.value.trim().length < min) {
                errorMessage = `Minimal ${min} karakter.`;
            }
        }

        if (errorMessage) {
            field.setAttribute('aria-invalid', 'true');
            if (!errEl && wrapper) {
                errEl = document.createElement('span');
                errEl.className = 'nb-field-error';
                errEl.setAttribute('role', 'alert');
                wrapper.appendChild(errEl);
            }
            if (errEl) errEl.textContent = errorMessage;
            return false;
        }

        field.removeAttribute('aria-invalid');
        if (errEl) errEl.remove();
        return true;
    }

    function initFormsAndModals() {
        document.querySelectorAll('[data-open-modal]').forEach((btn) => {
            btn.addEventListener('click', () => {
                const modalId = btn.getAttribute('data-open-modal');
                const modal = document.getElementById(modalId);
                if (modal && btn.hasAttribute('data-reset-form')) {
                    const form = modal.querySelector('form');
                    if (form) form.reset();
                    NBModal.clearValidation(modal);
                }
                NBModal.open(modalId, btn);
            });
        });

        document.querySelectorAll('[data-close-modal]').forEach((btn) => {
            btn.addEventListener('click', () => NBModal.requestCloseTop());
        });

        document.querySelectorAll('.nb-modal-backdrop').forEach((backdrop) => {
            backdrop.addEventListener('click', (e) => {
                if (e.target === backdrop) {
                    NBModal.requestCloseTop();
                }
            });
        });

        document.addEventListener('keydown', (e) => {
            if (NBModal.stack.length === 0) return;
            const top = NBModal.stack[NBModal.stack.length - 1];

            if (e.key === 'Escape') {
                e.preventDefault();
                NBModal.requestCloseTop();
                return;
            }

            if (e.key === 'Tab') {
                const focusables = NBModal.getFocusable(top.backdrop);
                if (focusables.length === 0) {
                    e.preventDefault();
                    return;
                }
                const first = focusables[0];
                const last = focusables[focusables.length - 1];

                if (e.shiftKey && document.activeElement === first) {
                    e.preventDefault();
                    last.focus();
                } else if (!e.shiftKey && document.activeElement === last) {
                    e.preventDefault();
                    first.focus();
                }
            }
        });

        const confirmYesBtn = document.getElementById('globalConfirmAccept');
        if (confirmYesBtn) {
            confirmYesBtn.addEventListener('click', () => {
                const cb = NBConfirm.callback;
                NBConfirm.callback = null;
                NBModal.forceClose('globalConfirmModal');
                if (typeof cb === 'function') cb();
            });
        }

        document.querySelectorAll('form[data-confirm]').forEach((form) => {
            form.addEventListener('submit', (e) => {
                if (form.dataset.confirmed === 'true') return;
                e.preventDefault();
                const msg = form.getAttribute('data-confirm') || 'Lanjutkan aksi ini?';
                NBConfirm.ask(msg, () => {
                    form.dataset.confirmed = 'true';
                    form.submit();
                });
            });
        });

        document.querySelectorAll('form[data-validate]').forEach((form) => {
            const fields = form.querySelectorAll('input, select, textarea');
            fields.forEach((f) => {
                f.addEventListener('blur', () => validateField(f));
                f.addEventListener('input', () => {
                    if (f.getAttribute('aria-invalid') === 'true') validateField(f);
                });
            });

            form.addEventListener('submit', (e) => {
                let valid = true;
                fields.forEach((f) => {
                    if (!validateField(f)) valid = false;
                });

                if (!valid) {
                    e.preventDefault();
                    const firstInvalid = form.querySelector('[aria-invalid="true"]');
                    if (firstInvalid) firstInvalid.focus();
                    return;
                }

                if (!form.hasAttribute('data-ajax')) {
                    const submitBtn = e.submitter || form.querySelector('button[type="submit"]');
                    if (submitBtn) {
                        submitBtn.dataset.origHtml = submitBtn.innerHTML;
                        setTimeout(() => {
                            submitBtn.disabled = true;
                            submitBtn.textContent = 'Menyimpan...';
                        }, 10);
                    }
                }
            });
        });

        const flashEl = document.getElementById('serverFlashToast');
        if (flashEl) {
            NBToast.show(flashEl.dataset.message, flashEl.dataset.type || 'success');
        }
    }

    // 5. Client-side Data Table Search, Filter, Sort & Pagination
    function initDataTable(config) {
        const table = document.getElementById(config.tableId);
        if (!table) return;

        const tbody = table.querySelector('tbody');
        const allRows = Array.from(tbody.querySelectorAll('tr[data-row]'));
        const searchInput = config.searchId ? document.getElementById(config.searchId) : null;
        const filterSelects = (config.filters || [])
            .map((f) => ({ el: document.getElementById(f.id), attr: f.attr }))
            .filter((f) => f.el);
        const paginationWrap = config.paginationId ? document.getElementById(config.paginationId) : null;
        const pageSize = config.pageSize || 8;

        let currentPage = 1;
        let sortCol = null;
        let sortDir = 'asc';

        function render() {
            const query = searchInput ? searchInput.value.trim().toLowerCase() : '';

            let filtered = allRows.filter((row) => {
                if (query && !(row.dataset.search || '').toLowerCase().includes(query)) {
                    return false;
                }
                for (const f of filterSelects) {
                    const val = f.el.value;
                    if (val && val !== 'all' && val !== '0' && row.dataset[f.attr] !== val) {
                        return false;
                    }
                }
                return true;
            });

            if (sortCol !== null) {
                filtered.sort((a, b) => {
                    const aVal = (a.children[sortCol]?.dataset.sortVal || a.children[sortCol]?.textContent || '').trim().toLowerCase();
                    const bVal = (b.children[sortCol]?.dataset.sortVal || b.children[sortCol]?.textContent || '').trim().toLowerCase();
                    if (aVal < bVal) return sortDir === 'asc' ? -1 : 1;
                    if (aVal > bVal) return sortDir === 'asc' ? 1 : -1;
                    return 0;
                });
            }

            const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
            if (currentPage > totalPages) currentPage = totalPages;

            const start = (currentPage - 1) * pageSize;
            const visible = new Set(filtered.slice(start, start + pageSize));

            allRows.forEach((r) => {
                r.style.display = 'none';
            });
            filtered.slice(start, start + pageSize).forEach((r) => {
                tbody.appendChild(r);
                r.style.display = '';
            });

            const emptyRow = tbody.querySelector('tr[data-empty-row]');
            if (emptyRow) {
                emptyRow.style.display = visible.size === 0 ? '' : 'none';
            }

            if (paginationWrap) {
                paginationWrap.innerHTML = '';
                if (filtered.length > 0) {
                    const info = document.createElement('span');
                    info.className = 'mono';
                    info.style.fontSize = '0.82rem';
                    info.textContent = `${filtered.length} data • Hal ${currentPage}/${totalPages}`;

                    const controls = document.createElement('div');
                    controls.className = 'action-group';

                    const prevBtn = document.createElement('button');
                    prevBtn.type = 'button';
                    prevBtn.className = 'nb-btn nb-btn-sm nb-btn-muted';
                    prevBtn.textContent = 'Prev';
                    prevBtn.disabled = currentPage <= 1;
                    prevBtn.addEventListener('click', () => {
                        currentPage--;
                        render();
                    });

                    const nextBtn = document.createElement('button');
                    nextBtn.type = 'button';
                    nextBtn.className = 'nb-btn nb-btn-sm nb-btn-muted';
                    nextBtn.textContent = 'Next';
                    nextBtn.disabled = currentPage >= totalPages;
                    nextBtn.addEventListener('click', () => {
                        currentPage++;
                        render();
                    });

                    controls.appendChild(prevBtn);
                    controls.appendChild(nextBtn);
                    paginationWrap.appendChild(info);
                    paginationWrap.appendChild(controls);
                }
            }
        }

        if (searchInput) {
            searchInput.addEventListener('input', () => {
                currentPage = 1;
                render();
            });
        }

        filterSelects.forEach((f) => {
            f.el.addEventListener('change', () => {
                currentPage = 1;
                render();
            });
        });

        table.querySelectorAll('th[data-sort]').forEach((th, index) => {
            th.addEventListener('click', () => {
                if (sortCol === index) {
                    sortDir = sortDir === 'asc' ? 'desc' : 'asc';
                } else {
                    sortCol = index;
                    sortDir = 'asc';
                }
                render();
            });
        });

        render();
    }

    window.NBToast = NBToast;
    window.NBModal = NBModal;
    window.NBConfirm = NBConfirm;
    window.NBValidateField = validateField;
    window.NBInitDataTable = initDataTable;

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', initFormsAndModals);
    } else {
        initFormsAndModals();
    }
})();
