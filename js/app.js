let selectedClothingIds = [];
let currentViewingClothing = null;
let pendingImportData = [];

function showToast(message, type = 'info') {
    const toast = document.getElementById('toast');
    toast.className = `toast ${type}`;
    toast.textContent = message;
    toast.classList.add('show');
    
    setTimeout(() => {
        toast.classList.remove('show');
    }, 3000);
}

function showModal(modalId) {
    const modal = document.getElementById(modalId);
    if (modal) {
        modal.classList.add('active');
    }
}

function hideModal(modalId) {
    const modal = document.getElementById(modalId);
    if (modal) {
        modal.classList.remove('active');
    }
}

function switchView(viewName) {
    document.querySelectorAll('.view').forEach(view => {
        view.classList.remove('active');
    });
    
    const targetView = document.getElementById(`view-${viewName}`);
    if (targetView) {
        targetView.classList.add('active');
    }
    
    document.querySelectorAll('.nav-item').forEach(item => {
        item.classList.remove('active');
        if (item.dataset.view === viewName) {
            item.classList.add('active');
        }
    });
    
    const titles = {
        dashboard: '首页仪表板',
        receive: '收衣登记',
        kanban: '状态流转',
        query: '客户查询',
        report: '报表中心'
    };
    document.getElementById('page-title').textContent = titles[viewName] || '';
    
    refreshView(viewName);
}

function refreshView(viewName) {
    switch (viewName) {
        case 'dashboard':
            renderDashboard();
            break;
        case 'kanban':
            renderKanban();
            break;
        case 'report':
            const reportDate = document.getElementById('report-date').value;
            const report = ReportManager.generateDailyReport(reportDate);
            ReportManager.renderReport(report);
            break;
    }
}

function updateDateTime() {
    const now = new Date();
    const options = {
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        weekday: 'short',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit'
    };
    document.getElementById('current-datetime').textContent = now.toLocaleString('zh-CN', options);
}

function renderClothingCard(clothing, showCheckbox = false) {
    const isOverdue = OverdueManager.isOverdue(clothing);
    const overdueDays = OverdueManager.getOverdueDays(clothing.pickupDate);
    const statusInfo = StateManager.getStatusInfo(clothing.status);
    
    return `
        <div class="clothing-card ${isOverdue ? 'overdue' : ''}" 
             data-id="${clothing.id}" 
             data-status="${clothing.status}"
             draggable="true">
            ${showCheckbox ? `<input type="checkbox" class="card-checkbox" data-id="${clothing.id}">` : ''}
            <div class="card-pickup-code">${clothing.pickupCode}</div>
            <div class="card-type">${clothing.type} · ${clothing.color}</div>
            <div class="card-meta">
                <span><i class="fas fa-layer-group"></i> ${clothing.quantity}件</span>
                <span><i class="fas fa-phone"></i> ${clothing.customerPhone.slice(-4)}</span>
                <span style="color: ${statusInfo.color};"><i class="fas ${statusInfo.icon}"></i> ${statusInfo.label}</span>
            </div>
            ${isOverdue ? `<span class="card-overdue-badge">逾期${overdueDays}天</span>` : ''}
        </div>
    `;
}

function renderDashboard() {
    const stats = ReportManager.getStatistics();
    
    document.getElementById('stat-today-received').textContent = stats.todayReceived;
    document.getElementById('stat-today-picked').textContent = stats.todayPicked;
    document.getElementById('stat-today-amount').textContent = `¥${stats.todayAmount.toFixed(0)}`;
    document.getElementById('stat-today-paid').textContent = `¥${stats.todayPaid.toFixed(0)}`;
    
    const statuses = ['received', 'washing', 'ironing', 'checking', 'ready'];
    statuses.forEach(status => {
        const count = Storage.getClothingByStatus(status).length;
        document.getElementById(`count-${status}`).textContent = count;
        
        const clothes = Storage.getClothingByStatus(status).slice(0, 3);
        const container = document.getElementById(`cards-${status}`);
        if (clothes.length > 0) {
            container.innerHTML = clothes.map(c => renderClothingCard(c)).join('');
        } else {
            container.innerHTML = `<div style="text-align: center; color: var(--text-light); padding: 20px; font-size: 12px;">暂无衣物</div>`;
        }
    });
    
    renderOverdueAlert();
}

