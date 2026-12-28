document.addEventListener('DOMContentLoaded', () => {
    const D = window.NB_DASHBOARD_DATA || {};
    const charts = [];

    function readVar(name, fallback) {
        const v = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
        return v || fallback;
    }

    function palette() {
        return {
            text: readVar('--text-main', '#111318'),
            muted: readVar('--text-muted', '#64748B'),
            grid: readVar('--border-subtle', 'rgba(15,23,42,0.12)'),
            accent1: readVar('--accent-primary', '#FFE500'),
            accent2: readVar('--accent-secondary', '#0EA5E9'),
            ok: readVar('--status-success', '#4ADE80'),
            danger: readVar('--status-danger', '#FF6B6B'),
            warn: readVar('--status-warning', '#FDBA74'),
            info: readVar('--status-info', '#7DD3FC'),
            border: readVar('--border-color', '#15171E'),
        };
    }

    function renderCharts() {
        charts.forEach(c => c.destroy());
        charts.length = 0;

        if (typeof Chart === 'undefined') {
            document.querySelectorAll('.nb-chart-wrap').forEach(w => {
                w.innerHTML = '<div class="nb-chart-fallback">Chart.js belum termuat (cek koneksi internet CDN).</div>';
            });
            return;
        }
        const p = palette();
        Chart.defaults.font.family = "'Space Grotesk', sans-serif";
        Chart.defaults.color = p.muted;

        const baseScales = {
            x: { grid: { display: false }, ticks: { color: p.muted, font: { size: 11 } } },
            y: { beginAtZero: true, grid: { color: p.grid }, ticks: { color: p.muted, precision: 0, font: { size: 11 } } }
        };

        const c1 = document.getElementById('chartTugas14');
        if (c1) {
            charts.push(new Chart(c1, {
                type: 'bar',
                data: {
                    labels: D.labels14 || [],
                    datasets: [{
                        label: 'Tugas Selesai',
                        data: D.taskDone14 || [],
                        backgroundColor: p.accent2,
                        borderColor: p.border,
                        borderWidth: 1.5,
                        borderRadius: 6
                    }]
                },
                options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { display: false } }, scales: baseScales }
            }));
        }

        const c2 = document.getElementById('chartHabit14');
        if (c2) {
            charts.push(new Chart(c2, {
                type: 'line',
                data: {
                    labels: D.labels14 || [],
                    datasets: [{
                        label: 'Kebiasaan (%)',
                        data: D.habitPct14 || [],
                        borderColor: p.ok,
                        backgroundColor: p.ok + '33',
                        fill: true,
                        tension: 0.35,
                        borderWidth: 2.5,
                        pointRadius: 3.5,
                        pointBackgroundColor: p.ok
                    }]
                },
                options: {
                    responsive: true,
                    maintainAspectRatio: false,
                    plugins: { legend: { display: false } },
                    scales: { x: baseScales.x, y: { beginAtZero: true, max: 100, grid: { color: p.grid }, ticks: { callback: v => v + '%', color: p.muted } } }
                }
            }));
        }

        const c3 = document.getElementById('chartKeuangan6m');
        if (c3) {
            charts.push(new Chart(c3, {
                type: 'bar',
                data: {
                    labels: D.cashLabels || [],
                    datasets: [
                        { label: 'Pemasukan', data: D.cashIn || [], backgroundColor: p.ok, borderColor: p.border, borderWidth: 1.2, borderRadius: 4 },
                        { label: 'Pengeluaran', data: D.cashOut || [], backgroundColor: p.danger, borderColor: p.border, borderWidth: 1.2, borderRadius: 4 }
                    ]
                },
                options: {
                    responsive: true,
                    maintainAspectRatio: false,
                    plugins: { legend: { position: 'top', labels: { color: p.text, boxWidth: 12 } } },
                    scales: {
                        x: baseScales.x,
                        y: { beginAtZero: true, grid: { color: p.grid }, ticks: { color: p.muted, callback: v => 'Rp ' + (v >= 1000 ? (v / 1000) + 'k' : v) } }
                    }
                }
            }));
        }

        const c4 = document.getElementById('chartMatkul');
        if (c4) {
            const labels = (D.matkulLabels && D.matkulLabels.length) ? D.matkulLabels : ['Belum ada tugas'];
            const vals = (D.matkulCounts && D.matkulCounts.length) ? D.matkulCounts : [1];
            charts.push(new Chart(c4, {
                type: 'doughnut',
                data: {
                    labels,
                    datasets: [{
                        data: vals,
                        backgroundColor: [p.accent1, p.accent2, p.ok, p.danger, p.warn, p.info],
                        borderColor: p.border,
                        borderWidth: 1.5
                    }]
                },
                options: {
                    responsive: true,
                    maintainAspectRatio: false,
                    cutout: '56%',
                    plugins: { legend: { position: 'bottom', labels: { color: p.text, boxWidth: 11, font: { size: 11 } } } }
                }
            }));
        }
    }

    renderCharts();
    new MutationObserver(() => renderCharts()).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });

    // Satu Kalender Progres Interaktif di Atas (Ringkas 1 baris / 1 bulan penuh + pindah bulan + detail live per tanggal)
    const card = document.getElementById('progressCalCard');
    const calGrid = document.getElementById('progressCalGrid');
    const calLabel = document.getElementById('calMonthLabel');
    const prevBtn = document.getElementById('calPrevBtn');
    const nextBtn = document.getElementById('calNextBtn');
    const toggle = document.getElementById('toggleCalBtn');
    const icon = document.getElementById('toggleCalIcon');
    const label = document.getElementById('toggleCalLabel');
    const dTitle = document.getElementById('calDetailTitle');
    const dBadge = document.getElementById('calDetailBadge');

    const todayIso = D.today || new Date().toISOString().slice(0, 10);
    let curMonth = todayIso.slice(0, 7);
    let selectedDate = todayIso;
    let monthReqSeq = 0;

    function shiftMonth(ym, delta) {
        const [y, m] = ym.split('-').map(Number);
        const dt = new Date(y, m - 1 + delta, 1);
        return dt.getFullYear() + '-' + String(dt.getMonth() + 1).padStart(2, '0');
    }

    function setExpanded(next) {
        if (!card) return;
        card.dataset.expanded = String(next);
        if (toggle) toggle.setAttribute('aria-expanded', String(next));
        if (icon) icon.className = next ? 'bx bx-chevron-up' : 'bx bx-chevron-down';
        if (label) label.textContent = next ? 'Ringkas' : 'Bulan';
    }

    function triggerGridSlide(delta) {
        if (!calGrid || !delta) return;
        calGrid.classList.remove('is-slide-next', 'is-slide-prev');
        void calGrid.offsetWidth;
        calGrid.classList.add(delta > 0 ? 'is-slide-next' : 'is-slide-prev');
    }

    function bindCells() {
        if (!calGrid) return;
        calGrid.querySelectorAll('.cal-cell:not(.is-empty)[data-date]').forEach(btn => {
            btn.addEventListener('click', () => {
                selectedDate = btn.dataset.date;
                calGrid.querySelectorAll('.cal-cell').forEach(x => x.classList.remove('selected'));
                btn.classList.add('selected');
                loadDetail(selectedDate);
            });
        });
    }

    async function loadMonth(ym, delta = 0) {
        if (!calGrid) return;
        const seq = ++monthReqSeq;
        try {
            const res = await fetch(`api/calendar_progress.php?bulan=${encodeURIComponent(ym)}`);
            const data = await res.json();
            if (!data.success || seq !== monthReqSeq) return;
            if (calLabel) calLabel.textContent = data.bulan_label;

            const isCurrentMonth = (data.today || '').slice(0, 7) === data.bulan;
            const totalRows = Math.ceil((data.first_dow - 1 + data.days_in_mo) / 7);
            let activeWeekRow = 0;
            if (isCurrentMonth) {
                const todayNum = Number((data.today || '').slice(8, 10));
                activeWeekRow = Math.floor((data.first_dow - 1 + (todayNum - 1)) / 7);
            } else if (delta < 0) {
                activeWeekRow = Math.max(0, totalRows - 1);
            } else {
                activeWeekRow = 0;
            }

            let html = '';
            for (let i = 1; i < data.first_dow; i++) {
                html += `<div class="cal-cell is-empty ${activeWeekRow === 0 ? 'is-current-week' : ''}"></div>`;
            }
            for (let d = 1; d <= data.days_in_mo; d++) {
                const iso = `${data.bulan}-${String(d).padStart(2, '0')}`;
                const rowIdx = Math.floor((data.first_dow - 1 + d - 1) / 7);
                const info = data.days[iso] || {};
                const cls = ['cal-cell'];
                if (iso === data.today) cls.push('is-today');
                if (iso === selectedDate) cls.push('selected');
                if (rowIdx === activeWeekRow) cls.push('is-current-week');

                let dots = '';
                if (info.streak) dots += '<i class="dot dot-streak" title="Streak"></i>';
                if (info.tasks > 0) dots += `<i class="dot dot-done" title="${info.tasks} selesai"></i>`;
                if (info.habits > 0) dots += `<i class="dot dot-habit" title="${info.habits} habit"></i>`;
                if (info.boros) dots += '<i class="dot dot-boros" title="Boros"></i>';

                html += `<button type="button" class="${cls.join(' ')}" data-date="${iso}"><span class="cal-num">${d}</span><span class="cal-dots">${dots}</span></button>`;
            }
            calGrid.innerHTML = html;
            bindCells();
            triggerGridSlide(delta);
        } catch (e) {}
    }

    async function loadDetail(iso) {
        if (!dTitle && !dBadge) return;
        try {
            const res = await fetch(`api/calendar_progress.php?tanggal=${encodeURIComponent(iso)}`);
            const data = await res.json();
            if (!data.success) return;

            if (dTitle) dTitle.textContent = data.label_tanggal;
            if (dBadge) {
                dBadge.textContent = data.streak_active ? 'Streak Aktif' : 'Belum Aktif';
                dBadge.className = 'nb-tag ' + (data.streak_active ? 'tag-ok' : '');
            }
        } catch (e) {}
    }

    if (toggle) {
        toggle.addEventListener('click', () => {
            setExpanded(card && card.dataset.expanded !== 'true');
        });
    }
    if (prevBtn) prevBtn.addEventListener('click', () => { curMonth = shiftMonth(curMonth, -1); loadMonth(curMonth, -1); });
    if (nextBtn) nextBtn.addEventListener('click', () => { curMonth = shiftMonth(curMonth, 1); loadMonth(curMonth, 1); });

    bindCells();
    loadDetail(selectedDate);
});