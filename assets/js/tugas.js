document.addEventListener('DOMContentLoaded', () => {
    window.NBInitDataTable({
        tableId: 'tugasTable',
        searchId: 'tugasSearchInput',
        filters: [
            { id: 'tugasStatusFilter', attr: 'status' },
            { id: 'tugasMatkulFilter', attr: 'matkul' }
        ],
        paginationId: 'tugasPagination',
        pageSize: 8
    });

    // Toggle Deadline vs Target field in Create Modal
    const createType = document.getElementById('createTaskTipe');
    if (createType) {
        createType.addEventListener('change', () => {
            const isDeadline = createType.value === 'deadline';
            document.getElementById('createDeadlineWrap').style.display = isDeadline ? 'block' : 'none';
            document.getElementById('createTargetWrap').style.display = isDeadline ? 'none' : 'block';
            document.getElementById('createDeadlineInput').required = isDeadline;
        });
    }

    // Open Edit Task Modal
    document.querySelectorAll('.open-edit-task-btn').forEach((btn) => {
        btn.addEventListener('click', () => {
            document.getElementById('editTaskId').value = btn.dataset.id;
            document.getElementById('editTaskJudul').value = btn.dataset.judul;
            document.getElementById('editTaskMatkul').value = btn.dataset.matkul || '';
            document.getElementById('editTaskTipe').value = btn.dataset.tipe;
            document.getElementById('editTaskDeadline').value = btn.dataset.deadline || '';
            document.getElementById('editTaskTarget').value = btn.dataset.target || '';
            document.getElementById('editTaskDeskripsi').value = btn.dataset.deskripsi || '';

            const isDeadline = btn.dataset.tipe === 'deadline';
            document.getElementById('editDeadlineWrap').style.display = isDeadline ? 'block' : 'none';
            document.getElementById('editTargetWrap').style.display = isDeadline ? 'none' : 'block';
            const edl = document.getElementById('editTaskDeadline'); if (edl) edl.required = isDeadline;

            window.NBModal.open('editTaskModal', btn);
        });
    });

    const editType = document.getElementById('editTaskTipe');
    if (editType) {
        editType.addEventListener('change', () => {
            const isDeadline = editType.value === 'deadline';
            document.getElementById('editDeadlineWrap').style.display = isDeadline ? 'block' : 'none';
            document.getElementById('editTargetWrap').style.display = isDeadline ? 'none' : 'block';
            const edl = document.getElementById('editTaskDeadline'); if (edl) edl.required = isDeadline;
        });
    }

    // Complete Side Task
    document.querySelectorAll('.complete-side-btn').forEach((btn) => {
        btn.addEventListener('click', async () => {
            btn.disabled = true;
            const fd = new FormData();
            fd.append('task_id', btn.dataset.taskId);
            fd.append('action', 'complete');

            try {
                const res = await fetch('api/complete_task.php', { method: 'POST', headers: { 'X-CSRF-Token': window.NB_CSRF_TOKEN || '' }, body: fd });
                const data = await res.json();
                if (data.success) {
                    window.location.href = 'tugas.php?done=1&streak=' + (data.streak_triggered ? '1' : '0');
                } else {
                    window.NBToast.show(data.message || 'Gagal menyelesaikan tugas.', 'danger');
                    btn.disabled = false;
                }
            } catch (err) {
                window.NBToast.show('Koneksi gagal.', 'danger');
                btn.disabled = false;
            }
        });
    });

    // Modal Upload Bukti
    const proofForm = document.getElementById('uploadProofForm');
    const submitBtn = document.getElementById('proofSubmitBtn');

    document.querySelectorAll('.open-proof-btn').forEach((btn) => {
        btn.addEventListener('click', () => {
            if (!proofForm) return;
            proofForm.reset();
            document.getElementById('modalTaskId').value = btn.dataset.taskId;
            document.getElementById('modalTaskTitle').textContent = btn.dataset.taskTitle;
            document.getElementById('modalMatkulFolder').textContent = btn.dataset.folder || 'Umum';
            window.NBModal.open('uploadProofModal', btn);
        });
    });

    if (proofForm) {
        proofForm.addEventListener('submit', async (e) => {
            e.preventDefault();
            const fileInput = proofForm.querySelector('input[type="file"]');
            if (fileInput && !window.NBValidateField(fileInput)) return;

            submitBtn.disabled = true;
            submitBtn.textContent = 'Mengupload...';

            const fd = new FormData(proofForm);
            fd.append('action', 'complete');

            try {
                const res = await fetch('api/complete_task.php', { method: 'POST', headers: { 'X-CSRF-Token': window.NB_CSRF_TOKEN || '' }, body: fd });
                const data = await res.json();
                if (data.success) {
                    window.location.href = 'tugas.php?done=1&streak=' + (data.streak_triggered ? '1' : '0');
                } else {
                    window.NBToast.show(data.message || 'Upload gagal.', 'danger');
                    submitBtn.disabled = false;
                    submitBtn.textContent = 'Simpan & Selesaikan';
                }
            } catch (err) {
                window.NBToast.show('Koneksi gagal.', 'danger');
                submitBtn.disabled = false;
                submitBtn.textContent = 'Simpan & Selesaikan';
            }
        });
    }
});