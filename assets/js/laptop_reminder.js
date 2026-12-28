(function () {
    function fireDesktop(title, body, silent) {
        if (!('Notification' in window) || Notification.permission !== 'granted') return;
        try {
            new Notification(title, {
                body,
                silent: !!silent,
                tag: 'kuliah-log-' + title.slice(0, 18)
            });
        } catch (err) {}
    }

    async function isWebPushActiveOnThisDevice() {
        if (window.NBPush && typeof window.NBPush.getStatus === 'function') {
            if (window.NBPush.getStatus() === 'active') return true;
        }
        if ('serviceWorker' in navigator && 'PushManager' in window && Notification.permission === 'granted') {
            try {
                const reg = await navigator.serviceWorker.getRegistration('/');
                if (reg) {
                    const sub = await reg.pushManager.getSubscription();
                    if (sub) return true;
                }
            } catch (err) {}
        }
        return false;
    }

    function updatePermButtons() {
        const granted = ('Notification' in window) && Notification.permission === 'granted';
        document.querySelectorAll('[data-enable-laptop-notif]').forEach((btn) => {
            if (!('Notification' in window)) {
                btn.style.display = 'none';
                return;
            }
            btn.innerHTML = granted
                ? "<i class='bx bxs-bell-ring'></i> Notif Laptop Aktif"
                : "<i class='bx bx-bell'></i> Izinkan Notif Browser";
            btn.disabled = granted;
        });
    }

    async function runReminders() {
        // Nonaktifkan notifikasi lokal duplikat ketika berjalan di dalam APK Capacitor
        if (window.NBNative && typeof window.NBNative.isNative === 'function' && window.NBNative.isNative()) {
            return;
        }

        const data = window.NB_LAPTOP_REMINDER;
        if (!data || !data.enabled) return;

        // Cegah duplikasi notifikasi lokal jika perangkat ini sudah aktif Web Push
        const pushActive = await isWebPushActiveOnThisDevice();

        const key = `kuliah_laptop_rem_${data.today}`;
        let alreadyShown = false;
        try { alreadyShown = sessionStorage.getItem(key) === '1'; } catch (e) {}

        const alerts = [];
        if (data.birthday) {
            alerts.push({ title: 'Selamat Ulang Tahun!', body: `Selamat ulang tahun, ${data.nama}.`, type: 'success' });
        }
        if (data.overdue_count > 0) {
            alerts.push({ title: 'Deadline Terlewat', body: `${data.overdue_count} tugas melewati deadline.`, type: 'danger' });
        } else if (data.soon_count > 0) {
            alerts.push({ title: 'Deadline Dekat', body: `${data.soon_count} tugas dalam 3 hari ke depan.`, type: 'warning' });
        }
        if (!data.streak_done) {
            alerts.push({ title: 'Api Streak Belum Menyala', body: `Selesaikan misi hari ini (${data.streak} hari).`, type: 'warning' });
        }

        if (alerts.length === 0 || alreadyShown) return;

        try { sessionStorage.setItem(key, '1'); } catch (e) {}

        alerts.forEach((a, idx) => {
            setTimeout(() => {
                window.NBToast?.show(`${a.title}: ${a.body}`, a.type, 5000);
                // Hanya tembak notifikasi OS lokal jika Web Push TIDAK aktif di perangkat ini
                if (!pushActive) {
                    fireDesktop(`KULIAH.LOG — ${a.title}`, a.body, false);
                }
            }, 900 + idx * 700);
        });
    }

    function init() {
        updatePermButtons();

        document.querySelectorAll('[data-enable-laptop-notif]').forEach((btn) => {
            btn.addEventListener('click', async () => {
                if (!('Notification' in window)) {
                    window.NBToast?.show('Browser ini belum mendukung notifikasi desktop.', 'danger');
                    return;
                }
                const perm = await Notification.requestPermission();
                updatePermButtons();
                if (perm === 'granted') {
                    window.NBToast?.show('Notif laptop diaktifkan.', 'success');
                    fireDesktop('KULIAH.LOG', 'Pengingat laptop aktif saat web dibuka.', true);
                } else {
                    window.NBToast?.show('Izin notifikasi ditolak di browser.', 'warning');
                }
            });
        });

        document.querySelectorAll('[data-test-laptop-notif]').forEach((btn) => {
            btn.addEventListener('click', () => {
                if (('Notification' in window) && Notification.permission === 'granted') {
                    fireDesktop('KULIAH.LOG — Tes Pengingat', 'Pengingat saat web dibuka di laptop aktif.', false);
                }
                window.NBToast?.show('Tes pengingat laptop tampil.', 'success');
            });
        });

        setTimeout(runReminders, 700);
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init);
    } else {
        init();
    }
})();
