class KanbanBoard {
    constructor() {
        this.currentBoardId = this.getCurrentBoardId();
        this.cards = this.loadCardsFromLocalStorage();
        this.columns = this.loadColumnsFromLocalStorage();
        this.columnOrder = this.loadColumnOrderFromLocalStorage();
        this.boardTitle = this.loadBoardTitleFromLocalStorage();
        this.labelColors = this.loadLabelColorsFromLocalStorage();
        this.standaloneLabels = this.loadStandaloneLabelsFromLocalStorage();
        this.archivedCards = this.loadArchivedCardsFromLocalStorage();
        this.cardOrder = this.loadCardOrderFromLocalStorage();
        this.currentEditingCard = null;
        this.draggedColumn = null;
        this.draggedCard = null;
        this.activeFilters = [];
        this.init();
    }

    init() {
        this.renderColumns();
        this.applyColumnOrder();
        this.renderAllCards();
        this.setupEventListeners();
        this.updateCardCounts();
        this.loadBoardTitle();
        this.updateFilterBar();
    }

    setupEventListeners() {
        // Export button
        document.getElementById('exportBtn').addEventListener('click', () => {
            this.exportBoard();
        });

        // Export all boards button
        document.getElementById('exportAllBtn').addEventListener('click', () => {
            this.exportAllBoards();
        });

        // Import button
        document.getElementById('importBtn').addEventListener('click', () => {
            document.getElementById('importFile').click();
        });

        document.getElementById('importFile').addEventListener('change', (e) => {
            this.importBoard(e.target.files[0]);
        });

        // Import all boards button
        document.getElementById('importAllBtn').addEventListener('click', () => {
            document.getElementById('importAllFile').click();
        });

        document.getElementById('importAllFile').addEventListener('change', (e) => {
            this.importAllBoards(e.target.files[0]);
        });

        // Add column button
        const addColumnBtn = document.getElementById('addColumnBtn');
        if (addColumnBtn) {
            addColumnBtn.addEventListener('click', () => {
                this.showColumnForm();
            });
        }

        // Manage boards button
        document.getElementById('manageBoardsBtn').addEventListener('click', () => {
            this.showBoardManager();
        });

        // Close board manager
        document.getElementById('closeBoardManager').addEventListener('click', () => {
            this.hideBoardManager();
        });

        // Create board button
        document.getElementById('createBoardBtn').addEventListener('click', () => {
            this.createNewBoard();
        });

        // Close modal on outside click
        document.getElementById('boardManagerModal').addEventListener('click', (e) => {
            if (e.target.id === 'boardManagerModal') {
                this.hideBoardManager();
            }
        });

        // Enter key in new board input
        document.getElementById('newBoardName').addEventListener('keypress', (e) => {
            if (e.key === 'Enter') {
                this.createNewBoard();
            }
        });

        this.setupDynamicEventListeners();
        this.setupBoardTitleEditor();
        this.setupFilterListeners();
    }

    setupBoardTitleEditor() {
        const titleElement = document.getElementById('boardTitle');

        titleElement.addEventListener('blur', () => {
            this.saveBoardTitle();
        });

        titleElement.addEventListener('keydown', (e) => {
            if (e.key === 'Enter') {
                e.preventDefault();
                titleElement.blur();
            }
        });

        // Prevent newlines in the title
        titleElement.addEventListener('paste', (e) => {
            e.preventDefault();
            const text = (e.clipboardData || window.clipboardData).getData('text/plain');
            document.execCommand('insertText', false, text.replace(/\n/g, ' '));
        });
    }

    setupFilterListeners() {
        const clearFilterBtn = document.getElementById('clearFilterBtn');
        clearFilterBtn.addEventListener('click', () => {
            this.clearFilters();
        });

        const addLabelBtn = document.getElementById('addLabelBtn');
        addLabelBtn.addEventListener('click', () => {
            this.showAddLabelPrompt();
        });
    }

    setupDynamicEventListeners() {
        // Add card buttons
        document.querySelectorAll('.add-card-btn').forEach(btn => {
            btn.addEventListener('click', (e) => {
                const column = e.target.closest('.column-content');
                this.showCardForm(column);
            });
        });

        // Drag and drop for cards
        document.querySelectorAll('.column-content').forEach(column => {
            column.addEventListener('dragover', this.handleCardDragOver.bind(this));
            column.addEventListener('drop', this.handleCardDrop.bind(this));
            column.addEventListener('dragleave', this.handleCardDragLeave.bind(this));
        });

        // Drag and drop for columns
        document.querySelectorAll('.column').forEach(column => {
            column.setAttribute('draggable', 'true');
            column.addEventListener('dragstart', this.handleColumnDragStart.bind(this));
            column.addEventListener('dragend', this.handleColumnDragEnd.bind(this));
            column.addEventListener('dragover', this.handleColumnDragOver.bind(this));
            column.addEventListener('drop', this.handleColumnDrop.bind(this));
        });

        // Column title editing
        document.querySelectorAll('.column-header h2').forEach(title => {
            title.addEventListener('click', (e) => {
                const column = e.target.closest('.column');
                const isDefault = column.getAttribute('data-default') === 'true';
                if (!isDefault) {
                    this.editColumnName(column);
                }
            });
        });

        // Delete column buttons
        document.querySelectorAll('.delete-column-btn').forEach(btn => {
            btn.addEventListener('click', (e) => {
                const column = e.target.closest('.column');
                const status = column.getAttribute('data-status');
                this.deleteColumn(status);
            });
        });

        // Archive column buttons
        document.querySelectorAll('.archive-column-btn').forEach(btn => {
            btn.addEventListener('click', (e) => {
                const column = e.target.closest('.column');
                const status = column.getAttribute('data-status');
                this.archiveColumnCards(status);
            });
        });
    }