function renderOverdueAlert() {
    const overdueClothes = OverdueManager.getOverdueClothes();
    const alertEl = document.getElementById('overdue-alert');
    
    if (overdueClothes.length === 0) {
        alertEl.style.display = 'none';
        return;
    }
    
    alertEl.style.display = 'block';
    document.getElementById('overdue-count').textContent = overdueClothes.length;
    
    const listEl = document.getElementById('overdue-list');
    listEl.innerHTML = overdueClothes.slice(0, 6).map(c => `
        <div class="overdue-item">
            <div class="overdue-item-info">
                <div class="overdue-item-code">${c.pickupCode} - ${c.type}</div>
                <div class="overdue-item-detail">${c.customerPhone} · 约${c.pickupDate}取</div>
            </div>
            <span class="overdue-days">逾期${c.overdueDays}天</span>
        </div>
    `).join('');
    
    if (overdueClothes.length > 6) {
        listEl.innerHTML += `<div style="grid-column: 1/-1; text-align: center; color: var(--danger-color); font-size: 13px;">
            还有 ${overdueClothes.length - 6} 件逾期衣物...
        </div>`;
    }
}

function renderKanban() {
    const statuses = ['received', 'washing', 'ironing', 'checking', 'ready'];
    
    statuses.forEach(status => {
        const clothes = Storage.getClothingByStatus(status);
        document.getElementById(`kanban-count-${status}`).textContent = clothes.length;
        
        const container = document.getElementById(`kanban-cards-${status}`);
        if (clothes.length > 0) {
            container.innerHTML = clothes.map(c => renderClothingCard(c, true)).join('');
        } else {
            container.innerHTML = `<div style="text-align: center; color: var(--text-light); padding: 40px 20px; font-size: 13px;">
                <i class="fas fa-inbox" style="font-size: 32px; margin-bottom: 8px; display: block;"></i>
                暂无衣物
            </div>`;
        }
    });
    
    DragManager.refresh('#kanban-columns');
    bindCardEvents();
    updateSelectedCount();
}

function bindCardEvents() {
    document.querySelectorAll('#kanban-columns .clothing-card').forEach(card => {
        card.addEventListener('click', function(e) {
            if (e.target.classList.contains('card-checkbox')) return;
            
            const id = this.dataset.id;
            const clothing = Storage.getClothingById(id);
            if (clothing) {
                showClothingDetail(clothing);
            }
        });
    });
    
    document.querySelectorAll('.card-checkbox').forEach(checkbox => {
        checkbox.addEventListener('change', function() {
            const id = this.dataset.id;
            if (this.checked) {
                if (!selectedClothingIds.includes(id)) {
                    selectedClothingIds.push(id);
                }
            } else {
                selectedClothingIds = selectedClothingIds.filter(i => i !== id);
            }
            updateSelectedCount();
        });
    });
}

function updateSelectedCount() {
    document.getElementById('selected-count').textContent = `已选择 ${selectedClothingIds.length} 件`;
}

