document.addEventListener('DOMContentLoaded', () => {
    if (document.getElementById('keuTable') && window.NBInitDataTable) {
        window.NBInitDataTable({
            tableId: 'keuTable',
            searchId: 'keuSearchInput',
            filters: [{ id: 'keuTipeFilter', attr: 'tipe' }],
            paginationId: 'keuPagination',
            pageSize: 10
        });
    }

    const addBtn = document.getElementById('btnAddTx');
    const txForm = document.getElementById('txForm');
    if (addBtn && txForm) {
        addBtn.addEventListener('click', () => {
            txForm.reset();
            document.getElementById('txId').value = '0';
            document.getElementById('txModalTitle').textContent = 'Catat Transaksi Baru';
            window.NBModal?.open('txModal', addBtn);
        });
    }

    document.querySelectorAll('.btn-edit-tx').forEach(btn => {
        btn.addEventListener('click', () => {
            document.getElementById('txId').value = btn.dataset.id;
            document.getElementById('txTanggal').value = btn.dataset.tanggal;
            document.getElementById('txTipe').value = btn.dataset.tipe;
            document.getElementById('txKategori').value = btn.dataset.kategori;
            document.getElementById('txNominal').value = btn.dataset.nominal;
            document.getElementById('txCatatan').value = btn.dataset.catatan;
            document.getElementById('txModalTitle').textContent = 'Edit Transaksi';
            window.NBModal?.open('txModal', btn);
        });
    });

    const K = window.NB_KEU_DATA || {};
    const charts = [];
    function rv(n, fb) { return getComputedStyle(document.documentElement).getPropertyValue(n).trim() || fb; }

    function draw() {
        charts.forEach(c => c.destroy());
        charts.length = 0;
        if (typeof Chart === 'undefined') return;
        const ok = rv('--status-success', '#4ADE80');
        const danger = rv('--status-danger', '#FF6B6B');
        const text = rv('--text-main', '#111318');
        const muted = rv('--text-muted', '#64748B');
        const grid = rv('--border-subtle', 'rgba(0,0,0,0.12)');
        const bdr = rv('--border-color', '#15171E');
        const c1 = document.getElementById('keuDailyChart');
        if (c1) {
            charts.push(new Chart(c1, {
                type: 'bar',
                data: {
                    labels: K.labels || [],
                    datasets: [
                        { label: 'Masuk', data: K.in || [], backgroundColor: ok, borderRadius: 3 },
                        { label: 'Keluar', data: K.out || [], backgroundColor: danger, borderRadius: 3 }
                    ]
                },
                options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { labels: { color: text, boxWidth: 11 } } }, scales: { x: { grid: { display: false }, ticks: { color: muted, font: { size: 10 } } }, y: { beginAtZero: true, grid: { color: grid }, ticks: { color: muted } } } }
            }));
        }
        const c2 = document.getElementById('keuCatChart');
        if (c2) {
            const has = K.catLabels && K.catLabels.length;
            charts.push(new Chart(c2, {
                type: 'doughnut',
                data: {
                    labels: has ? K.catLabels : ['Belum ada pengeluaran'],
                    datasets: [{
                        data: has ? K.catValues : [1],
                        backgroundColor: [danger, rv('--accent-primary','#FFE500'), rv('--accent-secondary','#0EA5E9'), ok, rv('--status-warning','#FDBA74'), rv('--status-info','#7DD3FC')],
                        borderColor: bdr, borderWidth: 1.5
                    }]
                },
                options: { responsive: true, maintainAspectRatio: false, cutout: '55%', plugins: { legend: { position: 'bottom', labels: { color: text, boxWidth: 11, font: { size: 11 } } } } }
            }));
        }
    }
    draw();
    new MutationObserver(draw).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
});