    showCardForm(column, card = null) {
        // Remove any existing forms
        document.querySelectorAll('.card-form').forEach(form => form.remove());

        const form = document.createElement('div');
        form.className = 'card-form';

        // Prepare label values for editing
        let labelInputValue = '';
        if (card && card.labels && card.labels.length > 0) {
            labelInputValue = card.labels.join(', ');
        }

        form.innerHTML = `
            <input type="text" placeholder="Card Title" class="card-title-input" value="${card ? card.title : ''}" required>
            <textarea placeholder="Card Description (optional)" class="card-description-input">${card ? card.description : ''}</textarea>
            <div class="form-row">
                <div class="form-field">
                    <label>Due Date</label>
                    <input type="date" class="card-duedate-input" value="${card && card.dueDate ? card.dueDate : ''}">
                </div>
                <div class="form-field">
                    <label>Priority</label>
                    <select class="card-priority-input">
                        <option value="">None</option>
                        <option value="low" ${card && card.priority === 'low' ? 'selected' : ''}>Low</option>
                        <option value="medium" ${card && card.priority === 'medium' ? 'selected' : ''}>Medium</option>
                        <option value="high" ${card && card.priority === 'high' ? 'selected' : ''}>High</option>
                    </select>
                </div>
            </div>
            <div class="form-field">
                <label>Labels (comma-separated)</label>
                <input type="text" placeholder="e.g., bug, feature, urgent" class="card-labels-input" value="${labelInputValue}" autocomplete="off">
                <div class="label-suggestions" style="display: none;"></div>
            </div>
            <div class="card-form-actions">
                <button class="save-card-btn">Save</button>
                <button class="cancel-card-btn">Cancel</button>
            </div>
        `;

        const addBtn = column.querySelector('.add-card-btn');
        column.insertBefore(form, addBtn);

        const titleInput = form.querySelector('.card-title-input');
        const labelsInput = form.querySelector('.card-labels-input');
        const suggestionsDiv = form.querySelector('.label-suggestions');
        titleInput.focus();

        // Setup label autocomplete
        this.setupLabelAutocomplete(labelsInput, suggestionsDiv);

        form.querySelector('.save-card-btn').addEventListener('click', () => {
            const title = form.querySelector('.card-title-input').value.trim();
            const description = form.querySelector('.card-description-input').value.trim();
            const dueDate = form.querySelector('.card-duedate-input').value;
            const priority = form.querySelector('.card-priority-input').value;
            const labelsInput = form.querySelector('.card-labels-input').value.trim();
            const labels = labelsInput ? labelsInput.split(',').map(l => l.trim()).filter(l => l) : [];

            if (title) {
                if (card) {
                    this.updateCard(card.id, title, description, dueDate, priority, labels);
                } else {
                    this.addCard(column.id, title, description, dueDate, priority, labels);
                }
                form.remove();
            }
        });

        form.querySelector('.cancel-card-btn').addEventListener('click', () => {
            form.remove();
        });

        // Handle Enter key in title input
        titleInput.addEventListener('keypress', (e) => {
            if (e.key === 'Enter') {
                e.preventDefault();
                form.querySelector('.save-card-btn').click();
            }
        });
    }

    setupLabelAutocomplete(input, suggestionsDiv) {
        const allLabels = this.getAllLabels();

        if (allLabels.length === 0) {
            return; // No existing labels to suggest
        }

        input.addEventListener('input', (e) => {
            const value = e.target.value;
            const lastCommaIndex = value.lastIndexOf(',');
            const currentInput = lastCommaIndex >= 0 ? value.substring(lastCommaIndex + 1).trim() : value.trim();

            if (currentInput.length === 0) {
                suggestionsDiv.style.display = 'none';
                return;
            }

            // Filter labels that match the current input and aren't already used
            const existingLabels = value.split(',').map(l => l.trim()).filter(l => l);
            const matchingLabels = allLabels.filter(label =>
                label.toLowerCase().includes(currentInput.toLowerCase()) &&
                !existingLabels.includes(label)
            );

            if (matchingLabels.length === 0) {
                suggestionsDiv.style.display = 'none';
                return;
            }

            // Show suggestions
            suggestionsDiv.innerHTML = '';
            matchingLabels.slice(0, 5).forEach(label => {
                const colors = this.getLabelColor(label);
                const suggestion = document.createElement('div');
                suggestion.className = 'label-suggestion';
                suggestion.textContent = label;
                suggestion.style.background = colors.bg;
                suggestion.style.color = colors.text;
                suggestion.style.borderColor = colors.border;

                suggestion.addEventListener('click', () => {
                    const beforeCursor = lastCommaIndex >= 0 ? value.substring(0, lastCommaIndex + 1) : '';
                    const afterCursor = beforeCursor ? ' ' + label : label;
                    input.value = beforeCursor + afterCursor + ', ';
                    input.focus();
                    suggestionsDiv.style.display = 'none';
                });

                suggestionsDiv.appendChild(suggestion);
            });
            suggestionsDiv.style.display = 'block';
        });

        // Hide suggestions when clicking outside
        document.addEventListener('click', (e) => {
            if (!input.contains(e.target) && !suggestionsDiv.contains(e.target)) {
                suggestionsDiv.style.display = 'none';
            }
        });

        // Hide suggestions on blur with a small delay to allow click events to fire
        input.addEventListener('blur', () => {
            setTimeout(() => {
                suggestionsDiv.style.display = 'none';
            }, 200);
        });
    }

    addCard(status, title, description, dueDate, priority, labels) {
        const card = {
            id: Date.now().toString(),
            title,
            description,
            status,
            dueDate: dueDate || null,
            priority: priority || null,
            labels: labels || [],
            createdAt: new Date().toISOString()
        };

        this.cards.push(card);
        this.saveCardsToLocalStorage();
        this.renderCard(card);
        this.updateCardCounts();
        this.updateFilterBar();
    }

    updateCard(cardId, title, description, dueDate, priority, labels) {
        const card = this.cards.find(c => c.id === cardId);
        if (card) {
            card.title = title;
            card.description = description;
            card.dueDate = dueDate || null;
            card.priority = priority || null;
            card.labels = labels || [];
            this.saveCardsToLocalStorage();
            this.renderAllCards();
            this.updateFilterBar();
        }
    }

    deleteCard(cardId) {
        this.cards = this.cards.filter(c => c.id !== cardId);
        this.saveCardsToLocalStorage();
        document.querySelector(`[data-card-id="${cardId}"]`).remove();
        this.updateCardCounts();
        this.updateFilterBar();
    }

    moveCard(cardId, newStatus) {
        const card = this.cards.find(c => c.id === cardId);
        if (card) {
            card.status = newStatus;
            this.saveCardsToLocalStorage();
        }
    }