function showClothingDetail(clothing) {
    currentViewingClothing = clothing;
    
    const logs = Storage.getLogsByClothingId(clothing.id);
    const isOverdue = OverdueManager.isOverdue(clothing);
    const overdueDays = OverdueManager.getOverdueDays(clothing.pickupDate);
    const nextStatus = StateManager.getNextStatus(clothing.status);
    
    const detailHTML = `
        <div class="detail-info">
            <div class="detail-item">
                <div class="detail-label">取衣码</div>
                <div class="detail-value">${clothing.pickupCode}</div>
            </div>
            <div class="detail-item">
                <div class="detail-label">当前状态</div>
                <div class="detail-value">
                    <span class="status-badge ${clothing.status}">
                        ${StateManager.getStatusLabel(clothing.status)}
                    </span>
                </div>
            </div>
            <div class="detail-item">
                <div class="detail-label">衣物类型</div>
                <div class="detail-value">${clothing.type}</div>
            </div>
            <div class="detail-item">
                <div class="detail-label">颜色</div>
                <div class="detail-value">${clothing.color}</div>
            </div>
            <div class="detail-item">
                <div class="detail-label">数量</div>
                <div class="detail-value">${clothing.quantity} 件</div>
            </div>
            <div class="detail-item">
                <div class="detail-label">客户电话</div>
                <div class="detail-value">${clothing.customerPhone}</div>
            </div>
            <div class="detail-item">
                <div class="detail-label">约定取衣日期</div>
                <div class="detail-value ${isOverdue ? 'overdue' : ''}">
                    ${clothing.pickupDate}
                    ${isOverdue ? `<span style="color: var(--danger-color); margin-left: 8px;">(逾期${overdueDays}天)</span>` : ''}
                </div>
            </div>
            <div class="detail-item">
                <div class="detail-label">应收金额</div>
                <div class="detail-value" style="color: var(--danger-color); font-size: 18px;">
                    ¥${Number(clothing.amount).toFixed(2)}
                </div>
            </div>
            <div class="detail-item">
                <div class="detail-label">实收金额</div>
                <div class="detail-value">¥${Number(clothing.paidAmount || clothing.amount).toFixed(2)}</div>
            </div>
            <div class="detail-item">
                <div class="detail-label">收衣时间</div>
                <div class="detail-value">${new Date(clothing.createdAt).toLocaleString('zh-CN')}</div>
            </div>
            <div class="detail-item full-width" style="grid-column: 1 / -1;">
                <div class="detail-label">备注</div>
                <div class="detail-value">${clothing.remark || '无'}</div>
            </div>
        </div>
        
        <div class="timeline">
            <h5><i class="fas fa-history"></i> 状态流转记录</h5>
            ${logs.length > 0 ? logs.map(log => `
                <div class="timeline-item">
                    <div class="timeline-dot active">
                        <i class="fas fa-check"></i>
                    </div>
                    <div class="timeline-content">
                        <div class="timeline-status">
                            ${log.fromStatus ? `${StateManager.getStatusLabel(log.fromStatus)} → ` : ''}
                            <strong>${StateManager.getStatusLabel(log.toStatus)}</strong>
                        </div>
                        <div class="timeline-time">
                            操作人：${log.operator} · ${new Date(log.createdAt).toLocaleString('zh-CN')}
                        </div>
                    </div>
                </div>
            `).join('') : '<p style="color: var(--text-secondary);">暂无流转记录</p>'}
        </div>
    `;
    
    document.getElementById('detail-modal-body').innerHTML = detailHTML;
    
    const nextBtn = document.getElementById('next-status-btn');
    const pickupBtn = document.getElementById('pickup-btn');
    
    if (nextStatus && clothing.status !== 'completed') {
        nextBtn.style.display = 'inline-flex';
        nextBtn.innerHTML = `<i class="fas fa-arrow-right"></i> 推进到"${StateManager.getStatusLabel(nextStatus)}"`;
    } else {
        nextBtn.style.display = 'none';
    }
    
    if (clothing.status === 'ready') {
        pickupBtn.style.display = 'inline-flex';
    } else {
        pickupBtn.style.display = 'none';
    }
    
    showModal('detail-modal');
}

function calculateFormAmount() {
    const type = document.getElementById('clothing-type').value;
    const quantity = parseInt(document.getElementById('clothing-quantity').value) || 0;
    
    if (type && quantity > 0) {
        const amount = Pricing.calculatePrice(type, quantity);
        document.getElementById('calculated-amount').textContent = `¥${amount.toFixed(2)}`;
    } else {
        document.getElementById('calculated-amount').textContent = '¥0.00';
    }
}

function updateReceiptPreview() {
    const type = document.getElementById('clothing-type').value;
    const color = document.getElementById('clothing-color').value;
    const quantity = parseInt(document.getElementById('clothing-quantity').value) || 0;
    const phone = document.getElementById('customer-phone').value;
    const pickupDate = document.getElementById('pickup-date').value;
    const preview = document.getElementById('receipt-preview');
    
    if (!type || !color || !quantity || !phone || !pickupDate) {
        preview.innerHTML = `
            <div class="receipt-placeholder">
                <i class="fas fa-receipt"></i>
                <p>填写表单后此处显示小票预览</p>
            </div>
        `;
        return;
    }
    
    const amount = Pricing.calculatePrice(type, quantity);
    const tempClothing = {
        pickupCode: 'DCxxxxxxxxx',
        type,
        color,
        quantity,
        customerPhone: phone,
        pickupDate,
        amount,
        paidAmount: amount,
        status: 'received',
        createdAt: new Date().toISOString(),
        remark: document.getElementById('remark').value
    };
    
    preview.innerHTML = ReceiptManager.generateReceiptHTML(tempClothing);
}

