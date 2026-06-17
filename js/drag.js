const DragManager = (function() {
    let draggedElement = null;
    let draggedId = null;
    let originalParent = null;

    function initDragAndDrop(containerSelector) {
        const container = document.querySelector(containerSelector);
        if (!container) return;

        const cards = container.querySelectorAll('.clothing-card');
        const dropTargets = container.querySelectorAll('.drop-target');

        cards.forEach(card => setupDraggable(card));
        dropTargets.forEach(target => setupDropTarget(target));
    }

    function setupDraggable(element) {
        element.setAttribute('draggable', 'true');
        
        element.addEventListener('dragstart', handleDragStart);
        element.addEventListener('dragend', handleDragEnd);
    }

    function setupDropTarget(element) {
        element.addEventListener('dragover', handleDragOver);
        element.addEventListener('dragenter', handleDragEnter);
        element.addEventListener('dragleave', handleDragLeave);
        element.addEventListener('drop', handleDrop);
    }

    function handleDragStart(e) {
        draggedElement = this;
        draggedId = this.dataset.id;
        originalParent = this.parentElement;
        
        this.classList.add('dragging');
        e.dataTransfer.effectAllowed = 'move';
        e.dataTransfer.setData('text/plain', draggedId);
        
        setTimeout(() => {
            this.style.opacity = '0.4';
        }, 0);
    }

    function handleDragEnd(e) {
        this.classList.remove('dragging');
        this.style.opacity = '1';
        
        document.querySelectorAll('.drop-target.drag-over').forEach(target => {
            target.classList.remove('drag-over');
        });
        
        draggedElement = null;
        draggedId = null;
        originalParent = null;
    }

    function handleDragOver(e) {
        e.preventDefault();
        e.dataTransfer.dropEffect = 'move';
        return false;
    }

    function handleDragEnter(e) {
        e.preventDefault();
        this.classList.add('drag-over');
    }

    function handleDragLeave(e) {
        if (!this.contains(e.relatedTarget)) {
            this.classList.remove('drag-over');
        }
    }

    function handleDrop(e) {
        e.preventDefault();
        e.stopPropagation();
        
        this.classList.remove('drag-over');
        
        if (!draggedId || !draggedElement) return false;
        
        const targetStatus = this.closest('.kanban-column')?.dataset.status;
        if (!targetStatus) return false;
        
        const clothing = Storage.getClothingById(draggedId);
        if (!clothing) return false;
        
        const result = StateManager.changeStatus(draggedId, targetStatus, '拖拽操作');
        
        if (result.success) {
            if (originalParent && originalParent !== this) {
                originalParent.removeChild(draggedElement);
            }
            showToast(result.message, 'success');
            
            if (typeof onStatusChange === 'function') {
                onStatusChange(draggedId, targetStatus);
            }
        } else {
            showToast(result.message, 'error');
        }
        
        return false;
    }

    function onStatusChange(clothingId, newStatus) {
        if (typeof window.onClothingStatusChange === 'function') {
            window.onClothingStatusChange(clothingId, newStatus);
        }
    }

    function refresh(containerSelector) {
        const container = document.querySelector(containerSelector);
        if (!container) return;

        container.querySelectorAll('.clothing-card:not([draggable="true"])').forEach(card => {
            setupDraggable(card);
        });

        container.querySelectorAll('.drop-target').forEach(target => {
            if (!target.dataset.dragInitialized) {
                setupDropTarget(target);
                target.dataset.dragInitialized = 'true';
            }
        });
    }

    return {
        initDragAndDrop,
        setupDraggable,
        setupDropTarget,
        refresh
    };
})();