    renderCard(card) {
        const column = document.getElementById(card.status);
        if (!column) return;

        const cardElement = document.createElement('div');
        cardElement.className = 'card';
        cardElement.draggable = true;
        cardElement.setAttribute('data-card-id', card.id);

        // Add priority class if exists
        if (card.priority) {
            cardElement.classList.add(`priority-${card.priority}`);
        }

        // Check if card should be visible based on active filters
        if (this.activeFilters.length > 0) {
            const cardLabels = card.labels || [];
            const hasMatchingLabel = this.activeFilters.some(filter => cardLabels.includes(filter));
            if (!hasMatchingLabel) {
                cardElement.style.display = 'none';
            }
        }

        const date = new Date(card.createdAt).toLocaleDateString();

        // Build labels HTML
        let labelsHtml = '';
        if (card.labels && card.labels.length > 0) {
            labelsHtml = '<div class="card-labels">' +
                card.labels.map(label => {
                    const colors = this.getLabelColor(label);
                    return `<span class="label" style="background: ${colors.bg}; color: ${colors.text}; border-color: ${colors.border};">${this.escapeHtml(label)}</span>`;
                }).join('') +
                '</div>';
        }

        // Build due date HTML
        let dueDateHtml = '';
        if (card.dueDate) {
            const dueDate = new Date(card.dueDate);
            const today = new Date();
            today.setHours(0, 0, 0, 0);
            const isOverdue = dueDate < today;
            const isToday = dueDate.toDateString() === today.toDateString();

            let dueDateClass = 'card-due-date';
            if (isOverdue) dueDateClass += ' overdue';
            else if (isToday) dueDateClass += ' today';

            dueDateHtml = `<div class="${dueDateClass}">📅 ${dueDate.toLocaleDateString()}</div>`;
        }

        // Build priority badge HTML
        let priorityHtml = '';
        if (card.priority) {
            const priorityIcons = { low: '🟢', medium: '🟡', high: '🔴' };
            priorityHtml = `<span class="priority-badge priority-${card.priority}" title="${card.priority} priority">${priorityIcons[card.priority]}</span>`;
        }

        cardElement.innerHTML = `
            <div class="card-header">
                <div class="card-title">${this.escapeHtml(card.title)}</div>
                <div class="card-actions">
                    ${priorityHtml}
                    <button class="edit-btn" title="Edit">✏️</button>
                    <button class="delete-btn" title="Delete">🗑️</button>
                </div>
            </div>
            ${labelsHtml}
            ${dueDateHtml}
        `;

        // Drag events
        cardElement.addEventListener('dragstart', this.handleDragStart.bind(this));
        cardElement.addEventListener('dragend', this.handleDragEnd.bind(this));

        // Edit and delete buttons
        cardElement.querySelector('.edit-btn').addEventListener('click', () => {
            this.showCardForm(column, card);
        });

        cardElement.querySelector('.delete-btn').addEventListener('click', () => {
            if (confirm('Are you sure you want to delete this card?')) {
                this.deleteCard(card.id);
            }
        });

        const addBtn = column.querySelector('.add-card-btn');
        column.insertBefore(cardElement, addBtn);
    }

    renderAllCards() {
        // Clear all cards
        document.querySelectorAll('.card').forEach(card => card.remove());

        // Group cards by status
        const cardsByStatus = {};
        this.cards.forEach(card => {
            if (!cardsByStatus[card.status]) {
                cardsByStatus[card.status] = [];
            }
            cardsByStatus[card.status].push(card);
        });

        // Sort cards in each column according to saved order
        Object.keys(cardsByStatus).forEach(status => {
            const order = this.cardOrder[status] || [];
            cardsByStatus[status].sort((a, b) => {
                const indexA = order.indexOf(a.id);
                const indexB = order.indexOf(b.id);

                // If both cards are in the order, sort by their position
                if (indexA !== -1 && indexB !== -1) {
                    return indexA - indexB;
                }
                // If only one is in the order, it comes first
                if (indexA !== -1) return -1;
                if (indexB !== -1) return 1;
                // If neither is in the order, maintain their current order
                return 0;
            });
        });

        // Render cards in sorted order
        Object.keys(cardsByStatus).forEach(status => {
            cardsByStatus[status].forEach(card => this.renderCard(card));
        });

        this.updateCardCounts();
    }

    // Card drag and drop handlers
    handleDragStart(e) {
        this.draggedCard = e.target;
        e.target.classList.add('dragging');
        e.dataTransfer.effectAllowed = 'move';
        e.dataTransfer.setData('text/html', e.target.innerHTML);
        e.dataTransfer.setData('cardId', e.target.getAttribute('data-card-id'));
    }

    handleDragEnd(e) {
        e.target.classList.remove('dragging');
        document.querySelectorAll('.column-content').forEach(col => {
            col.classList.remove('drag-over');
        });
        this.draggedCard = null;
    }

    handleCardDragOver(e) {
        if (e.preventDefault) {
            e.preventDefault();
        }
        e.dataTransfer.dropEffect = 'move';

        const column = e.currentTarget;
        column.classList.add('drag-over');

        // Get the element being dragged over (if it's a card)
        const afterElement = this.getDragAfterElement(column, e.clientY);
        const draggingCard = document.querySelector('.dragging');

        if (afterElement == null) {
            const addBtn = column.querySelector('.add-card-btn');
            column.insertBefore(draggingCard, addBtn);
        } else {
            column.insertBefore(draggingCard, afterElement);
        }

        return false;
    }

    handleCardDragLeave(e) {
        // Only remove drag-over if we're leaving the column itself, not just a card within it
        if (e.currentTarget === e.target) {
            e.currentTarget.classList.remove('drag-over');
        }
    }

    handleCardDrop(e) {
        if (e.stopPropagation) {
            e.stopPropagation();
        }
        e.preventDefault();

        const cardId = e.dataTransfer.getData('cardId');
        const column = e.currentTarget;
        const newStatus = column.id;

        // Update card status
        this.moveCard(cardId, newStatus);

        // Save the new order of cards in this column
        this.saveColumnCardOrder(newStatus);

        column.classList.remove('drag-over');
        this.updateCardCounts();

        return false;
    }

    getDragAfterElement(column, y) {
        const draggableElements = [...column.querySelectorAll('.card:not(.dragging)')];

        return draggableElements.reduce((closest, child) => {
            const box = child.getBoundingClientRect();
            const offset = y - box.top - box.height / 2;

            if (offset < 0 && offset > closest.offset) {
                return { offset: offset, element: child };
            } else {
                return closest;
            }
        }, { offset: Number.NEGATIVE_INFINITY }).element;
    }

