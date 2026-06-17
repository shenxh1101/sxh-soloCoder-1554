let selectedClothingIds = [];
let currentViewingClothing = null;
let pendingImportData = [];
let pendingImportValidation = null;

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
    const isCompleted = clothing.status === 'completed';
    const isSettled = clothing.isSettled !== false;
    
    return `
        <div class="clothing-card ${isOverdue ? 'overdue' : ''}" 
             data-id="${clothing.id}" 
             data-status="${clothing.status}"
             draggable="${!isCompleted}">
            ${showCheckbox && !isCompleted ? `<input type="checkbox" class="card-checkbox" data-id="${clothing.id}">` : ''}
            <div class="card-pickup-code">
                ${clothing.pickupCode}
                ${isOverdue ? `<span class="overdue-days-badge">逾期${overdueDays}天</span>` : ''}
            </div>
            <div class="card-type">${clothing.type} · ${clothing.color}</div>
            <div class="card-meta">
                <span><i class="fas fa-layer-group"></i> ${clothing.quantity}件</span>
                <span><i class="fas fa-phone"></i> ${clothing.customerPhone.slice(-4)}</span>
                <span style="color: ${statusInfo.color};"><i class="fas ${statusInfo.icon}"></i> ${statusInfo.label}</span>
            </div>
            ${isCompleted ? `<span class="card-settled-badge ${isSettled ? 'settled' : 'unsettled'}">${isSettled ? '已结清' : '未结清'}</span>` : ''}
            ${isOverdue && !isCompleted ? `<span class="card-overdue-badge">逾期${overdueDays}天</span>` : ''}
        </div>
    `;
}