function initReceiveForm() {
    const today = new Date();
    const tomorrow = new Date(today);
    tomorrow.setDate(tomorrow.getDate() + 3);
    document.getElementById('pickup-date').value = tomorrow.toISOString().split('T')[0];
    document.getElementById('pickup-date').min = today.toISOString().split('T')[0];
    
    document.getElementById('clothing-type').addEventListener('change', function() {
        calculateFormAmount();
        updateReceiptPreview();
    });
    
    document.getElementById('clothing-quantity').addEventListener('input', function() {
        calculateFormAmount();
        updateReceiptPreview();
    });
    
    document.getElementById('clothing-color').addEventListener('change', updateReceiptPreview);
    document.getElementById('customer-phone').addEventListener('input', updateReceiptPreview);
    document.getElementById('pickup-date').addEventListener('change', updateReceiptPreview);
    document.getElementById('remark').addEventListener('input', updateReceiptPreview);
    
    document.getElementById('reset-form').addEventListener('click', function() {
        document.getElementById('receive-form').reset();
        calculateFormAmount();
        updateReceiptPreview();
        initReceiveForm();
    });
    
    document.getElementById('receive-form').addEventListener('submit', function(e) {
        e.preventDefault();
        
        const type = document.getElementById('clothing-type').value;
        const color = document.getElementById('clothing-color').value;
        const quantity = parseInt(document.getElementById('clothing-quantity').value);
        const customerPhone = document.getElementById('customer-phone').value;
        const pickupDate = document.getElementById('pickup-date').value;
        const paidAmountInput = document.getElementById('paid-amount').value;
        const remark = document.getElementById('remark').value;
        
        const amount = Pricing.calculatePrice(type, quantity);
        const paidAmount = paidAmountInput ? parseFloat(paidAmountInput) : amount;
        const pickupCode = CodeGenerator.generatePickupCode();
        
        const clothing = Storage.saveClothing({
            pickupCode,
            type,
            color,
            quantity,
            customerPhone,
            pickupDate,
            amount,
            paidAmount,
            status: 'received',
            remark
        });
        
        Storage.addLog({
            clothingId: clothing.id,
            fromStatus: null,
            toStatus: 'received',
            operator: '店员'
        });
        
        showToast('收衣登记成功！', 'success');
        
        ReceiptManager.showReceiptModal(clothing);
        
        this.reset();
        calculateFormAmount();
        updateReceiptPreview();
        initReceiveForm();
    });
    
    calculateFormAmount();
}

function initKanban() {
    DragManager.initDragAndDrop('#kanban-columns');
    
    document.getElementById('select-all-btn').addEventListener('click', function() {
        const checkboxes = document.querySelectorAll('.card-checkbox');
        const allChecked = Array.from(checkboxes).every(cb => cb.checked);
        
        checkboxes.forEach(cb => {
            cb.checked = !allChecked;
            const id = cb.dataset.id;
            if (!allChecked) {
                if (!selectedClothingIds.includes(id)) {
                    selectedClothingIds.push(id);
                }
            } else {
                selectedClothingIds = selectedClothingIds.filter(i => i !== id);
            }
        });
        
        updateSelectedCount();
        this.innerHTML = allChecked ? 
            '<i class="fas fa-check-square"></i> 全选' : 
            '<i class="fas fa-square"></i> 取消全选';
    });
    
    document.getElementById('batch-wash-btn').addEventListener('click', function() {
        if (selectedClothingIds.length === 0) {
            showToast('请先选择要操作的衣物', 'warning');
            return;
        }
        
        const washableIds = selectedClothingIds.filter(id => {
            const clothing = Storage.getClothingById(id);
            return clothing && clothing.status === 'washing';
        });
        
        if (washableIds.length === 0) {
            showToast('选中的衣物中没有处于"洗涤"状态的', 'warning');
            return;
        }
        
        const result = StateManager.batchAdvanceStatus(washableIds, 'ironing', '批量操作');
        showToast(result.message, result.successCount > 0 ? 'success' : 'error');
        
        selectedClothingIds = [];
        renderKanban();
    });
    
    document.getElementById('scan-btn').addEventListener('click', handleScanCode);
    document.getElementById('scan-code').addEventListener('keypress', function(e) {
        if (e.key === 'Enter') {
            handleScanCode();
        }
    });
    
    document.getElementById('next-status-btn').addEventListener('click', function() {
        if (!currentViewingClothing) return;
        
        const result = StateManager.advanceStatus(currentViewingClothing.id, '店员');
        if (result.success) {
            showToast(result.message, 'success');
            hideModal('detail-modal');
            renderKanban();
            renderDashboard();
        } else {
            showToast(result.message, 'error');
        }
    });
    
    document.getElementById('pickup-btn').addEventListener('click', function() {
        if (!currentViewingClothing) return;
        
        if (confirm(`确认客户已取走 ${currentViewingClothing.pickupCode}？`)) {
            const result = StateManager.completePickup(currentViewingClothing.id, '店员');
            if (result.success) {
                showToast('取衣确认成功！', 'success');
                hideModal('detail-modal');
                renderKanban();
                renderDashboard();
            } else {
                showToast(result.message, 'error');
            }
        }
    });
    
    window.onClothingStatusChange = function() {
        renderKanban();
        renderDashboard();
    };
}