    saveColumnCardOrder(status) {
        const column = document.getElementById(status);
        if (!column) return;

        const cards = Array.from(column.querySelectorAll('.card'));
        const order = cards.map(card => card.getAttribute('data-card-id'));

        this.cardOrder[status] = order;
        this.saveCardOrderToLocalStorage();
    }

    // Column drag and drop handlers
    handleColumnDragStart(e) {
        this.draggedColumn = e.currentTarget;
        e.currentTarget.classList.add('column-dragging');
        e.dataTransfer.effectAllowed = 'move';
        e.dataTransfer.setData('text/html', e.currentTarget.innerHTML);
    }

    handleColumnDragEnd(e) {
        e.currentTarget.classList.remove('column-dragging');
        document.querySelectorAll('.column').forEach(col => {
            col.classList.remove('column-drag-over');
        });
        this.draggedColumn = null;
    }

    handleColumnDragOver(e) {
        if (e.preventDefault) {
            e.preventDefault();
        }

        const draggingCard = document.querySelector('.card.dragging');
        if (draggingCard) {
            return;
        }

        e.dataTransfer.dropEffect = 'move';

        const targetColumn = e.currentTarget;

        if (targetColumn !== this.draggedColumn && targetColumn.classList.contains('column')) {
            targetColumn.classList.add('column-drag-over');
        }

        return false;
    }

    handleColumnDrop(e) {
        if (e.stopPropagation) {
            e.stopPropagation();
        }
        e.preventDefault();

        const draggingCard = document.querySelector('.card.dragging');
        if (draggingCard) {
            return;
        }

        const targetColumn = e.currentTarget;

        if (targetColumn !== this.draggedColumn && this.draggedColumn && targetColumn.classList.contains('column')) {
            const board = document.getElementById('kanbanBoard');
            const allColumns = Array.from(board.querySelectorAll('.column, .add-column-container'));

            const draggedIndex = allColumns.indexOf(this.draggedColumn);
            const targetIndex = allColumns.indexOf(targetColumn);

            if (draggedIndex < targetIndex) {
                targetColumn.after(this.draggedColumn);
            } else {
                targetColumn.before(this.draggedColumn);
            }

            this.saveColumnOrder();
        }

        targetColumn.classList.remove('column-drag-over');

        return false;
    }

    updateCardCounts() {
        document.querySelectorAll('.column').forEach(column => {
            const status = column.getAttribute('data-status');
            const count = this.cards.filter(c => c.status === status).length;
            column.querySelector('.card-count').textContent = count;
        });
    }

    saveCardsToLocalStorage() {
        localStorage.setItem(`kanbanCards_${this.currentBoardId}`, JSON.stringify(this.cards));
    }

    loadCardsFromLocalStorage() {
        const data = localStorage.getItem(`kanbanCards_${this.currentBoardId}`);
        return data ? JSON.parse(data) : [];
    }

    saveColumnsToLocalStorage() {
        localStorage.setItem(`kanbanColumns_${this.currentBoardId}`, JSON.stringify(this.columns));
    }

    loadColumnsFromLocalStorage() {
        const data = localStorage.getItem(`kanbanColumns_${this.currentBoardId}`);
        return data ? JSON.parse(data) : [];
    }

    saveColumnOrder() {
        const board = document.getElementById('kanbanBoard');
        const columns = Array.from(board.querySelectorAll('.column'));
        const order = columns.map(col => col.getAttribute('data-status'));
        localStorage.setItem(`kanbanColumnOrder_${this.currentBoardId}`, JSON.stringify(order));
    }

    loadColumnOrderFromLocalStorage() {
        const data = localStorage.getItem(`kanbanColumnOrder_${this.currentBoardId}`);
        return data ? JSON.parse(data) : ['todo', 'in-progress', 'done'];
    }

    saveBoardTitle() {
        const titleElement = document.getElementById('boardTitle');
        const title = titleElement.textContent.trim();

        if (title) {
            this.boardTitle = title;
            localStorage.setItem(`kanbanBoardTitle_${this.currentBoardId}`, title);
            document.title = title;
            this.saveBoard(this.currentBoardId, title);
        }
    }

    loadBoardTitleFromLocalStorage() {
        // First try to get the title from board-specific storage
        let title = localStorage.getItem(`kanbanBoardTitle_${this.currentBoardId}`);

        // If not found, try to get it from the boards list
        if (!title) {
            const boards = this.getAllBoards();
            const currentBoard = boards.find(b => b.id === this.currentBoardId);
            if (currentBoard) {
                title = currentBoard.name;
                // Save it to board-specific storage for faster access next time
                localStorage.setItem(`kanbanBoardTitle_${this.currentBoardId}`, title);
            }
        }

        return title || 'Personal Kanban Board';
    }

    loadBoardTitle() {
        const titleElement = document.getElementById('boardTitle');
        if (this.boardTitle) {
            titleElement.textContent = this.boardTitle;
            document.title = this.boardTitle;
        }
    }

    loadLabelColorsFromLocalStorage() {
        const data = localStorage.getItem(`kanbanLabelColors_${this.currentBoardId}`);
        return data ? JSON.parse(data) : {};
    }

    saveLabelColorsToLocalStorage() {
        localStorage.setItem(`kanbanLabelColors_${this.currentBoardId}`, JSON.stringify(this.labelColors));
    }

    loadStandaloneLabelsFromLocalStorage() {
        const data = localStorage.getItem(`kanbanStandaloneLabels_${this.currentBoardId}`);
        return data ? JSON.parse(data) : [];
    }

    saveStandaloneLabelsToLocalStorage() {
        localStorage.setItem(`kanbanStandaloneLabels_${this.currentBoardId}`, JSON.stringify(this.standaloneLabels));
    }

    loadArchivedCardsFromLocalStorage() {
        const data = localStorage.getItem(`kanbanArchivedCards_${this.currentBoardId}`);
        return data ? JSON.parse(data) : [];
    }

    saveArchivedCardsToLocalStorage() {
        localStorage.setItem(`kanbanArchivedCards_${this.currentBoardId}`, JSON.stringify(this.archivedCards));
    }

    loadCardOrderFromLocalStorage() {
        const data = localStorage.getItem(`kanbanCardOrder_${this.currentBoardId}`);
        return data ? JSON.parse(data) : {};
    }