function renderDashboard() {
    const stats = ReportManager.getStatistics();
    
    document.getElementById('stat-today-received').textContent = `${stats.todayReceivedOrders}单/${stats.todayReceivedPieces}件`;
    document.getElementById('stat-today-picked').textContent = `${stats.todayPickedOrders}单/${stats.todayPickedPieces}件`;
    document.getElementById('stat-today-amount').textContent = `¥${stats.todayAmount.toFixed(0)}`;
    document.getElementById('stat-today-paid').textContent = `¥${stats.todayPaid.toFixed(0)}`;
    
    const statuses = ['received', 'washing', 'ironing', 'checking', 'ready'];
    statuses.forEach(status => {
        const statusStat = stats.statusStats[status] || { orders: 0, pieces: 0 };
        document.getElementById(`count-${status}`).textContent = `${statusStat.orders}单/${statusStat.pieces}件`;
        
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
    const isSettled = clothing.isSettled !== false;
    const isCompleted = clothing.status === 'completed';
    
    let overdueHTML = '';
    if (isOverdue) {
        overdueHTML = `
            <div class="clothing-detail-overdue">
                <i class="fas fa-exclamation-triangle"></i>
                <span class="overdue-text">该衣物已逾期 ${overdueDays} 天，请尽快联系客户取衣</span>
            </div>
        `;
    }
    
    let paymentHTML = '';
    if (isCompleted) {
        const paymentMethod = clothing.paymentMethod ? StateManager.getPaymentMethodLabel(clothing.paymentMethod) : '-';
        paymentHTML = `
            <div class="detail-item">
                <div class="detail-label">付款方式</div>
                <div class="detail-value">${paymentMethod}</div>
            </div>
            <div class="detail-item">
                <div class="detail-label">结清状态</div>
                <div class="detail-value">
                    <span class="status-badge ${isSettled ? 'settled' : 'unsettled'}">
                        ${isSettled ? '已结清' : '未结清'}
                    </span>
                </div>
            </div>
            ${clothing.debtRemark ? `
            <div class="detail-item full-width" style="grid-column: 1 / -1;">
                <div class="detail-label">欠款备注</div>
                <div class="detail-value" style="color: var(--warning-color);">${clothing.debtRemark}</div>
            </div>
            ` : ''}
            ${clothing.pickupAt ? `
            <div class="detail-item">
                <div class="detail-label">取衣时间</div>
                <div class="detail-value">${new Date(clothing.pickupAt).toLocaleString('zh-CN')}</div>
            </div>
            ` : ''}
        `;
    }
    
    const detailHTML = `
        ${overdueHTML}
        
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
                    ${isOverdue && !isCompleted ? `<span class="overdue-days-badge">逾期${overdueDays}天</span>` : ''}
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
            ${paymentHTML}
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
                            ${log.paymentMethod ? `<span style="margin-left: 8px; color: var(--text-secondary); font-size: 12px;">(${StateManager.getPaymentMethodLabel(log.paymentMethod)} ¥${Number(log.paidAmount || 0).toFixed(2)})</span>` : ''}
                        </div>
                        <div class="timeline-time">
                            操作人：${log.operator} · ${new Date(log.createdAt).toLocaleString('zh-CN')}
                        </div>
                        ${log.debtRemark ? `<div style="color: var(--warning-color); font-size: 12px; margin-top: 4px;">欠款备注：${log.debtRemark}</div>` : ''}
                    </div>
                </div>
            `).join('') : '<p style="color: var(--text-secondary);">暂无流转记录</p>'}
        </div>
    `;
    
    document.getElementById('detail-modal-body').innerHTML = detailHTML;
    
    const nextBtn = document.getElementById('next-status-btn');
    const pickupBtn = document.getElementById('pickup-btn');
    
    if (nextStatus && !isCompleted) {
        nextBtn.style.display = 'inline-flex';
        nextBtn.innerHTML = `<i class="fas fa-arrow-right"></i> 推进到"${StateManager.getStatusLabel(nextStatus)}"`;
    } else {
        nextBtn.style.display = 'none';
    }
    
    if (clothing.status === 'ready') {
        pickupBtn.style.display = 'inline-flex';
        pickupBtn.innerHTML = `<i class="fas fa-gift"></i> 结算并取衣`;
    } else {
        pickupBtn.style.display = 'none';
    }
    
    showModal('detail-modal');
}

function calculateFormAmount() {
    updateClothingItemsSummary();
}

function updateReceiptPreview() {
    const preview = document.getElementById('receipt-preview');
    const items = collectClothingItems();
    const phone = document.getElementById('customer-phone').value;
    const pickupDate = document.getElementById('pickup-date').value;
    const paidAmountInput = document.getElementById('paid-amount').value;
    const orderRemark = document.getElementById('remark').value;
    const paymentMethod = document.getElementById('payment-method-select').value;
    const paymentMethodLabel = StateManager.getPaymentMethodLabel(paymentMethod);

    const hasValidItems = items.some(i => i.type && i.color && i.quantity > 0);
    
    if (!hasValidItems || !phone || !pickupDate) {
        preview.innerHTML = `
            <div class="receipt-placeholder">
                <i class="fas fa-receipt"></i>
                <p>填写表单后此处显示小票预览</p>
            </div>
        `;
        return;
    }

    const validItems = items.filter(i => i.type && i.color && i.quantity > 0);
    const { totalAmount, totalPieces } = updateClothingItemsSummary();
    const paidAmount = paidAmountInput ? parseFloat(paidAmountInput) : totalAmount;

    const tempClothes = validItems.map((it, idx) => ({
        pickupCode: `DCxxxxxxxxx${idx + 1}`,
        type: it.type,
        color: it.color,
        quantity: it.quantity,
        amount: it.amount,
        paidAmount: Number((paidAmount * it.amount / (totalAmount || 1)).toFixed(2)),
        status: 'received',
        createdAt: new Date().toISOString()
    }));

    const orderInfo = {
        orderNo: 'DDxxxxxxxxx',
        customerPhone: phone,
        pickupDate,
        createdAt: new Date().toISOString(),
        paidAmount,
        totalAmount,
        paymentMethod,
        paymentMethodLabel,
        remark: orderRemark
    };

    preview.innerHTML = ReceiptManager.generateOrderReceiptHTML(orderInfo, tempClothes);
}

let currentClothingItems = [];
let clothingItemCounter = 0;

function addClothingItem(prefill = {}) {
    clothingItemCounter++;
    const itemId = clothingItemCounter;
    const container = document.getElementById('clothing-items-container');
    
    const priceList = Pricing.getPriceList();
    const typeOptions = Object.entries(priceList).map(([name, price]) => {
        const selected = prefill.type === name ? 'selected' : '';
        return `<option value="${name}" ${selected}>${name} - ¥${price}</option>`;
    }).join('');

    const itemHTML = `
        <div class="clothing-item-card" data-item-id="${itemId}" style="border: 1px solid #e0e0e0; border-radius: 8px; padding: 16px; margin-bottom: 12px; background: #fafbfc;">
            <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 12px;">
                <span style="font-weight: 600; color: #2c3e50;">
                    <i class="fas fa-tag" style="color: #3498db;"></i> 衣物 ${itemId}
                </span>
                <button type="button" class="btn btn-sm btn-danger remove-item-btn" data-item-id="${itemId}" style="padding: 4px 10px; font-size: 12px;">
                    <i class="fas fa-times"></i> 移除
                </button>
            </div>
            <div class="form-row">
                <div class="form-group">
                    <label>衣物类型 <span class="required">*</span></label>
                    <select class="clothing-item-type" data-item-id="${itemId}" required>
                        <option value="">请选择衣物类型</option>
                        ${typeOptions}
                    </select>
                </div>
                <div class="form-group">
                    <label>颜色 <span class="required">*</span></label>
                    <select class="clothing-item-color" data-item-id="${itemId}" required>
                        <option value="">请选择颜色</option>
                        <option value="白色">白色</option>
                        <option value="黑色">黑色</option>
                        <option value="灰色">灰色</option>
                        <option value="蓝色">蓝色</option>
                        <option value="红色">红色</option>
                        <option value="绿色">绿色</option>
                        <option value="黄色">黄色</option>
                        <option value="粉色">粉色</option>
                        <option value="紫色">紫色</option>
                        <option value="棕色">棕色</option>
                        <option value="其他">其他</option>
                    </select>
                </div>
            </div>
            <div class="form-row">
                <div class="form-group">
                    <label>数量 <span class="required">*</span></label>
                    <input type="number" class="clothing-item-quantity" data-item-id="${itemId}" min="1" value="${prefill.quantity || 1}" required>
                </div>
                <div class="form-group">
                    <label>小计金额</label>
                    <input type="text" class="clothing-item-amount" data-item-id="${itemId}" value="¥0.00" readonly style="background: #ecf0f1; font-weight: 600; color: #e74c3c;">
                </div>
            </div>
            <div class="form-row">
                <div class="form-group full-width">
                    <label>单件备注</label>
                    <input type="text" class="clothing-item-remark" data-item-id="${itemId}" placeholder="可选：单件衣物的特殊说明">
                </div>
            </div>
        </div>
    `;

    container.insertAdjacentHTML('beforeend', itemHTML);
    bindClothingItemEvents(itemId);
    updateClothingItemsSummary();
    return itemId;
}

function bindClothingItemEvents(itemId) {
    const card = document.querySelector(`.clothing-item-card[data-item-id="${itemId}"]`);
    if (!card) return;

    const typeSel = card.querySelector(`.clothing-item-type[data-item-id="${itemId}"]`);
    const colorSel = card.querySelector(`.clothing-item-color[data-item-id="${itemId}"]`);
    const qtyInput = card.querySelector(`.clothing-item-quantity[data-item-id="${itemId}"]`);
    const removeBtn = card.querySelector(`.remove-item-btn[data-item-id="${itemId}"]`);

    [typeSel, qtyInput].forEach(el => {
        if (el) el.addEventListener('change', () => {
            recalcItemAmount(itemId);
            updateClothingItemsSummary();
            updateReceiptPreview();
        });
    });
    [colorSel].forEach(el => {
        if (el) el.addEventListener('change', () => updateReceiptPreview());
    });
    if (removeBtn) {
        removeBtn.addEventListener('click', () => {
            const allCards = document.querySelectorAll('.clothing-item-card');
            if (allCards.length <= 1) {
                showToast('至少需要保留一件衣物', 'warning');
                return;
            }
            card.remove();
            updateClothingItemsSummary();
            updateReceiptPreview();
        });
    }
}

function recalcItemAmount(itemId) {
    const card = document.querySelector(`.clothing-item-card[data-item-id="${itemId}"]`);
    if (!card) return;
    const type = card.querySelector(`.clothing-item-type[data-item-id="${itemId}"]`).value;
    const qty = parseInt(card.querySelector(`.clothing-item-quantity[data-item-id="${itemId}"]`).value) || 0;
    const amount = Pricing.calculatePrice(type, qty);
    card.querySelector(`.clothing-item-amount[data-item-id="${itemId}"]`).value = `¥${amount.toFixed(2)}`;
}

function collectClothingItems() {
    const items = [];
    const cards = document.querySelectorAll('.clothing-item-card');
    cards.forEach(card => {
        const type = card.querySelector('.clothing-item-type').value;
        const color = card.querySelector('.clothing-item-color').value;
        const quantity = parseInt(card.querySelector('.clothing-item-quantity').value) || 0;
        const remark = card.querySelector('.clothing-item-remark').value.trim();
        const amount = Pricing.calculatePrice(type, quantity);
        items.push({ type, color, quantity, remark, amount });
    });
    return items;
}

function updateClothingItemsSummary() {
    const items = collectClothingItems();
    const totalPieces = items.reduce((sum, i) => sum + (i.quantity || 0), 0);
    const totalAmount = items.reduce((sum, i) => sum + (i.amount || 0), 0);
    document.getElementById('total-piece-count').textContent = totalPieces;
    document.getElementById('calculated-amount').textContent = `¥${totalAmount.toFixed(2)}`;
    return { totalPieces, totalAmount };
}

function initReceiveForm() {
    const today = new Date();
    const tomorrow = new Date(today);
    tomorrow.setDate(tomorrow.getDate() + 3);
    document.getElementById('pickup-date').value = tomorrow.toISOString().split('T')[0];
    document.getElementById('pickup-date').min = today.toISOString().split('T')[0];
    
    addClothingItem();

    document.getElementById('add-clothing-btn').addEventListener('click', function() {
        addClothingItem();
        updateReceiptPreview();
    });
    
    ['customer-phone', 'pickup-date', 'paid-amount', 'remark', 'payment-method-select'].forEach(id => {
        document.getElementById(id).addEventListener('input', updateReceiptPreview);
        document.getElementById(id).addEventListener('change', updateReceiptPreview);
    });
    
    document.getElementById('reset-form').addEventListener('click', function() {
        document.getElementById('receive-form').reset();
        const today = new Date();
        const tomorrow = new Date(today);
        tomorrow.setDate(tomorrow.getDate() + 3);
        document.getElementById('pickup-date').value = tomorrow.toISOString().split('T')[0];
        document.getElementById('pickup-date').min = today.toISOString().split('T')[0];
        document.getElementById('clothing-items-container').innerHTML = '';
        clothingItemCounter = 0;
        addClothingItem();
        updateReceiptPreview();
    });
    
    document.getElementById('receive-form').addEventListener('submit', function(e) {
        e.preventDefault();
        
        const items = collectClothingItems();
        if (items.length === 0) {
            showToast('请至少添加一件衣物', 'error');
            return;
        }

        const invalidItem = items.find(i => !i.type || !i.color || i.quantity <= 0);
        if (invalidItem) {
            showToast('请检查每件衣物的类型、颜色和数量是否填写正确', 'error');
            return;
        }

        const customerPhone = document.getElementById('customer-phone').value;
        const pickupDate = document.getElementById('pickup-date').value;
        const paidAmountInput = document.getElementById('paid-amount').value;
        const orderRemark = document.getElementById('remark').value;
        const paymentMethod = document.getElementById('payment-method-select').value;
        const paymentMethodLabel = StateManager.getPaymentMethodLabel(paymentMethod);

        const { totalAmount } = updateClothingItemsSummary();
        const paidAmount = paidAmountInput ? parseFloat(paidAmountInput) : totalAmount;
        const isSettled = paidAmount >= totalAmount;
        const debtAmount = Math.max(0, totalAmount - paidAmount);
        const debtRemark = (paymentMethod === 'credit' || debtAmount > 0) 
            ? (orderRemark || (paymentMethod === 'credit' ? '挂账' : `欠款¥${debtAmount.toFixed(2)}`)) 
            : '';

        const orderNo = CodeGenerator.generateOrderNo();
        const now = new Date().toISOString();

        const savedClothes = [];
        items.forEach((item, index) => {
            const pickupCode = CodeGenerator.generatePickupCode();
            const itemPaidAmount = totalAmount > 0 ? (paidAmount * item.amount / totalAmount) : 0;
            const clothing = Storage.saveClothing({
                pickupCode,
                orderNo,
                orderIndex: index + 1,
                type: item.type,
                color: item.color,
                quantity: item.quantity,
                customerPhone,
                pickupDate,
                amount: item.amount,
                paidAmount: Number(itemPaidAmount.toFixed(2)),
                paymentMethod,
                isSettled,
                debtRemark,
                status: 'received',
                remark: item.remark || orderRemark
            });
            
            Storage.addLog({
                clothingId: clothing.id,
                fromStatus: null,
                toStatus: 'received',
                operator: '店员',
                remark: `订单号:${orderNo}`
            });

            savedClothes.push(clothing);
        });

        const orderInfo = {
            orderNo,
            customerPhone,
            pickupDate,
            createdAt: now,
            paidAmount,
            totalAmount,
            paymentMethod,
            paymentMethodLabel,
            remark: orderRemark,
            isSettled,
            debtAmount,
            clothesCount: savedClothes.length
        };

        showToast(`收衣登记成功！订单号 ${orderNo}，共${savedClothes.length}件`, 'success');
        
        ReceiptManager.showOrderReceiptModal(orderInfo, savedClothes);
        
        this.reset();
        const resetToday = new Date();
        const resetTomorrow = new Date(resetToday);
        resetTomorrow.setDate(resetTomorrow.getDate() + 3);
        document.getElementById('pickup-date').value = resetTomorrow.toISOString().split('T')[0];
        document.getElementById('pickup-date').min = resetToday.toISOString().split('T')[0];
        document.getElementById('clothing-items-container').innerHTML = '';
        clothingItemCounter = 0;
        addClothingItem();
        updateReceiptPreview();
        
        renderDashboard();
        renderKanban();
    });
    
    updateClothingItemsSummary();
    updateReceiptPreview();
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
        openPaymentModal(currentViewingClothing);
    });
    
    window.onClothingStatusChange = function() {
        renderKanban();
        renderDashboard();
    };
}

function openPaymentModal(clothing) {
    currentViewingClothing = clothing;
    
    const totalAmount = Number(clothing.amount || 0);
    const paymentMethods = StateManager.getPaymentMethods();
    
    const paymentHTML = `
        <div class="payment-info">
            <div class="payment-row">
                <span class="payment-label">取衣码：</span>
                <span class="payment-value" id="payment-pickup-code">${clothing.pickupCode}</span>
            </div>
            <div class="payment-row">
                <span class="payment-label">衣物：</span>
                <span class="payment-value">${clothing.type} · ${clothing.color} · ${clothing.quantity}件</span>
            </div>
            <div class="payment-row">
                <span class="payment-label">客户电话：</span>
                <span class="payment-value">${clothing.customerPhone}</span>
            </div>
            <div class="payment-row">
                <span class="payment-label">应收金额：</span>
                <span class="payment-value payment-total" id="payment-total-amount">¥${totalAmount.toFixed(2)}</span>
            </div>
        </div>
        
        <div class="payment-form">
            <div class="form-group">
                <label for="payment-paid-amount">实收金额 <span class="required">*</span></label>
                <input type="number" id="payment-paid-amount" class="form-input" 
                       value="${totalAmount.toFixed(2)}" step="0.01" min="0"
                       placeholder="请输入实收金额">
            </div>
            
            <div class="form-group">
                <label for="payment-method">付款方式 <span class="required">*</span></label>
                <select id="payment-method" class="form-input">
                    ${paymentMethods.map(m => `
                        <option value="${m.value}">
                            <i class="fas ${m.icon}"></i> ${m.label}
                        </option>
                    `).join('')}
                </select>
            </div>
            
            <div class="form-group" id="debt-remark-group" style="display: none;">
                <label for="payment-debt-remark">欠款备注</label>
                <textarea id="payment-debt-remark" class="form-input" rows="2"
                          placeholder="请记录欠款原因，如：客户下次一起付、记账等"></textarea>
            </div>
            
            <div class="payment-summary" id="payment-summary-preview">
                <div class="payment-summary-item">
                    <span>应收金额：</span>
                    <span>¥${totalAmount.toFixed(2)}</span>
                </div>
                <div class="payment-summary-item">
                    <span>实收金额：</span>
                    <span id="summary-paid">¥${totalAmount.toFixed(2)}</span>
                </div>
                <div class="payment-summary-item" id="summary-debt-row">
                    <span>欠款金额：</span>
                    <span id="summary-debt" style="color: var(--danger-color);">¥0.00</span>
                </div>
                <div class="payment-summary-item settlement-status">
                    <span>结清状态：</span>
                    <span id="summary-settled" class="status-badge settled">已结清</span>
                </div>
            </div>
        </div>
    `;
    
    document.getElementById('payment-modal-body').innerHTML = paymentHTML;
    hideModal('detail-modal');
    showModal('payment-modal');
    
    cleanupPaymentModalEvents();
    bindPaymentModalEvents();
}

function bindPaymentModalEvents() {
    const paidAmountInput = document.getElementById('payment-paid-amount');
    const paymentMethodSelect = document.getElementById('payment-method');
    const debtRemarkGroup = document.getElementById('debt-remark-group');
    const confirmBtn = document.getElementById('confirm-payment-btn');
    
    function updatePaymentSummary() {
        const totalAmount = Number(currentViewingClothing.amount || 0);
        const paidAmount = Number(paidAmountInput.value) || 0;
        const debtAmount = Math.max(0, totalAmount - paidAmount);
        const isSettled = paidAmount >= totalAmount;
        
        document.getElementById('summary-paid').textContent = `¥${paidAmount.toFixed(2)}`;
        document.getElementById('summary-debt').textContent = `¥${debtAmount.toFixed(2)}`;
        document.getElementById('summary-debt-row').style.display = debtAmount > 0 ? 'flex' : 'none';
        
        const settledEl = document.getElementById('summary-settled');
        settledEl.textContent = isSettled ? '已结清' : '未结清';
        settledEl.className = `status-badge ${isSettled ? 'settled' : 'unsettled'}`;
        
        if (paymentMethodSelect.value === 'credit' || debtAmount > 0) {
            debtRemarkGroup.style.display = 'block';
        } else {
            debtRemarkGroup.style.display = 'none';
        }
    }
    
    paidAmountInput.addEventListener('input', updatePaymentSummary);
    paymentMethodSelect.addEventListener('change', updatePaymentSummary);
    
    confirmBtn._boundHandler = confirmPayment;
    confirmBtn.addEventListener('click', confirmBtn._boundHandler);
    
    updatePaymentSummary();
}

function cleanupPaymentModalEvents() {
    const confirmBtn = document.getElementById('confirm-payment-btn');
    if (confirmBtn && confirmBtn._boundHandler) {
        confirmBtn.removeEventListener('click', confirmBtn._boundHandler);
        confirmBtn._boundHandler = null;
    }
}

function confirmPayment() {
    if (!currentViewingClothing) return;
    
    const paidAmount = Number(document.getElementById('payment-paid-amount').value);
    const paymentMethod = document.getElementById('payment-method').value;
    const debtRemark = document.getElementById('payment-debt-remark').value.trim();
    
    if (isNaN(paidAmount) || paidAmount < 0) {
        showToast('请输入有效的实收金额', 'error');
        return;
    }
    
    const totalAmount = Number(currentViewingClothing.amount || 0);
    const debtAmount = Math.max(0, totalAmount - paidAmount);
    
    if (debtAmount > 0 && !debtRemark) {
        if (!confirm('存在欠款但未填写备注，是否继续？')) {
            return;
        }
    }
    
    if (paymentMethod === 'credit' && !debtRemark) {
        if (!confirm('选择挂账但未填写备注，是否继续？')) {
            return;
        }
    }
    
    const paymentInfo = {
        paidAmount,
        paymentMethod,
        debtRemark
    };
    
    const result = StateManager.completePickupWithPayment(
        currentViewingClothing.id, 
        paymentInfo, 
        '店员'
    );
    
    if (result.success) {
        showToast('结算成功！衣物已取走', 'success');
        hideModal('payment-modal');
        cleanupPaymentModalEvents();
        currentViewingClothing = null;
        renderKanban();
        renderDashboard();
    } else {
        showToast(result.message, 'error');
    }
}

function initPaymentModal() {
    const cancelBtn = document.getElementById('cancel-payment-btn');
    if (cancelBtn && !cancelBtn._initialized) {
        cancelBtn._initialized = true;
        cancelBtn.addEventListener('click', function() {
            hideModal('payment-modal');
            cleanupPaymentModalEvents();
            currentViewingClothing = null;
        });
    }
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

function renderClothingResult(clothing) {
    const logs = Storage.getLogsByClothingId(clothing.id);
    const isOverdue = OverdueManager.isOverdue(clothing);
    const overdueDays = OverdueManager.getOverdueDays(clothing.pickupDate);
    const isCompleted = clothing.status === 'completed';
    const isSettled = clothing.isSettled !== false;
    const paidAmount = Number(clothing.paidAmount || clothing.amount).toFixed(2);
    
    let paymentInfo = '';
    if (isCompleted || clothing.paymentMethod) {
        const paymentMethod = clothing.paymentMethod ? StateManager.getPaymentMethodLabel(clothing.paymentMethod) : '-';
        paymentInfo = `
            <span><strong>付款方式</strong>${paymentMethod}</span>
            <span><strong>实收金额</strong>¥${paidAmount}</span>
            <span><strong>结清状态</strong>
                <span class="status-badge ${isSettled ? 'settled' : 'unsettled'}" style="padding: 2px 8px; font-size: 12px;">
                    ${isSettled ? '已结清' : '未结清'}
                </span>
            </span>
        `;
    }
    
    return `
        <div class="query-result-item" data-id="${clothing.id}">
            <div class="result-header">
                <span class="result-code">
                    <i class="fas fa-barcode"></i> ${clothing.pickupCode}
                    ${clothing.orderNo ? `<span style="font-size: 11px; color: #95a5a6; margin-left: 8px;">订单:${clothing.orderNo}</span>` : ''}
                    ${isOverdue && !isCompleted ? `<span class="overdue-days-badge">逾期${overdueDays}天</span>` : ''}
                </span>
                <span class="status-badge ${clothing.status}">
                    ${StateManager.getStatusLabel(clothing.status)}
                </span>
            </div>
            <div class="result-info">
                <span><strong>衣物信息</strong>${clothing.type} · ${clothing.color} · ${clothing.quantity}件</span>
                <span><strong>客户电话</strong>${clothing.customerPhone}</span>
                <span><strong>取衣日期</strong>${clothing.pickupDate}${isOverdue ? ` <span style="color: var(--danger-color);">(逾期${overdueDays}天)</span>` : ''}</span>
                <span><strong>应收金额</strong>¥${Number(clothing.amount).toFixed(2)}</span>
                ${paymentInfo}
                ${!isSettled && clothing.debtRemark ? `<span><strong>欠款备注</strong>${clothing.debtRemark}</span>` : ''}
            </div>
            <div class="timeline">
                <h5>流转记录</h5>
                ${logs.slice(-3).reverse().map(log => `
                    <div class="timeline-item">
                        <div class="timeline-dot active"><i class="fas fa-check"></i></div>
                        <div class="timeline-content">
                            <div class="timeline-status">
                                ${StateManager.getStatusLabel(log.toStatus)}
                                ${log.paymentMethod ? `<span style="margin-left: 8px; color: var(--text-secondary); font-size: 12px;">(${StateManager.getPaymentMethodLabel(log.paymentMethod)} ¥${Number(log.paidAmount || 0).toFixed(2)})</span>` : ''}
                            </div>
                            <div class="timeline-time">${new Date(log.createdAt).toLocaleString('zh-CN')}</div>
                            ${log.debtRemark ? `<div style="color: var(--warning-color); font-size: 12px; margin-top: 4px;">欠款备注：${log.debtRemark}</div>` : ''}
                        </div>
                    </div>
                `).join('')}
            </div>
        </div>
    `;
}

function renderCustomerProfile(profile) {
    const phone = profile.phone;
    const maskedPhone = phone.length >= 11 ? phone.slice(0, 3) + '****' + phone.slice(7) : phone;
    
    document.getElementById('cp-phone').textContent = maskedPhone;
    document.getElementById('cp-last-visit').textContent = profile.lastVisit 
        ? `最近消费：${new Date(profile.lastVisit).toLocaleDateString('zh-CN')}` 
        : '最近消费：--';
    document.getElementById('cp-order-count').textContent = profile.totalOrders;
    document.getElementById('cp-total-pieces').textContent = `${profile.totalPieces} 件`;
    document.getElementById('cp-total-amount').textContent = `¥${Number(profile.totalAmount).toFixed(2)}`;
    document.getElementById('cp-unpicked').textContent = `${profile.unpickedPieces} 件`;
    
    const debtItem = document.getElementById('cp-debt-item');
    if (profile.totalDebt > 0.01) {
        debtItem.style.display = 'flex';
        document.getElementById('cp-debt-amount').textContent = `¥${Number(profile.totalDebt).toFixed(2)}`;
    } else {
        debtItem.style.display = 'none';
    }

    const clothesByOrder = {};
    profile.allClothes.forEach(c => {
        let key;
        if (c.orderNo) {
            key = 'order_' + c.orderNo;
        } else if (c.importGroupId) {
            key = 'import_' + c.importGroupId + '_' + c.id;
        } else {
            key = 'single_' + c.id;
        }
        if (!clothesByOrder[key]) {
            clothesByOrder[key] = {
                orderNo: c.orderNo,
                createdAt: c.createdAt,
                pickupDate: c.pickupDate,
                source: c.source || (c.orderNo ? 'manual' : 'single'),
                importGroupId: c.importGroupId,
                clothes: []
            };
        }
        clothesByOrder[key].clothes.push(c);
    });

    const orderList = Object.values(clothesByOrder).sort((a, b) => 
        new Date(b.createdAt) - new Date(a.createdAt)
    );

    const orderListEl = document.getElementById('cp-order-list');
    orderListEl.innerHTML = orderList.map((order, idx) => {
        const orderClothes = order.clothes;
        const totalAmount = orderClothes.reduce((s, c) => s + Number(c.amount || 0), 0);
        const totalPieces = orderClothes.reduce((s, c) => s + Number(c.quantity || 0), 0);
        const allCompleted = orderClothes.every(c => c.status === 'completed');
        const isOverdue = orderClothes.some(c => OverdueManager.isOverdue(c));
        
        let orderLabel;
        if (order.orderNo) {
            orderLabel = `订单 #${order.orderNo.slice(-10)}`;
        } else if (order.source === 'excel') {
            orderLabel = `Excel导入 #${orderClothes[0].importIndex || (idx + 1)}`;
        } else {
            orderLabel = `第${idx + 1}单（单件）`;
        }

        const sourceBadge = order.source === 'excel' 
            ? '<span style="display: inline-block; background: rgba(155,89,182,0.1); color: #9b59b6; padding: 2px 6px; border-radius: 4px; font-size: 11px; margin-left: 8px;">Excel导入</span>' 
            : '';
        
        const clothesHTML = orderClothes.map(c => {
            const overdueDays = OverdueManager.getOverdueDays(c.pickupDate);
            const isCo = OverdueManager.isOverdue(c) && c.status !== 'completed';
            return `
                <div class="order-clothing-item" data-id="${c.id}" style="display: flex; justify-content: space-between; align-items: center; padding: 8px 0; border-top: 1px dashed #ecf0f1; cursor: pointer;">
                    <span style="font-size: 13px; color: #34495e;">
                        <i class="fas fa-tag" style="color: #3498db; margin-right: 4px;"></i>
                        ${c.type} · ${c.color} · ${c.quantity}件
                        ${isCo ? `<span class="overdue-days-badge" style="margin-left: 6px;">逾期${overdueDays}天</span>` : ''}
                    </span>
                    <div style="display: flex; align-items: center; gap: 10px;">
                        <span class="status-badge ${c.status}" style="font-size: 11px; padding: 2px 6px;">
                            ${StateManager.getStatusLabel(c.status)}
                        </span>
                        <span style="font-size: 12px; color: #7f8c8d;">
                            ${c.pickupCode}
                        </span>
                        <span style="font-weight: 600; color: #e74c3c;">
                            ¥${Number(c.amount).toFixed(2)}
                        </span>
                    </div>
                </div>
            `;
        }).join('');

        return `
            <div class="order-card" style="border: 1px solid #ecf0f1; border-radius: 8px; margin-bottom: 12px; overflow: hidden;">
                <div style="background: #f8f9fa; padding: 12px 16px; display: flex; justify-content: space-between; align-items: center;">
                    <div>
                        <strong style="color: #2c3e50;">
                            ${orderLabel}
                        </strong>
                        ${sourceBadge}
                        <span style="margin-left: 12px; font-size: 12px; color: #95a5a6;">
                            ${new Date(order.createdAt).toLocaleDateString('zh-CN')}
                        </span>
                        ${isOverdue ? '<span class="overdue-days-badge" style="margin-left: 8px;">含逾期衣物</span>' : ''}
                        ${allCompleted ? '<span class="status-badge completed" style="margin-left: 8px; font-size: 11px;">已完成</span>' : ''}
                    </div>
                    <div style="text-align: right;">
                        <div style="font-size: 12px; color: #7f8c8d;">共${totalPieces}件</div>
                        <div style="font-weight: 700; color: #e74c3c;">¥${Number(totalAmount).toFixed(2)}</div>
                    </div>
                </div>
                <div style="padding: 4px 16px 12px 16px;">
                    ${clothesHTML}
                </div>
            </div>
        `;
    }).join('');

    setTimeout(() => {
        orderListEl.querySelectorAll('.order-clothing-item').forEach(item => {
            item.addEventListener('click', function() {
                const id = this.dataset.id;
                const clothing = Storage.getClothingById(id);
                if (clothing) {
                    showClothingDetail(clothing);
                }
            });
        });
    }, 50);

    document.getElementById('customer-profile-section').style.display = 'block';
}

