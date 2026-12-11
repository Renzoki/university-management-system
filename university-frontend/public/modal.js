document.addEventListener('DOMContentLoaded', () => {
    const modal = document.getElementById('errorModal');
    if (!modal) return;

    const closeModal = () => {
        modal.remove();
    };

    modal.querySelectorAll('[data-close-modal]').forEach((btn) => {
        btn.addEventListener('click', closeModal);
    });

    modal.addEventListener('click', (e) => {
        if (e.target === modal) closeModal();
    });

    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') closeModal();
    });

    const primaryBtn = modal.querySelector('.modal-footer button');
    if (primaryBtn) primaryBtn.focus();
});