    saveCardOrderToLocalStorage() {
        localStorage.setItem(`kanbanCardOrder_${this.currentBoardId}`, JSON.stringify(this.cardOrder));
    }

    getCurrentBoardId() {
        const currentId = localStorage.getItem('currentBoardId');
        if (!currentId) {
            // Create default board if none exists
            const defaultBoardId = 'board_' + Date.now();
            localStorage.setItem('currentBoardId', defaultBoardId);
            this.saveBoard(defaultBoardId, 'Personal Kanban Board');
            return defaultBoardId;
        }
        return currentId;
    }

    getAllBoards() {
        const boardsData = localStorage.getItem('kanbanBoards');
        return boardsData ? JSON.parse(boardsData) : [];
    }

    saveBoard(boardId, boardName) {
        const boards = this.getAllBoards();
        const existingIndex = boards.findIndex(b => b.id === boardId);

        const boardData = {
            id: boardId,
            name: boardName,
            createdAt: existingIndex >= 0 ? boards[existingIndex].createdAt : new Date().toISOString(),
            updatedAt: new Date().toISOString()
        };

        if (existingIndex >= 0) {
            boards[existingIndex] = boardData;
        } else {
            boards.push(boardData);
        }

        localStorage.setItem('kanbanBoards', JSON.stringify(boards));
    }

    deleteBoard(boardId) {
        // Don't allow deleting the last board
        const boards = this.getAllBoards();
        if (boards.length <= 1) {
            alert('Cannot delete the last board.');
            return;
        }

        if (confirm('Are you sure you want to delete this board? All data will be permanently lost.')) {
            // Remove from boards list
            const filteredBoards = boards.filter(b => b.id !== boardId);
            localStorage.setItem('kanbanBoards', JSON.stringify(filteredBoards));

            // Remove board data
            localStorage.removeItem(`kanbanCards_${boardId}`);
            localStorage.removeItem(`kanbanColumns_${boardId}`);
            localStorage.removeItem(`kanbanColumnOrder_${boardId}`);
            localStorage.removeItem(`kanbanBoardTitle_${boardId}`);
            localStorage.removeItem(`kanbanLabelColors_${boardId}`);
            localStorage.removeItem(`kanbanStandaloneLabels_${boardId}`);
            localStorage.removeItem(`kanbanArchivedCards_${boardId}`);

            // If deleting current board, switch to another
            if (boardId === this.currentBoardId) {
                this.switchBoard(filteredBoards[0].id);
            } else {
                this.renderBoardsList();
            }
        }
    }

    switchBoard(boardId) {
        // Save current board name before switching
        this.saveBoard(this.currentBoardId, this.boardTitle);

        // Switch to new board
        localStorage.setItem('currentBoardId', boardId);

        // Reload the page to load the new board
        window.location.reload();
    }

    createNewBoard() {
        const nameInput = document.getElementById('newBoardName');
        const name = nameInput.value.trim();

        if (!name) {
            alert('Please enter a board name.');
            return;
        }

        const newBoardId = 'board_' + Date.now();

        // Save board metadata
        this.saveBoard(newBoardId, name);

        // Also save the title to board-specific storage
        localStorage.setItem(`kanbanBoardTitle_${newBoardId}`, name);

        // Switch to the new board
        this.switchBoard(newBoardId);
    }

    showBoardManager() {
        this.renderBoardsList();
        document.getElementById('boardManagerModal').style.display = 'flex';
        document.getElementById('newBoardName').value = '';
    }

    hideBoardManager() {
        document.getElementById('boardManagerModal').style.display = 'none';
    }

    renderBoardsList() {
        const boards = this.getAllBoards();
        const boardsList = document.getElementById('boardsList');

        if (boards.length === 0) {
            boardsList.innerHTML = '<p style="color: #a0aec0;">No boards found.</p>';
            return;
        }

        boardsList.innerHTML = '';
        boards.forEach(board => {
            const boardItem = document.createElement('div');
            boardItem.className = 'board-item';
            if (board.id === this.currentBoardId) {
                boardItem.classList.add('active');
            }

            const updatedDate = new Date(board.updatedAt).toLocaleDateString();

            boardItem.innerHTML = `
                <div class="board-item-info">
                    <div class="board-item-name">${this.escapeHtml(board.name)}</div>
                    <div class="board-item-meta">Last updated: ${updatedDate}</div>
                </div>
                <div class="board-item-actions">
                    ${board.id !== this.currentBoardId ? `<button class="board-item-btn switch" data-board-id="${board.id}">Switch</button>` : '<span style="color: #667eea; font-weight: 600; font-size: 13px;">Active</span>'}
                    ${boards.length > 1 ? `<button class="board-item-btn delete" data-board-id="${board.id}">Delete</button>` : ''}
                </div>
            `;

            // Add event listeners
            const switchBtn = boardItem.querySelector('.switch');
            if (switchBtn) {
                switchBtn.addEventListener('click', () => {
                    this.switchBoard(board.id);
                });
            }

            const deleteBtn = boardItem.querySelector('.delete');
            if (deleteBtn) {
                deleteBtn.addEventListener('click', () => {
                    this.deleteBoard(board.id);
                });
            }

            boardsList.appendChild(boardItem);
        });
    }

    getLabelColor(label) {
        if (!this.labelColors[label]) {
            this.labelColors[label] = this.generateRandomColor();
            this.saveLabelColorsToLocalStorage();
        }
        return this.labelColors[label];
    }

    generateRandomColor() {
        const colors = [
            { bg: '#fce4ec', border: '#f8bbd0', text: '#c2185b' }, // Pink
            { bg: '#f3e5f5', border: '#e1bee7', text: '#7b1fa2' }, // Purple
            { bg: '#e8eaf6', border: '#c5cae9', text: '#3f51b5' }, // Indigo
            { bg: '#e3f2fd', border: '#bbdefb', text: '#1976d2' }, // Blue
            { bg: '#e0f2f1', border: '#b2dfdb', text: '#00796b' }, // Teal
            { bg: '#e8f5e9', border: '#c8e6c9', text: '#388e3c' }, // Green
            { bg: '#fff3e0', border: '#ffe0b2', text: '#f57c00' }, // Orange
            { bg: '#fbe9e7', border: '#ffccbc', text: '#d84315' }, // Deep Orange
            { bg: '#efebe9', border: '#d7ccc8', text: '#5d4037' }, // Brown
            { bg: '#eceff1', border: '#cfd8dc', text: '#455a64' }, // Blue Grey
            { bg: '#fff9c4', border: '#fff59d', text: '#f9a825' }, // Yellow
            { bg: '#f1f8e9', border: '#dcedc8', text: '#689f38' }, // Light Green
        ];
        return colors[Math.floor(Math.random() * colors.length)];
    }

