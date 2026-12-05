/*
Modals öffnen, schließen und verwalten
*/

export function openModal(id) {
    const modal = document.getElementById(id);

    if (!modal) {
        console.error(`Modal not found: ${id}`);
        return;
    }

    modal.style.display = modal.dataset.display || "flex";
}

export function closeModal(id) {
    const modal = document.getElementById(id);

    if (!modal) {
        console.error(`Modal not found: ${id}`);
        return;
    }

    modal.style.display = "none";
}
