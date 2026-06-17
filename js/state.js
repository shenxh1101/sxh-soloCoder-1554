const StateManager = (function() {
    const STATUS_ORDER = ['received', 'washing', 'ironing', 'checking', 'ready', 'completed'];
    
    const STATUS_INFO = {
        received: { label: '收衣', color: '#3498db', icon: 'fa-inbox' },
        washing: { label: '洗涤', color: '#f39c12', icon: 'fa-tint' },
        ironing: { label: '熨烫', color: '#9b59b6', icon: 'fa-fire' },
        checking: { label: '质检', color: '#1abc9c', icon: 'fa-search' },
        ready: { label: '待取', color: '#27ae60', icon: 'fa-gift' },
        completed: { label: '已取', color: '#7f8c8d', icon: 'fa-check-circle' }
    };

    const PAYMENT_METHODS = [
        { value: 'cash', label: '现金', icon: 'fa-money-bill-wave' },
        { value: 'wechat', label: '微信', icon: 'fa-brands fa-weixin' },
        { value: 'alipay', label: '支付宝', icon: 'fa-brands fa-alipay' },
        { value: 'card', label: '刷卡', icon: 'fa-credit-card' },
        { value: 'credit', label: '挂账', icon: 'fa-book' }
    ];

    function getStatusInfo(status) {
        return STATUS_INFO[status] || { label: status, color: '#999', icon: 'fa-question' };
    }

    function getStatusLabel(status) {
        return getStatusInfo(status).label;
    }

    function getStatusColor(status) {
        return getStatusInfo(status).color;
    }

    function getStatusOrder(status) {
        return STATUS_ORDER.indexOf(status);
    }

    function getNextStatus(currentStatus) {
        const currentIndex = STATUS_ORDER.indexOf(currentStatus);
        if (currentIndex < STATUS_ORDER.length - 1 && currentIndex >= 0) {
            return STATUS_ORDER[currentIndex + 1];
        }
        return null;
    }

    function getPreviousStatus(currentStatus) {
        const currentIndex = STATUS_ORDER.indexOf(currentStatus);
        if (currentIndex > 0) {
            return STATUS_ORDER[currentIndex - 1];
        }
        return null;
    }

    function isValidStatusTransition(fromStatus, toStatus) {
        const fromIndex = STATUS_ORDER.indexOf(fromStatus);
        const toIndex = STATUS_ORDER.indexOf(toStatus);
        return toIndex === fromIndex + 1;
    }

    function canTransitionTo(fromStatus, toStatus) {
        return isValidStatusTransition(fromStatus, toStatus);
    }

    function getPaymentMethods() {
        return PAYMENT_METHODS;
    }

    function getPaymentMethodLabel(method) {
        const pm = PAYMENT_METHODS.find(p => p.value === method);
        return pm ? pm.label : method;
    }

    function isAdjacentStatus(fromStatus, toStatus) {
        const fromIndex = STATUS_ORDER.indexOf(fromStatus);
        const toIndex = STATUS_ORDER.indexOf(toStatus);
        return Math.abs(toIndex - fromIndex) === 1;
    }

    function changeStatus(clothingId, newStatus, operator = '系统') {
        const clothing = Storage.getClothingById(clothingId);
        if (!clothing) {
            return { success: false, message: '衣物记录不存在' };
        }

        if (!isValidStatusTransition(clothing.status, newStatus)) {
            return { success: false, message: `无法从"${getStatusLabel(clothing.status)}"跳转到"${getStatusLabel(newStatus)}"` };
        }

        const oldStatus = clothing.status;
        const updated = Storage.updateClothing(clothingId, { status: newStatus });
        
        if (updated) {
            Storage.addLog({
                clothingId,
                fromStatus: oldStatus,
                toStatus: newStatus,
                operator
            });
            return { success: true, message: `状态已更新为"${getStatusLabel(newStatus)}"`, clothing: updated };
        }
        
        return { success: false, message: '状态更新失败' };
    }

    function advanceStatus(clothingId, operator = '系统') {
        const clothing = Storage.getClothingById(clothingId);
        if (!clothing) {
            return { success: false, message: '衣物记录不存在' };
        }

        const nextStatus = getNextStatus(clothing.status);
        if (!nextStatus) {
            return { success: false, message: '已完成所有流程' };
        }

        return changeStatus(clothingId, nextStatus, operator);
    }

    function completePickup(clothingId, operator = '系统') {
        return completePickupWithPayment(clothingId, {
            paidAmount: null,
            paymentMethod: 'cash',
            debtRemark: ''
        }, operator);
    }

    function completePickupWithPayment(clothingId, paymentInfo, operator = '系统') {
        const clothing = Storage.getClothingById(clothingId);
        if (!clothing) {
            return { success: false, message: '衣物记录不存在' };
        }

        if (clothing.status !== 'ready') {
            return { success: false, message: '只有"待取"状态的衣物才能确认取衣' };
        }

        const oldStatus = clothing.status;
        const amount = Number(clothing.amount || 0);
        const paidAmount = paymentInfo.paidAmount !== null && paymentInfo.paidAmount !== '' 
            ? Number(paymentInfo.paidAmount) 
            : amount;
        const paymentMethod = paymentInfo.paymentMethod || 'cash';
        const debtRemark = paymentInfo.debtRemark || '';
        const isSettled = paidAmount >= amount;

        const updates = {
            status: 'completed',
            paidAmount,
            paymentMethod,
            debtRemark,
            isSettled,
            pickupAt: new Date().toISOString()
        };

        const updated = Storage.updateClothing(clothingId, updates);
        
        if (updated) {
            Storage.addLog({
                clothingId,
                fromStatus: oldStatus,
                toStatus: 'completed',
                operator,
                paymentMethod,
                paidAmount,
                isSettled,
                debtRemark
            });
            return { 
                success: true, 
                message: `取衣确认成功${isSettled ? '，已结清' : '，未结清'}`, 
                clothing: updated 
            };
        }
        
        return { success: false, message: '取衣确认失败' };
    }

    function getAllStatuses() {
        return STATUS_ORDER.slice(0, 5).map(status => ({
            value: status,
            ...getStatusInfo(status)
        }));
    }

    function batchAdvanceStatus(ids, targetStatus, operator = '系统') {
        const results = [];
        let successCount = 0;
        let failCount = 0;

        ids.forEach(id => {
            const result = changeStatus(id, targetStatus, operator);
            results.push({ id, ...result });
            if (result.success) successCount++;
            else failCount++;
        });

        return {
            successCount,
            failCount,
            results,
            message: `成功处理 ${successCount} 件，失败 ${failCount} 件`
        };
    }

    return {
        getStatusInfo,
        getStatusLabel,
        getStatusColor,
        getStatusOrder,
        getNextStatus,
        getPreviousStatus,
        isValidStatusTransition,
        canTransitionTo,
        isAdjacentStatus,
        changeStatus,
        advanceStatus,
        completePickup,
        completePickupWithPayment,
        getAllStatuses,
        batchAdvanceStatus,
        getPaymentMethods,
        getPaymentMethodLabel
    };
})();