function renderCustomerMatches(matches) {
    document.getElementById('match-count').textContent = matches.length;
    const listEl = document.getElementById('customer-matches-list');
    
    listEl.innerHTML = matches.map(profile => {
        const phone = profile.phone;
        const maskedPhone = phone.length >= 11 ? phone.slice(0, 3) + '****' + phone.slice(7) : phone;
        const hasDebt = profile.totalDebt > 0.01;
        
        return `
            <div class="customer-match-card" data-phone="${phone}">
                <div class="cmc-avatar">
                    <i class="fas fa-user-circle"></i>
                </div>
                <div class="cmc-info">
                    <div style="font-weight: 600; color: #2c3e50;">${maskedPhone}</div>
                    <div style="font-size: 12px; color: #95a5a6; margin-top: 2px;">
                        送洗${profile.totalOrders}次 · ${profile.totalPieces}件 · 累计¥${Number(profile.totalAmount).toFixed(0)}
                    </div>
                </div>
                <div class="cmc-stats">
                    ${profile.unpickedPieces > 0 ? `<span class="status-badge received" style="font-size: 11px;">待取${profile.unpickedPieces}件</span>` : ''}
                    ${hasDebt ? `<span class="status-badge unsettled" style="font-size: 11px; margin-left: 4px;">欠¥${Number(profile.totalDebt).toFixed(0)}</span>` : ''}
                </div>
            </div>
        `;
    }).join('');

    setTimeout(() => {
        listEl.querySelectorAll('.customer-match-card').forEach(card => {
            card.addEventListener('click', function() {
                const phone = this.dataset.phone;
                document.getElementById('query-input').value = phone;
                executeQuery();
            });
        });
    }, 50);

    document.getElementById('customer-matches-section').style.display = 'block';
}