function handleScanCode() {
    const code = document.getElementById('scan-code').value.trim().toUpperCase();
    if (!code) {
        showToast('请输入取衣码', 'warning');
        return;
    }
    
    const clothing = Storage.getClothingByPickupCode(code);
    if (!clothing) {
        showToast('未找到该取衣码对应的衣物', 'error');
        return;
    }
    
    if (clothing.status === 'completed') {
        showToast('该衣物已被取走', 'warning');
        return;
    }
    
    const result = StateManager.advanceStatus(clothing.id, '扫码操作');
    if (result.success) {
        showToast(`${code} 已推进到"${StateManager.getStatusLabel(clothing.status === 'received' ? 'washing' : 
            clothing.status === 'washing' ? 'ironing' : 
            clothing.status === 'ironing' ? 'checking' : 'ready')}"`, 'success');
        document.getElementById('scan-code').value = '';
        renderKanban();
        renderDashboard();
    } else {
        showToast(result.message, 'error');
    }
}

function initQuery() {
    document.getElementById('query-btn').addEventListener('click', executeQuery);
    document.getElementById('query-input').addEventListener('keypress', function(e) {
        if (e.key === 'Enter') {
            executeQuery();
        }
    });
}

function executeQuery() {
    const keyword = document.getElementById('query-input').value.trim();
    const resultsContainer = document.getElementById('query-results');
    
    if (!keyword) {
        showToast('请输入手机号或取衣码', 'warning');
        return;
    }
    
    let results = [];
    
    if (CodeGenerator.validatePickupCode(keyword)) {
        const clothing = Storage.getClothingByPickupCode(keyword);
        if (clothing) {
            results = [clothing];
        }
    }
    
    if (results.length === 0) {
        results = Storage.getClothingByPhone(keyword);
    }
    
    if (results.length === 0) {
        resultsContainer.innerHTML = `
            <div class="empty-state">
                <i class="fas fa-search"></i>
                <p>未找到匹配的衣物记录</p>
            </div>
        `;
        return;
    }
    
    resultsContainer.innerHTML = results.map(clothing => {
        const logs = Storage.getLogsByClothingId(clothing.id);
        const isOverdue = OverdueManager.isOverdue(clothing);
        const overdueDays = OverdueManager.getOverdueDays(clothing.pickupDate);
        
        return `
            <div class="query-result-item" data-id="${clothing.id}">
                <div class="result-header">
                    <span class="result-code">
                        <i class="fas fa-barcode"></i> ${clothing.pickupCode}
                        ${isOverdue ? `<span class="card-overdue-badge">逾期${overdueDays}天</span>` : ''}
                    </span>
                    <span class="status-badge ${clothing.status}">
                        ${StateManager.getStatusLabel(clothing.status)}
                    </span>
                </div>
                <div class="result-info">
                    <span><strong>衣物信息</strong>${clothing.type} · ${clothing.color} · ${clothing.quantity}件</span>
                    <span><strong>客户电话</strong>${clothing.customerPhone}</span>
                    <span><strong>取衣日期</strong>${clothing.pickupDate}</span>
                    <span><strong>费用</strong>¥${Number(clothing.amount).toFixed(2)}</span>
                </div>
                <div class="timeline">
                    <h5>流转记录</h5>
                    ${logs.slice(-3).reverse().map(log => `
                        <div class="timeline-item">
                            <div class="timeline-dot active"><i class="fas fa-check"></i></div>
                            <div class="timeline-content">
                                <div class="timeline-status">${StateManager.getStatusLabel(log.toStatus)}</div>
                                <div class="timeline-time">${new Date(log.createdAt).toLocaleString('zh-CN')}</div>
                            </div>
                        </div>
                    `).join('')}
                </div>
            </div>
        `;
    }).join('');
    
    document.querySelectorAll('.query-result-item').forEach(item => {
        item.addEventListener('click', function() {
            const id = this.dataset.id;
            const clothing = Storage.getClothingById(id);
            if (clothing) {
                showClothingDetail(clothing);
            }
        });
    });
}

