const OverdueManager = (function() {
    function getOverdueDays(pickupDateStr) {
        if (!pickupDateStr) return 0;
        
        const today = new Date();
        today.setHours(0, 0, 0, 0);
        
        const pickupDate = new Date(pickupDateStr);
        pickupDate.setHours(0, 0, 0, 0);
        
        const diffTime = today.getTime() - pickupDate.getTime();
        const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
        
        return diffDays;
    }

    function isOverdue(clothing) {
        if (!clothing || clothing.status === 'completed') return false;
        if (clothing.status !== 'ready') return false;
        
        const overdueDays = getOverdueDays(clothing.pickupDate);
        return overdueDays > 0;
    }

    function getOverdueClothes() {
        const allClothes = Storage.getAllClothes();
        return allClothes.filter(c => isOverdue(c)).map(c => ({
            ...c,
            overdueDays: getOverdueDays(c.pickupDate)
        }));
    }

    function getOverdueCount() {
        return getOverdueClothes().length;
    }

    function getOverdueWarning(clothing) {
        if (!isOverdue(clothing)) return null;
        
        const days = getOverdueDays(clothing.pickupDate);
        return {
            days,
            level: days <= 3 ? 'warning' : days <= 7 ? 'danger' : 'critical',
            message: `已逾期 ${days} 天`
        };
    }

    function formatOverdueText(days) {
        if (days <= 0) return '未逾期';
        if (days === 1) return '逾期1天';
        return `逾期${days}天`;
    }

    function getOverdueStats() {
        const overdueClothes = getOverdueClothes();
        const stats = {
            total: overdueClothes.length,
            warning: 0,
            danger: 0,
            critical: 0,
            totalAmount: 0
        };

        overdueClothes.forEach(c => {
            const days = c.overdueDays;
            if (days <= 3) stats.warning++;
            else if (days <= 7) stats.danger++;
            else stats.critical++;
            stats.totalAmount += Number(c.amount) || 0;
        });

        return stats;
    }

    function startOverdueCheck(callback, interval = 60000) {
        if (callback) callback();
        return setInterval(() => {
            if (callback) callback();
        }, interval);
    }

    return {
        getOverdueDays,
        isOverdue,
        getOverdueClothes,
        getOverdueCount,
        getOverdueWarning,
        formatOverdueText,
        getOverdueStats,
        startOverdueCheck
    };
})();