function executeQuery() {
    const keyword = document.getElementById('query-input').value.trim();
    const resultsContainer = document.getElementById('query-results');
    
    document.getElementById('customer-profile-section').style.display = 'none';
    document.getElementById('customer-matches-section').style.display = 'none';
    
    if (!keyword) {
        showToast('请输入手机号或取衣码', 'warning');
        return;
    }
    
    let results = [];
    let queryType = 'unknown';
    
    if (CodeGenerator.validatePickupCode(keyword)) {
        const clothing = Storage.getClothingByPickupCode(keyword);
        if (clothing) {
            results = [clothing];
            queryType = 'pickupCode';
        }
    }
    
    if (results.length === 0) {
        results = Storage.getClothingByPhone(keyword);
        if (results.length > 0) {
            queryType = 'phone';
        }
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

    if (queryType === 'pickupCode') {
        resultsContainer.innerHTML = results.map(c => renderClothingResult(c)).join('');
        document.querySelectorAll('.query-result-item').forEach(item => {
            item.addEventListener('click', function() {
                const id = this.dataset.id;
                const clothing = Storage.getClothingById(id);
                if (clothing) {
                    showClothingDetail(clothing);
                }
            });
        });
        return;
    }

    const exactPhoneMatch = results.filter(c => c.customerPhone === keyword);
    if (exactPhoneMatch.length > 0 && exactPhoneMatch.length >= results.length * 0.5) {
        resultsContainer.innerHTML = `
            <div style="padding: 12px 16px; background: rgba(52,152,219,0.08); border-radius: 8px; margin-bottom: 16px; color: #2c3e50;">
                <i class="fas fa-info-circle" style="color: #3498db;"></i>
                以下是电话 <strong>${keyword}</strong> 的所有衣物记录（共${results.length}条）
            </div>
        ` + results.map(c => renderClothingResult(c)).join('');
        
        const profile = Storage.getCustomerProfile(keyword);
        if (profile) {
            renderCustomerProfile(profile);
        }
    } else {
        const uniquePhones = [...new Set(results.map(c => c.customerPhone))];
        if (uniquePhones.length > 1) {
            resultsContainer.innerHTML = `
                <div class="empty-state" style="padding: 30px 20px;">
                    <i class="fas fa-filter"></i>
                    <p>共找到 <strong>${results.length}</strong> 条衣物记录，匹配 <strong>${uniquePhones.length}</strong> 位客户</p>
                    <p style="font-size: 13px; color: #7f8c8d; margin-top: 8px;">请在下方选择要查看的客户，或输入完整手机号精确查询</p>
                </div>
            `;
            
            const profiles = uniquePhones.map(p => Storage.getCustomerProfile(p)).filter(Boolean);
            renderCustomerMatches(profiles);
        } else {
            resultsContainer.innerHTML = results.map(c => renderClothingResult(c)).join('');
            if (uniquePhones.length === 1) {
                const profile = Storage.getCustomerProfile(uniquePhones[0]);
                if (profile) {
                    renderCustomerProfile(profile);
                }
            }
        }
    }
    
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
                const validation = result.validatedData;
                pendingImportData = validation.validData;
                pendingImportValidation = validation;
                showImportPreview(result.data, validation);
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

function showImportPreview(data, validation) {
    const validTbody = document.querySelector('#import-valid-table tbody');
    const invalidTbody = document.querySelector('#import-invalid-table tbody');
    const summaryBar = document.getElementById('import-summary');
    const exportErrorsBtn = document.getElementById('export-errors-btn');
    const confirmBtn = document.getElementById('confirm-import');
    const validSection = document.getElementById('valid-data-section');
    const invalidSection = document.getElementById('invalid-data-section');

    const validData = validation.validData || [];
    const invalidRows = validation.invalidRows || [];
    const totalRows = validation.totalRows || data.length;

    summaryBar.innerHTML = `
        <div class="import-summary-item">
            <span class="import-summary-label">总行数</span>
            <span class="import-summary-value">${totalRows}</span>
        </div>
        <div class="import-summary-item import-summary-success">
            <span class="import-summary-label">可导入</span>
            <span class="import-summary-value">${validData.length}</span>
        </div>
        <div class="import-summary-item import-summary-error">
            <span class="import-summary-label">需修正</span>
            <span class="import-summary-value">${invalidRows.length}</span>
        </div>
    `;

    if (validData.length > 0) {
        validSection.style.display = 'block';
        validTbody.innerHTML = validData.map(row => `
            <tr>
                <td>${row._rowNum}</td>
                <td>${row.type || '-'}</td>
                <td>${row.color || '-'}</td>
                <td>${row.quantity || '-'}</td>
                <td>${row.customerPhone || '-'}</td>
                <td>${row.pickupDate || '-'}</td>
                <td>¥${Number(row.amount || 0).toFixed(2)}</td>
            </tr>
        `).join('');
    } else {
        validSection.style.display = 'none';
        validTbody.innerHTML = '';
    }

    if (invalidRows.length > 0) {
        invalidSection.style.display = 'block';
        invalidTbody.innerHTML = invalidRows.map(row => {
            const errorsText = (row._errors || []).join('；');
            return `
                <tr class="import-error-row">
                    <td>${row._rowNum}</td>
                    <td>${row.type || '-'}</td>
                    <td>${row.color || '-'}</td>
                    <td>${row.quantity || '-'}</td>
                    <td>${row.customerPhone || '-'}</td>
                    <td>${row.pickupDateRaw || row.pickupDate || '-'}</td>
                    <td style="color:#e74c3c;font-weight:500;">${errorsText}</td>
                </tr>
            `;
        }).join('');
        exportErrorsBtn.style.display = 'inline-flex';
        exportErrorsBtn.onclick = function() {
            ExcelManager.exportInvalidRows(invalidRows);
        };
    } else {
        invalidSection.style.display = 'none';
        invalidTbody.innerHTML = '';
        exportErrorsBtn.style.display = 'none';
    }

    if (validData.length > 0) {
        confirmBtn.disabled = false;
        confirmBtn.style.opacity = '1';
        confirmBtn.style.cursor = 'pointer';
        if (invalidRows.length > 0) {
            confirmBtn.innerHTML = `<i class="fas fa-check"></i> 确认导入有效数据（${validData.length}条）`;
        } else {
            confirmBtn.innerHTML = `<i class="fas fa-check"></i> 确认导入（共${validData.length}条）`;
        }
    } else {
        confirmBtn.disabled = true;
        confirmBtn.style.opacity = '0.5';
        confirmBtn.style.cursor = 'not-allowed';
        confirmBtn.innerHTML = `<i class="fas fa-ban"></i> 暂无可导入数据`;
    }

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
    initPaymentModal();
    initOverdueCheck();
    
    renderDashboard();
    renderKanban();
    
    console.log('干洗店管理系统已启动');
});