    applyColumnOrder() {
        const board = document.getElementById('kanbanBoard');
        const addColumnContainer = board.querySelector('.add-column-container');
        const columnsMap = {};

        // Create a map of all columns by their status
        board.querySelectorAll('.column').forEach(col => {
            const status = col.getAttribute('data-status');
            columnsMap[status] = col;
        });

        // Reorder columns according to saved order
        this.columnOrder.forEach(status => {
            if (columnsMap[status]) {
                board.insertBefore(columnsMap[status], addColumnContainer);
            }
        });
    }

    exportBoard() {
        const data = {
            cards: this.cards,
            columns: this.columns,
            columnOrder: this.columnOrder,
            boardTitle: this.boardTitle,
            labelColors: this.labelColors,
            standaloneLabels: this.standaloneLabels,
            archivedCards: this.archivedCards,
            cardOrder: this.cardOrder,
            exportDate: new Date().toISOString()
        };
        const dataStr = JSON.stringify(data, null, 2);
        const dataBlob = new Blob([dataStr], { type: 'application/json' });
        const url = URL.createObjectURL(dataBlob);
        const link = document.createElement('a');
        link.href = url;
        link.download = `kanban-board-${new Date().toISOString().split('T')[0]}.json`;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        URL.revokeObjectURL(url);
    }

    exportAllBoards() {
        const boards = this.getAllBoards();

        if (boards.length === 0) {
            alert('No boards to export.');
            return;
        }

        // Save current board before exporting
        this.saveBoard(this.currentBoardId, this.boardTitle);

        const allBoardsData = {
            version: '1.0',
            exportDate: new Date().toISOString(),
            boardCount: boards.length,
            boards: []
        };

        // Collect data for each board
        boards.forEach(board => {
            const boardData = {
                id: board.id,
                name: board.name,
                createdAt: board.createdAt,
                updatedAt: board.updatedAt,
                cards: JSON.parse(localStorage.getItem(`kanbanCards_${board.id}`) || '[]'),
                columns: JSON.parse(localStorage.getItem(`kanbanColumns_${board.id}`) || '[]'),
                columnOrder: JSON.parse(localStorage.getItem(`kanbanColumnOrder_${board.id}`) || '["todo", "in-progress", "done"]'),
                boardTitle: localStorage.getItem(`kanbanBoardTitle_${board.id}`) || board.name,
                labelColors: JSON.parse(localStorage.getItem(`kanbanLabelColors_${board.id}`) || '{}'),
                standaloneLabels: JSON.parse(localStorage.getItem(`kanbanStandaloneLabels_${board.id}`) || '[]'),
                archivedCards: JSON.parse(localStorage.getItem(`kanbanArchivedCards_${board.id}`) || '[]'),
                cardOrder: JSON.parse(localStorage.getItem(`kanbanCardOrder_${board.id}`) || '{}')
            };
            allBoardsData.boards.push(boardData);
        });

        const dataStr = JSON.stringify(allBoardsData, null, 2);
        const dataBlob = new Blob([dataStr], { type: 'application/json' });
        const url = URL.createObjectURL(dataBlob);
        const link = document.createElement('a');
        link.href = url;
        link.download = `kanban-all-boards-${new Date().toISOString().split('T')[0]}.json`;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        URL.revokeObjectURL(url);
    }

    importBoard(file) {
        if (!file) return;

        const reader = new FileReader();
        reader.onload = (e) => {
            try {
                const imported = JSON.parse(e.target.result);

                // Support both old format (just cards array) and new format (object with cards and columns)
                if (Array.isArray(imported)) {
                    // Old format - just cards
                    if (confirm('This will replace your current cards. Continue?')) {
                        this.cards = imported;
                        this.saveCardsToLocalStorage();
                        this.renderAllCards();
                    }
                } else if (imported.cards) {
                    // New format - cards and columns (and optionally column order, board title, label colors, standalone labels, and archived cards)
                    if (confirm('This will replace your current board. Continue?')) {
                        this.cards = imported.cards;
                        this.columns = imported.columns || [];
                        this.columnOrder = imported.columnOrder || this.loadColumnOrderFromLocalStorage();
                        this.boardTitle = imported.boardTitle || 'Personal Kanban Board';
                        this.labelColors = imported.labelColors || {};
                        this.standaloneLabels = imported.standaloneLabels || [];
                        this.archivedCards = imported.archivedCards || [];
                        this.cardOrder = imported.cardOrder || {};

                        this.saveCardsToLocalStorage();
                        this.saveColumnsToLocalStorage();
                        localStorage.setItem(`kanbanColumnOrder_${this.currentBoardId}`, JSON.stringify(this.columnOrder));
                        localStorage.setItem(`kanbanBoardTitle_${this.currentBoardId}`, this.boardTitle);
                        this.saveLabelColorsToLocalStorage();
                        this.saveStandaloneLabelsToLocalStorage();
                        this.saveArchivedCardsToLocalStorage();
                        this.saveCardOrderToLocalStorage();

                        this.renderColumns();
                        this.applyColumnOrder();
                        this.renderAllCards();
                        this.loadBoardTitle();
                        this.updateFilterBar();
                        this.setupDynamicEventListeners();
                    }
                } else {
                    alert('Invalid file format');
                }
            } catch (error) {
                alert('Error reading file: ' + error.message);
            }
        };
        reader.readAsText(file);

        // Reset the file input
        document.getElementById('importFile').value = '';
    }

