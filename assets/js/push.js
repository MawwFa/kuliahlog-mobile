/**
 * KULIAH.LOG — Frontend Web Push Subscription Manager (Multi-User)
 * Aman dimuat di halaman sebelum maupun sesudah login.
 */
(function () {
    'use strict';

    const SW_URL = '/sw.js';
    const API_VAPID_KEY = '/api/vapid_key.php';
    const API_SAVE_SUB = '/api/save_subscription.php';
    const API_DELETE_SUB = '/api/delete_subscription.php';

    const cfg = window.NB_PUSH_CONFIG || { loggedIn: false, userId: 0, csrfToken: '' };

    const state = {
        supported: false,
        status: 'inactive', // 'active' | 'inactive' | 'denied' | 'unsupported'
        busy: false,
        registration: null,
        subscription: null,
        csrfToken: cfg.csrfToken || '',
        publicKey: cfg.publicKey || '',
        deviceLabel: detectDeviceLabel()
    };

    function detectDeviceLabel() {
        const ua = navigator.userAgent || '';
        let os = 'Perangkat';
        if (/Android/i.test(ua)) os = 'Android';
        else if (/iPhone/i.test(ua)) os = 'iPhone';
        else if (/iPad/i.test(ua)) os = 'iPad';
        else if (/Windows/i.test(ua)) os = 'Windows';
        else if (/Macintosh|Mac OS X/i.test(ua)) os = 'macOS';
        else if (/CrOS/i.test(ua)) os = 'ChromeOS';
        else if (/Linux/i.test(ua)) os = 'Linux';

        let browser = 'Browser';
        if (/Edg\//i.test(ua)) browser = 'Edge';
        else if (/OPR\/|Opera/i.test(ua)) browser = 'Opera';
        else if (/SamsungBrowser/i.test(ua)) browser = 'Samsung Internet';
        else if (/Firefox\/|FxiOS/i.test(ua)) browser = 'Firefox';
        else if (/Chrome\/|CriOS/i.test(ua)) browser = 'Chrome';
        else if (/Safari\//i.test(ua)) browser = 'Safari';

        return `${os} • ${browser}`;
    }

    function urlBase64ToUint8Array(base64String) {
        const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
        const base64 = (base64String + padding)
            .replace(/-/g, '+')
            .replace(/_/g, '/');
        const rawData = window.atob(base64);
        const outputArray = new Uint8Array(rawData.length);
        for (let i = 0; i < rawData.length; ++i) {
            outputArray[i] = rawData.charCodeAt(i);
        }
        return outputArray;
    }

    function notifyUser(message, type) {
        if (window.NBToast && typeof window.NBToast.show === 'function') {
            window.NBToast.show(message, type || 'info', 4200);
        }
    }

    function isPushSupported() {
        return (
            typeof window !== 'undefined' &&
            'serviceWorker' in navigator &&
            'PushManager' in window &&
            'Notification' in window
        );
    }

    function getStatusMeta(status) {
        switch (status) {
            case 'active':
                return {
                    label: 'Aktif',
                    badgeClass: 'nb-tag tag-ok',
                    toggleHtml: "<i class='bx bx-bell-off' aria-hidden='true'></i> Matikan Notifikasi",
                    hint: 'Perangkat ini akan menerima pengingat deadline & streak meski browser ditutup.'
                };
            case 'denied':
                return {
                    label: 'Ditolak',
                    badgeClass: 'nb-tag tag-danger',
                    toggleHtml: "<i class='bx bx-block' aria-hidden='true'></i> Izin Ditolak",
                    hint: 'Izin notifikasi diblokir browser. Buka pengaturan situs di browser lalu ubah ke Izinkan.'
                };
            case 'unsupported':
                return {
                    label: 'Tidak Didukung',
                    badgeClass: 'nb-tag',
                    toggleHtml: "<i class='bx bx-info-circle' aria-hidden='true'></i> Tidak Didukung",
                    hint: 'Browser ini belum mendukung Web Push (di iPhone, gunakan Safari lalu Add to Home Screen).'
                };
            default:
                return {
                    label: 'Nonaktif',
                    badgeClass: 'nb-tag tag-warn',
                    toggleHtml: "<i class='bx bx-bell-plus' aria-hidden='true'></i> Aktifkan Notifikasi",
                    hint: 'Aktifkan agar pengingat deadline tugas & streak tetap masuk di HP/laptop meski browser ditutup.'
                };
        }
    }

    function renderUI() {
        const meta = getStatusMeta(state.status);

        document.querySelectorAll('[data-push-status-badge]').forEach((el) => {
            el.textContent = meta.label;
            el.className = meta.badgeClass;
        });

        document.querySelectorAll('[data-push-device-label]').forEach((el) => {
            el.textContent = state.deviceLabel;
        });

        document.querySelectorAll('[data-push-hint]').forEach((el) => {
            el.textContent = meta.hint;
        });

        document.querySelectorAll('[data-push-toggle-btn]').forEach((btn) => {
            if (state.busy) {
                btn.disabled = true;
                btn.innerHTML = "<i class='bx bx-loader-alt bx-spin' aria-hidden='true'></i> Memproses...";
                return;
            }
            btn.innerHTML = meta.toggleHtml;
            btn.disabled = (state.status === 'unsupported' || state.status === 'denied');
            btn.setAttribute('data-push-state', state.status);
        });

        document.querySelectorAll('[data-push-enable-btn]').forEach((btn) => {
            btn.disabled = state.busy || state.status === 'active' || state.status === 'denied' || state.status === 'unsupported';
        });

        document.querySelectorAll('[data-push-disable-btn]').forEach((btn) => {
            btn.style.display = state.status === 'active' ? '' : 'none';
            btn.disabled = state.busy || state.status !== 'active';
        });
    }

    async function ensureServiceWorker() {
        if (state.registration) return state.registration;
        const reg = await navigator.serviceWorker.register(SW_URL, { scope: '/' });
        await navigator.serviceWorker.ready;
        state.registration = reg;
        return reg;
    }

    async function fetchVapidPublicKey() {
        const res = await fetch(API_VAPID_KEY, {
            method: 'GET',
            credentials: 'same-origin',
            headers: { 'Accept': 'application/json' }
        });
        let data = {};
        try { data = await res.json(); } catch (e) {}
        if (data && data.csrf_token) {
            state.csrfToken = data.csrf_token;
        }
        if (!res.ok || !data.success || !data.publicKey) {
            throw new Error(data.message || 'Public key VAPID belum tersedia di server.');
        }
        state.publicKey = data.publicKey;
        return data.publicKey;
    }

    async function sendSubscriptionToServer(subscription) {
        const json = subscription.toJSON ? subscription.toJSON() : JSON.parse(JSON.stringify(subscription));
        const headers = {
            'Content-Type': 'application/json',
            'Accept': 'application/json'
        };
        if (state.csrfToken) {
            headers['X-CSRF-Token'] = state.csrfToken;
        }

        const res = await fetch(API_SAVE_SUB, {
            method: 'POST',
            credentials: 'same-origin',
            headers,
            body: JSON.stringify({
                endpoint: json.endpoint,
                keys: {
                    p256dh: json.keys && json.keys.p256dh ? json.keys.p256dh : '',
                    auth: json.keys && json.keys.auth ? json.keys.auth : ''
                },
                device_label: state.deviceLabel
            })
        });

        let data = {};
        try { data = await res.json(); } catch (e) {}
        if (!res.ok || !data.success) {
            throw new Error(data.message || 'Gagal menyimpan subscription ke server.');
        }
        return data;
    }

    async function deleteSubscriptionFromServer(endpoint) {
        if (!endpoint) return;
        const headers = {
            'Content-Type': 'application/json',
            'Accept': 'application/json'
        };
        if (state.csrfToken) {
            headers['X-CSRF-Token'] = state.csrfToken;
        }
        const res = await fetch(API_DELETE_SUB, {
            method: 'POST',
            credentials: 'same-origin',
            headers,
            body: JSON.stringify({ endpoint })
        });
        let data = {};
        try { data = await res.json(); } catch (e) {}
        if (!res.ok || !data.success) {
            throw new Error(data.message || 'Gagal menghapus subscription di server.');
        }
        return data;
    }

    function markSyncedForUser(endpoint) {
        if (!cfg.userId || !endpoint) return;
        try {
            const tail = endpoint.slice(-24);
            sessionStorage.setItem(`nb_push_synced_${cfg.userId}`, tail);
        } catch (e) {}
    }

    function isSyncedForUser(endpoint) {
        if (!cfg.userId || !endpoint) return false;
        try {
            const tail = endpoint.slice(-24);
            return sessionStorage.getItem(`nb_push_synced_${cfg.userId}`) === tail;
        } catch (e) {
            return false;
        }
    }

    function clearSyncMarker() {
        if (!cfg.userId) return;
        try {
            sessionStorage.removeItem(`nb_push_synced_${cfg.userId}`);
        } catch (e) {}
    }

    async function refreshStatus() {
        if (!state.supported) {
            state.status = 'unsupported';
            renderUI();
            return;
        }

        if (Notification.permission === 'denied') {
            state.status = 'denied';
            state.subscription = null;
            renderUI();
            return;
        }

        try {
            const reg = await navigator.serviceWorker.getRegistration('/');
            if (reg) {
                state.registration = reg;
                reg.update().catch(() => {});
                const sub = await reg.pushManager.getSubscription();
                state.subscription = sub;
                state.status = (sub && Notification.permission === 'granted') ? 'active' : 'inactive';

                // Sinkronisasi diam-diam sekali per sesi agar jika perangkat pindah dari User A ke User B,
                // endpoint_hash langsung berpindah ke user_id User B.
                if (sub && Notification.permission === 'granted' && !isSyncedForUser(sub.endpoint)) {
                    try {
                        if (!state.csrfToken) {
                            await fetchVapidPublicKey().catch(() => {});
                        }
                        await sendSubscriptionToServer(sub);
                        markSyncedForUser(sub.endpoint);
                    } catch (err) {
                        // Tidak ganggu UI jika belum dikonfigurasi / migrasi belum diimport
                    }
                }
            } else {
                state.status = 'inactive';
            }
        } catch (err) {
            state.status = 'inactive';
        }
        renderUI();
    }

    async function subscribe() {
        if (state.busy) return;
        if (!state.supported) {
            state.status = 'unsupported';
            renderUI();
            notifyUser('Browser ini belum mendukung Web Push Notification.', 'warning');
            return;
        }

        state.busy = true;
        renderUI();

        try {
            // Minta izin notifikasi terlebih dahulu
            const permission = await Notification.requestPermission();
            if (permission === 'denied') {
                state.status = 'denied';
                notifyUser('Izin notifikasi ditolak di browser. Aktifkan lewat pengaturan situs.', 'warning');
                return;
            }
            if (permission !== 'granted') {
                state.status = 'inactive';
                notifyUser('Izin notifikasi belum diberikan.', 'info');
                return;
            }

            const reg = await ensureServiceWorker();
            const publicKey = state.publicKey || await fetchVapidPublicKey();

            let sub = await reg.pushManager.getSubscription();
            if (!sub) {
                sub = await reg.pushManager.subscribe({
                    userVisibleOnly: true,
                    applicationServerKey: urlBase64ToUint8Array(publicKey)
                });
            }

            await sendSubscriptionToServer(sub);
            state.subscription = sub;
            state.status = 'active';
            markSyncedForUser(sub.endpoint);
            notifyUser(`Notifikasi push aktif di ${state.deviceLabel}.`, 'success');
        } catch (err) {
            notifyUser(err.message || 'Gagal mengaktifkan notifikasi push.', 'danger');
            if (Notification.permission === 'denied') {
                state.status = 'denied';
            }
        } finally {
            state.busy = false;
            renderUI();
        }
    }

    async function unsubscribe(silent) {
        if (state.busy) return;
        state.busy = true;
        renderUI();

        try {
            let sub = state.subscription;
            if (!sub && state.supported) {
                const reg = await navigator.serviceWorker.getRegistration('/');
                if (reg) {
                    sub = await reg.pushManager.getSubscription();
                }
            }

            if (sub) {
                const endpoint = sub.endpoint;
                try {
                    await deleteSubscriptionFromServer(endpoint);
                } catch (err) {
                    if (!silent) throw err;
                }
                try {
                    await sub.unsubscribe();
                } catch (err) {}
            }

            clearSyncMarker();
            state.subscription = null;
            state.status = Notification.permission === 'denied' ? 'denied' : 'inactive';
            if (!silent) {
                notifyUser('Notifikasi push dinonaktifkan untuk perangkat ini.', 'info');
            }
        } catch (err) {
            if (!silent) {
                notifyUser(err.message || 'Gagal menonaktifkan notifikasi push.', 'danger');
            }
        } finally {
            state.busy = false;
            renderUI();
        }
    }

    function init() {
        // Nonaktifkan auto-subscribe Web Push saat berjalan di dalam APK Capacitor
        if (window.NBNative && typeof window.NBNative.isNative === 'function' && window.NBNative.isNative()) {
            state.supported = false;
            state.status = 'native';
            return;
        }

        state.supported = isPushSupported();

        // Aman jika dimuat di halaman sebelum login: tidak memanggil API auth
        if (!cfg.loggedIn) {
            return;
        }

        renderUI();

        document.querySelectorAll('[data-push-toggle-btn]').forEach((btn) => {
            btn.addEventListener('click', (e) => {
                e.stopPropagation();
                if (state.status === 'active') {
                    unsubscribe(false);
                } else {
                    subscribe();
                }
            });
        });

        document.querySelectorAll('[data-push-enable-btn]').forEach((btn) => {
            btn.addEventListener('click', (e) => {
                e.stopPropagation();
                subscribe();
            });
        });

        document.querySelectorAll('[data-push-disable-btn]').forEach((btn) => {
            btn.addEventListener('click', (e) => {
                e.stopPropagation();
                unsubscribe(false);
            });
        });

        refreshStatus();
    }

    window.NBPush = {
        subscribe,
        unsubscribe: () => unsubscribe(false),
        unsubscribeSilent: () => (state.supported && cfg.loggedIn ? unsubscribe(true) : Promise.resolve()),
        refreshStatus,
        getStatus: () => state.status
    };

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init);
    } else {
        init();
    }
})();
