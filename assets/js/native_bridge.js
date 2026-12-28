/**
 * KULIAH.LOG — Capacitor Android Native Push Bridge (FCM HTTP v1)
 * - Jika berjalan di browser biasa / WebAPK: tidak melakukan apa-apa (Web Push tetap normal).
 * - Jika berjalan di dalam APK Capacitor:
 *     1. Membuat channel notifikasi Android `kuliahlog_alerts` (importance 5, sound, vibration).
 *     2. Meminta izin & memanggil PushNotifications.register().
 *     3. Menyimpan FCM token + X-CSRF-Token ke `api/save_fcm_token.php` (dan localStorage untuk cleanup logout).
 *     4. Menangani `pushNotificationActionPerformed` dengan proteksi anti open-redirect (origin tetap).
 *     5. Menyediakan `cleanupOnLogout()` untuk menghapus token di backend saat user logout dari APK.
 */
(function () {
    'use strict';

    const APP_ORIGIN = 'https://kuliah-log.duckdns.org';
    const CHANNEL_ID = 'kuliahlog_alerts';
    const STORAGE_KEY = 'kuliahlog_fcm_token';
    const API_SAVE_FCM = '/api/save_fcm_token.php';
    const API_DELETE_FCM = '/api/delete_fcm_token.php';

    function isNativeApp() {
        try {
            return Boolean(
                window.Capacitor &&
                typeof window.Capacitor.isNativePlatform === 'function' &&
                window.Capacitor.isNativePlatform()
            );
        } catch (err) {
            return false;
        }
    }

    function getPushPlugin() {
        try {
            return (window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.PushNotifications)
                ? window.Capacitor.Plugins.PushNotifications
                : null;
        } catch (err) {
            return null;
        }
    }

    function getCsrfToken() {
        if (window.NB_CSRF_TOKEN) return String(window.NB_CSRF_TOKEN);
        if (window.NB_PUSH_CONFIG && window.NB_PUSH_CONFIG.csrfToken) return String(window.NB_PUSH_CONFIG.csrfToken);
        return '';
    }

    function isLoggedIn() {
        return Boolean(window.NB_PUSH_CONFIG && window.NB_PUSH_CONFIG.loggedIn);
    }

    function getStoredToken() {
        try {
            return localStorage.getItem(STORAGE_KEY) || '';
        } catch (err) {
            return '';
        }
    }

    function setStoredToken(token) {
        try {
            if (token) localStorage.setItem(STORAGE_KEY, token);
            else localStorage.removeItem(STORAGE_KEY);
        } catch (err) {}
    }

    function detectNativeDeviceLabel() {
        const ua = navigator.userAgent || '';
        const match = ua.match(/Android\s+[0-9.]+;\s*([^;)]+)/i);
        if (match && match[1]) {
            const clean = match[1].replace(/\bBuild\b/gi, '').replace(/\s+/g, ' ').trim();
            if (clean && clean.toUpperCase() !== 'K' && clean.toUpperCase() !== 'WV') {
                return `Android • ${clean}`.slice(0, 120);
            }
        }
        return 'Android App';
    }

    function resolveSafeAppUrl(rawUrl) {
        if (!rawUrl || typeof rawUrl !== 'string') {
            return null;
        }
        try {
            const parsed = new URL(rawUrl, APP_ORIGIN);
            if (parsed.origin === APP_ORIGIN) {
                return parsed.href;
            }
        } catch (err) {}
        return null;
    }

    async function saveTokenToBackend(token) {
        if (!token || !isLoggedIn()) return false;
        const headers = {
            'Content-Type': 'application/json',
            'Accept': 'application/json'
        };
        const csrf = getCsrfToken();
        if (csrf) headers['X-CSRF-Token'] = csrf;

        try {
            const res = await fetch(API_SAVE_FCM, {
                method: 'POST',
                credentials: 'same-origin',
                headers,
                body: JSON.stringify({
                    token,
                    platform: 'android',
                    device_label: detectNativeDeviceLabel()
                })
            });
            const data = await res.json().catch(() => ({}));
            return Boolean(res.ok && data.success);
        } catch (err) {
            return false;
        }
    }

    async function cleanupOnLogout() {
        if (!isNativeApp() || !isLoggedIn()) return;
        const token = getStoredToken();
        if (!token) return;

        const headers = {
            'Content-Type': 'application/json',
            'Accept': 'application/json'
        };
        const csrf = getCsrfToken();
        if (csrf) headers['X-CSRF-Token'] = csrf;

        try {
            await fetch(API_DELETE_FCM, {
                method: 'POST',
                credentials: 'same-origin',
                headers,
                body: JSON.stringify({ token })
            });
        } catch (err) {
            // Jangan sampai error jaringan menghambat logout
        } finally {
            setStoredToken('');
        }
    }

    function updateNativeStatusUI(statusText, badgeClass, hintText) {
        document.querySelectorAll('[data-push-status-badge]').forEach((el) => {
            el.textContent = statusText;
            el.className = badgeClass;
        });
        document.querySelectorAll('[data-push-hint]').forEach((el) => {
            el.textContent = hintText;
        });
        document.querySelectorAll('[data-push-device-label]').forEach((el) => {
            el.textContent = detectNativeDeviceLabel();
        });
        document.querySelectorAll('[data-push-toggle-btn],[data-push-enable-btn],[data-push-disable-btn]').forEach((btn) => {
            btn.disabled = true;
            if (btn.hasAttribute('data-push-disable-btn')) {
                btn.style.display = 'none';
            } else {
                btn.innerHTML = "<i class='bx bxs-bell-ring' aria-hidden='true'></i> Dikelola Aplikasi Android";
            }
        });
    }

    async function ensureChannel(PushNotifications) {
        if (typeof PushNotifications.createChannel !== 'function') return;
        try {
            await PushNotifications.createChannel({
                id: CHANNEL_ID,
                name: 'Pengingat KULIAH.LOG',
                description: 'Pengingat tugas, deadline, kebiasaan, streak, dan jadwal kuliah.',
                importance: 5,
                visibility: 1,
                sound: 'default',
                vibration: true
            });
        } catch (err) {}
    }

    let initialized = false;
    async function initNativePush() {
        if (!isNativeApp()) return;
        if (!isLoggedIn()) return;
        if (initialized) return;
        initialized = true;

        const PushNotifications = getPushPlugin();
        if (!PushNotifications) {
            return;
        }

        // Listener token FCM baru / refresh
        try {
            await PushNotifications.addListener('registration', async (tokenObj) => {
                const token = tokenObj && tokenObj.value ? String(tokenObj.value).trim() : '';
                if (!token) return;
                setStoredToken(token);
                const saved = await saveTokenToBackend(token);
                if (saved) {
                    updateNativeStatusUI(
                        'Aktif (Android App)',
                        'nb-tag tag-ok',
                        'Notifikasi dikirim langsung lewat aplikasi Android (Firebase Cloud Messaging).'
                    );
                }
            });
        } catch (err) {}

        // Listener error registrasi
        try {
            await PushNotifications.addListener('registrationError', () => {
                updateNativeStatusUI(
                    'Gagal Daftar',
                    'nb-tag tag-danger',
                    'Gagal mendaftarkan notifikasi aplikasi Android. Pastikan izin & koneksi aktif.'
                );
            });
        } catch (err) {}

        // Listener saat notifikasi diketuk user (anti open-redirect ketat)
        try {
            await PushNotifications.addListener('pushNotificationActionPerformed', (action) => {
                const data = action && action.notification && action.notification.data
                    ? action.notification.data
                    : {};
                const safeUrl = resolveSafeAppUrl(data.url);
                if (safeUrl) {
                    window.location.href = safeUrl;
                }
            });
        } catch (err) {}

        await ensureChannel(PushNotifications);

        try {
            let perm = await PushNotifications.checkPermissions();
            if (perm && perm.receive === 'prompt') {
                perm = await PushNotifications.requestPermissions();
            }
            if (perm && perm.receive === 'granted') {
                updateNativeStatusUI(
                    'Aktif (Android App)',
                    'nb-tag tag-ok',
                    'Notifikasi dikirim langsung lewat aplikasi Android (Firebase Cloud Messaging).'
                );
                await PushNotifications.register();
            } else {
                updateNativeStatusUI(
                    'Izin Ditolak',
                    'nb-tag tag-danger',
                    'Izin notifikasi aplikasi diblokir. Aktifkan melalui Pengaturan HP > Aplikasi > KULIAH.LOG.'
                );
            }
        } catch (err) {}
    }

    window.NBNative = {
        isNative: isNativeApp,
        cleanupOnLogout,
        init: initNativePush
    };

    if (isNativeApp()) {
        if (document.readyState === 'loading') {
            document.addEventListener('DOMContentLoaded', initNativePush);
        } else {
            initNativePush();
        }
    }
})();