    importAllBoards(file) {
        if (!file) return;

        const reader = new FileReader();
        reader.onload = (e) => {
            try {
                const imported = JSON.parse(e.target.result);

                // Validate the import file
                if (!imported.boards || !Array.isArray(imported.boards)) {
                    alert('Invalid all-boards export file format.');
                    return;
                }

                const message = `Import ${imported.boardCount} board(s)?\n\nThis will add these boards to your existing boards. Boards with the same ID will be replaced.`;

                if (confirm(message)) {
                    // Import each board
                    imported.boards.forEach(boardData => {
                        // Save board metadata
                        this.saveBoard(boardData.id, boardData.name);

                        // Save all board data
                        localStorage.setItem(`kanbanCards_${boardData.id}`, JSON.stringify(boardData.cards));
                        localStorage.setItem(`kanbanColumns_${boardData.id}`, JSON.stringify(boardData.columns));
                        localStorage.setItem(`kanbanColumnOrder_${boardData.id}`, JSON.stringify(boardData.columnOrder));
                        localStorage.setItem(`kanbanBoardTitle_${boardData.id}`, boardData.boardTitle);
                        localStorage.setItem(`kanbanLabelColors_${boardData.id}`, JSON.stringify(boardData.labelColors));
                        localStorage.setItem(`kanbanStandaloneLabels_${boardData.id}`, JSON.stringify(boardData.standaloneLabels));
                        localStorage.setItem(`kanbanArchivedCards_${boardData.id}`, JSON.stringify(boardData.archivedCards || []));
                        localStorage.setItem(`kanbanCardOrder_${boardData.id}`, JSON.stringify(boardData.cardOrder || {}));
                    });

                    alert(`Successfully imported ${imported.boards.length} board(s)!`);

                    // Reload the page to reflect changes
                    window.location.reload();
                }
            } catch (error) {
                alert('Error reading file: ' + error.message);
            }
        };
        reader.readAsText(file);

        // Reset the file input
        document.getElementById('importAllFile').value = '';
    }

    renderColumns() {
        // Only render custom columns (default columns are in HTML)
        const board = document.getElementById('kanbanBoard');
        const addColumnContainer = board.querySelector('.add-column-container');

        // Remove existing custom columns
        document.querySelectorAll('.column[data-default="false"]').forEach(col => col.remove());

        // Render custom columns before the add column container
        this.columns.forEach(column => {
            const columnElement = this.createColumnElement(column);
            board.insertBefore(columnElement, addColumnContainer);
        });
    }

    createColumnElement(column) {
        const columnElement = document.createElement('div');
        columnElement.className = 'column';
        columnElement.setAttribute('data-status', column.id);
        columnElement.setAttribute('data-default', 'false');

        columnElement.innerHTML = `
            <div class="column-header">
                <h2>${this.escapeHtml(column.name)}</h2>
                <div class="column-header-right">
                    <span class="card-count">0</span>
                    <button class="archive-column-btn" title="Archive All Cards">📦</button>
                    <button class="delete-column-btn" title="Delete Column">🗑️</button>
                </div>
            </div>
            <div class="column-content" id="${column.id}">
                <button class="add-card-btn">+ Add Card</button>
            </div>
        `;

        return columnElement;
    }

    showColumnForm() {
        // Remove any existing forms
        document.querySelectorAll('.column-form').forEach(form => form.remove());

        const addColumnContainer = document.querySelector('.add-column-container');
        const form = document.createElement('div');
        form.className = 'column-form';
        form.innerHTML = `
            <input type="text" placeholder="Column Name (e.g., Sandbox)" class="column-name-input" required>
            <div class="column-form-actions">
                <button class="save-card-btn">Create Column</button>
                <button class="cancel-card-btn">Cancel</button>
            </div>
        `;

        addColumnContainer.innerHTML = '';
        addColumnContainer.appendChild(form);

        const nameInput = form.querySelector('.column-name-input');
        nameInput.focus();

        form.querySelector('.save-card-btn').addEventListener('click', () => {
            const name = nameInput.value.trim();
            if (name) {
                this.addColumn(name);
                this.resetAddColumnButton();
            }
        });

        form.querySelector('.cancel-card-btn').addEventListener('click', () => {
            this.resetAddColumnButton();
        });

        nameInput.addEventListener('keypress', (e) => {
            if (e.key === 'Enter') {
                e.preventDefault();
                form.querySelector('.save-card-btn').click();
            }
        });
    }

    resetAddColumnButton() {
        const addColumnContainer = document.querySelector('.add-column-container');
        addColumnContainer.innerHTML = '<button id="addColumnBtn" class="add-column-btn">+ Add Column</button>';
        document.getElementById('addColumnBtn').addEventListener('click', () => {
            this.showColumnForm();
        });
    }

    addColumn(name) {
        const column = {
            id: 'col-' + Date.now(),
            name: name
        };

        this.columns.push(column);
        this.saveColumnsToLocalStorage();

        const board = document.getElementById('kanbanBoard');
        const addColumnContainer = board.querySelector('.add-column-container');
        const columnElement = this.createColumnElement(column);
        board.insertBefore(columnElement, addColumnContainer);

        this.setupDynamicEventListeners();
        this.updateCardCounts();
    }

    editColumnName(columnElement) {
        const status = columnElement.getAttribute('data-status');
        const column = this.columns.find(c => c.id === status);
        if (!column) return;

        const h2 = columnElement.querySelector('h2');
        const oldName = h2.textContent;

        const input = document.createElement('input');
        input.type = 'text';
        input.value = oldName;
        input.className = 'column-name-input';
        input.style.cssText = 'font-size: 20px; font-weight: bold; border: 2px solid #667eea; border-radius: 4px; padding: 4px 8px;';

        h2.replaceWith(input);
        input.focus();
        input.select();

        const save = () => {
            const newName = input.value.trim();
            if (newName && newName !== oldName) {
                column.name = newName;
                this.saveColumnsToLocalStorage();
            }
            const newH2 = document.createElement('h2');
            newH2.textContent = column.name;
            input.replaceWith(newH2);
            this.setupDynamicEventListeners();
        };

        input.addEventListener('blur', save);
        input.addEventListener('keypress', (e) => {
            if (e.key === 'Enter') {
                e.preventDefault();
                save();
            }
        });
    }

    archiveColumnCards(status) {
        const cardsInColumn = this.cards.filter(c => c.status === status);

        if (cardsInColumn.length === 0) {
            alert('No cards to archive in this column.');
            return;
        }

        const columnName = this.getColumnName(status);
        const message = `Archive all ${cardsInColumn.length} card(s) from "${columnName}"?`;

        if (confirm(message)) {
            // Add archived timestamp to each card
            const archivedCards = cardsInColumn.map(card => ({
                ...card,
                archivedAt: new Date().toISOString(),
                archivedFrom: status
            }));

            // Add to archived cards
            this.archivedCards.push(...archivedCards);
            this.saveArchivedCardsToLocalStorage();

            // Remove from active cards
            this.cards = this.cards.filter(c => c.status !== status);
            this.saveCardsToLocalStorage();

            // Re-render
            this.renderAllCards();
            this.updateFilterBar();
        }
    }

