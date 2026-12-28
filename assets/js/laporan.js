document.addEventListener('DOMContentLoaded', () => {
    window.NBInitDataTable({
        tableId: 'laporanTable',
        searchId: 'laporanSearchInput',
        filters: [{ id: 'laporanMatkulFilter', attr: 'matkul' }],
        paginationId: 'laporanPagination',
        pageSize: 8
    });

    const skorRange = document.getElementById('skorRange');
    const skorLabel = document.getElementById('skorLabel');
    const adaTugasCheck = document.getElementById('adaTugasCheck');
    const extraTugasBox = document.getElementById('extraTugasBox');
    const judulTugasInput = document.getElementById('judulTugasInput');
    const matkulSelect = document.getElementById('laporanMatkulSelect');
    const laporanForm = document.getElementById('createLaporanForm');

    if (skorRange && skorLabel) {
        skorRange.addEventListener('input', () => {
            skorLabel.textContent = skorRange.value + '%';
        });
    }

    if (adaTugasCheck && extraTugasBox) {
        adaTugasCheck.addEventListener('change', () => {
            const checked = adaTugasCheck.checked;
            extraTugasBox.style.display = checked ? 'block' : 'none';
            if (judulTugasInput) {
                judulTugasInput.required = checked;
            }
        });
    }

    document.querySelectorAll('.quick-pick-matkul').forEach((btn) => {
        btn.addEventListener('click', () => {
            if (laporanForm) laporanForm.reset();
            if (skorLabel) skorLabel.textContent = '75%';
            if (extraTugasBox) extraTugasBox.style.display = 'none';
            if (judulTugasInput) judulTugasInput.required = false;
            if (matkulSelect) matkulSelect.value = btn.dataset.matkulId;
            window.NBModal.open('createLaporanModal', btn);
        });
    });
});