function initReport() {
    const today = new Date().toISOString().split('T')[0];
    document.getElementById('report-date').value = today;
    
    const report = ReportManager.generateDailyReport();
    ReportManager.renderReport(report);
    
    document.getElementById('generate-report-btn').addEventListener('click', function() {
        const date = document.getElementById('report-date').value;
        const report = ReportManager.generateDailyReport(date);
        ReportManager.renderReport(report);
        showToast('报表已更新', 'success');
    });
    
    document.getElementById('export-excel-btn').addEventListener('click', function() {
        ExcelManager.exportAllToExcel();
    });
    
    document.getElementById('import-excel-btn').addEventListener('click', function() {
        document.getElementById('excel-file-input').click();
    });
    
    document.getElementById('excel-file-input').addEventListener('change', function(e) {
        const file = e.target.files[0];
        if (!file) return;
        
        ExcelManager.importFromExcel(file)
            .then(result => {
                pendingImportData = result.data;
                showImportPreview(result.data);
            })
            .catch(error => {
                showToast(error.message, 'error');
            });
        
        this.value = '';
    });
    
    document.getElementById('close-import-modal').addEventListener('click', function() {
        document.getElementById('import-preview-modal').style.display = 'none';
        pendingImportData = [];
    });
    
    document.getElementById('cancel-import').addEventListener('click', function() {
        document.getElementById('import-preview-modal').style.display = 'none';
        pendingImportData = [];
    });
    
    document.getElementById('confirm-import').addEventListener('click', function() {
        if (pendingImportData.length === 0) {
            showToast('没有可导入的数据', 'warning');
            return;
        }
        
        const saved = ExcelManager.saveImportedData(pendingImportData, 'Excel导入');
        showToast(`成功导入 ${saved.length} 条衣物记录`, 'success');
        
        document.getElementById('import-preview-modal').style.display = 'none';
        pendingImportData = [];
        
        renderDashboard();
        renderKanban();
        
        const report = ReportManager.generateDailyReport();
        ReportManager.renderReport(report);
    });
}

function showImportPreview(data) {
    const tbody = document.querySelector('#import-preview-table tbody');
    tbody.innerHTML = data.map(item => `
        <tr>
            <td>${item.type}</td>
            <td>${item.color}</td>
            <td>${item.quantity}</td>
            <td>${item.customerPhone}</td>
            <td>${item.pickupDate}</td>
            <td>¥${Number(item.amount).toFixed(2)}</td>
        </tr>
    `).join('');
    
    document.getElementById('import-preview-modal').style.display = 'flex';
}

function initModals() {
    document.querySelectorAll('[data-close]').forEach(btn => {
        btn.addEventListener('click', function() {
            const modalId = this.dataset.close;
            hideModal(modalId);
        });
    });
    
    document.querySelectorAll('.modal').forEach(modal => {
        modal.addEventListener('click', function(e) {
            if (e.target === this) {
                this.classList.remove('active');
            }
        });
    });
    
    document.getElementById('print-receipt-btn').addEventListener('click', function() {
        ReceiptManager.printReceipt();
    });
}

function initNavigation() {
    document.querySelectorAll('.nav-item, .quick-action-btn').forEach(item => {
        item.addEventListener('click', function(e) {
            e.preventDefault();
            const viewName = this.dataset.view;
            if (viewName) {
                switchView(viewName);
            }
        });
    });
}

function initOverdueCheck() {
    OverdueManager.startOverdueCheck(() => {
        if (document.getElementById('view-dashboard').classList.contains('active')) {
            renderOverdueAlert();
        }
    }, 60000);
}

document.addEventListener('DOMContentLoaded', function() {
    MockData.initMockData(false);
    
    updateDateTime();
    setInterval(updateDateTime, 1000);
    
    initNavigation();
    initModals();
    initReceiveForm();
    initKanban();
    initQuery();
    initReport();
    initOverdueCheck();
    
    renderDashboard();
    renderKanban();
    
    console.log('干洗店管理系统已启动');
});