    getColumnName(status) {
        // Check if it's a custom column
        const customColumn = this.columns.find(c => c.id === status);
        if (customColumn) {
            return customColumn.name;
        }

        // Return default column names
        const defaultNames = {
            'todo': 'To Do',
            'in-progress': 'In Progress',
            'done': 'Done'
        };
        return defaultNames[status] || status;
    }

    deleteColumn(status) {
        const column = this.columns.find(c => c.id === status);
        if (!column) return;

        const cardsInColumn = this.cards.filter(c => c.status === status);

        let message = `Are you sure you want to delete the "${column.name}" column?`;
        if (cardsInColumn.length > 0) {
            message += `\n\nThis column contains ${cardsInColumn.length} card(s). These cards will also be deleted.`;
        }

        if (confirm(message)) {
            // Remove cards in this column
            this.cards = this.cards.filter(c => c.status !== status);
            this.saveCardsToLocalStorage();

            // Remove column
            this.columns = this.columns.filter(c => c.id !== status);
            this.saveColumnsToLocalStorage();

            // Remove from DOM
            document.querySelector(`[data-status="${status}"]`).remove();
            this.updateCardCounts();
        }
    }

    escapeHtml(text) {
        const div = document.createElement('div');
        div.textContent = text;
        return div.innerHTML;
    }

    getAllLabels() {
        const labelsSet = new Set();

        // Add labels from cards
        this.cards.forEach(card => {
            if (card.labels && Array.isArray(card.labels)) {
                card.labels.forEach(label => labelsSet.add(label));
            }
        });

        // Add standalone labels
        this.standaloneLabels.forEach(label => labelsSet.add(label));

        return Array.from(labelsSet).sort();
    }

    showAddLabelPrompt() {
        const labelName = prompt('Enter new label name:');
        if (labelName && labelName.trim()) {
            const trimmedLabel = labelName.trim();
            const allLabels = this.getAllLabels();

            // Check if label already exists
            if (allLabels.includes(trimmedLabel)) {
                alert('This label already exists!');
                return;
            }

            // Add to standalone labels
            this.standaloneLabels.push(trimmedLabel);
            this.saveStandaloneLabelsToLocalStorage();

            // Assign color to the new label
            this.getLabelColor(trimmedLabel);

            // Update the filter bar to show the new label
            this.updateFilterBar();
        }
    }

    deleteLabel(label) {
        if (confirm(`Are you sure you want to delete the label "${label}"?\n\nThis will remove it from all cards.`)) {
            // Remove from standalone labels
            this.standaloneLabels = this.standaloneLabels.filter(l => l !== label);
            this.saveStandaloneLabelsToLocalStorage();

            // Remove from all cards
            this.cards.forEach(card => {
                if (card.labels && Array.isArray(card.labels)) {
                    card.labels = card.labels.filter(l => l !== label);
                }
            });
            this.saveCardsToLocalStorage();

            // Remove from label colors
            delete this.labelColors[label];
            this.saveLabelColorsToLocalStorage();

            // Remove from active filters if present
            this.activeFilters = this.activeFilters.filter(l => l !== label);

            // Re-render
            this.renderAllCards();
            this.updateFilterBar();
            this.applyFilters();
        }
    }

    updateFilterBar() {
        const filterTags = document.getElementById('filterTags');
        const allLabels = this.getAllLabels();

        if (allLabels.length === 0) {
            filterTags.innerHTML = '<span style="color: #a0aec0; font-size: 13px;">No labels yet</span>';
            return;
        }

        filterTags.innerHTML = '';
        allLabels.forEach(label => {
            const tagContainer = document.createElement('div');
            tagContainer.className = 'filter-tag-container';

            const tag = document.createElement('div');
            tag.className = 'filter-tag';
            tag.textContent = label;

            // Apply label colors
            const colors = this.getLabelColor(label);
            if (!this.activeFilters.includes(label)) {
                tag.style.background = colors.bg;
                tag.style.color = colors.text;
                tag.style.borderColor = colors.border;
            } else {
                // Active state - keep the active styling from CSS but use the label's text color for consistency
                tag.classList.add('active');
            }

            tag.addEventListener('click', () => {
                this.toggleFilter(label);
            });

            const deleteBtn = document.createElement('button');
            deleteBtn.className = 'delete-label-btn';
            deleteBtn.innerHTML = '×';
            deleteBtn.title = 'Delete label';
            deleteBtn.addEventListener('click', (e) => {
                e.stopPropagation();
                this.deleteLabel(label);
            });

            tagContainer.appendChild(tag);
            tagContainer.appendChild(deleteBtn);
            filterTags.appendChild(tagContainer);
        });
    }

    toggleFilter(label) {
        const index = this.activeFilters.indexOf(label);

        if (index > -1) {
            // Remove filter
            this.activeFilters.splice(index, 1);
        } else {
            // Add filter
            this.activeFilters.push(label);
        }

        this.applyFilters();
        this.updateFilterBar();
        this.updateClearFilterButton();
    }

    clearFilters() {
        this.activeFilters = [];
        this.applyFilters();
        this.updateFilterBar();
        this.updateClearFilterButton();
    }

    applyFilters() {
        document.querySelectorAll('.card').forEach(cardElement => {
            const cardId = cardElement.getAttribute('data-card-id');
            const card = this.cards.find(c => c.id === cardId);

            if (!card) return;

            if (this.activeFilters.length === 0) {
                // No filters active, show all cards
                cardElement.style.display = '';
            } else {
                // Check if card has any of the active filter labels
                const cardLabels = card.labels || [];
                const hasMatchingLabel = this.activeFilters.some(filter => cardLabels.includes(filter));

                if (hasMatchingLabel) {
                    cardElement.style.display = '';
                } else {
                    cardElement.style.display = 'none';
                }
            }
        });

        this.updateCardCounts();
    }

    updateClearFilterButton() {
        const clearFilterBtn = document.getElementById('clearFilterBtn');
        if (this.activeFilters.length > 0) {
            clearFilterBtn.style.display = 'block';
        } else {
            clearFilterBtn.style.display = 'none';
        }
    }
}

// Initialize the Kanban board when the page loads
document.addEventListener('DOMContentLoaded', () => {
    new KanbanBoard();
});
