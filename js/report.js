const ReportManager = (function() {
    function getTodayRange() {
        const today = new Date();
        const startOfDay = new Date(today.getFullYear(), today.getMonth(), today.getDate(), 0, 0, 0);
        const endOfDay = new Date(today.getFullYear(), today.getMonth(), today.getDate(), 23, 59, 59);
        return { start: startOfDay, end: endOfDay };
    }

    function getDateRange(dateStr) {
        const date = dateStr ? new Date(dateStr) : new Date();
        const startOfDay = new Date(date.getFullYear(), date.getMonth(), date.getDate(), 0, 0, 0);
        const endOfDay = new Date(date.getFullYear(), date.getMonth(), date.getDate(), 23, 59, 59);
        return { start: startOfDay, end: endOfDay };
    }

    function generateDailyReport(dateStr = null) {
        const range = getDateRange(dateStr);
        const allClothes = Storage.getAllClothes();

        const receivedClothes = allClothes.filter(c => {
            const createdDate = new Date(c.createdAt);
            return createdDate >= range.start && createdDate <= range.end;
        });

        const pickedClothes = allClothes.filter(c => {
            if (c.status !== 'completed') return false;
            const logs = Storage.getLogsByClothingId(c.id);
            const completedLog = logs.find(l => l.toStatus === 'completed');
            if (!completedLog) return false;
            const completedDate = new Date(completedLog.createdAt);
            return completedDate >= range.start && completedDate <= range.end;
        });

        const totalReceivedAmount = receivedClothes.reduce((sum, c) => sum + Number(c.amount || 0), 0);
        const totalReceivedPaid = receivedClothes.reduce((sum, c) => sum + Number(c.paidAmount || c.amount || 0), 0);
        const totalPickedAmount = pickedClothes.reduce((sum, c) => sum + Number(c.amount || 0), 0);
        const totalPickedPaid = pickedClothes.reduce((sum, c) => sum + Number(c.paidAmount || c.amount || 0), 0);

        const typeStats = {};
        receivedClothes.forEach(c => {
            if (!typeStats[c.type]) {
                typeStats[c.type] = { count: 0, amount: 0 };
            }
            typeStats[c.type].count += c.quantity;
            typeStats[c.type].amount += Number(c.amount || 0);
        });

        return {
            date: range.start.toLocaleDateString('zh-CN'),
            receivedCount: receivedClothes.length,
            pickedCount: pickedClothes.length,
            totalReceivedAmount,
            totalReceivedPaid,
            totalPickedAmount,
            totalPickedPaid,
            totalAmount: totalReceivedAmount,
            totalPaid: totalReceivedPaid,
            receivedClothes,
            pickedClothes,
            typeStats
        };
    }

    function getStatistics() {
        const allClothes = Storage.getAllClothes();
        const todayRange = getTodayRange();
        const overdueStats = OverdueManager.getOverdueStats();

        const todayReceived = allClothes.filter(c => {
            const createdDate = new Date(c.createdAt);
            return createdDate >= todayRange.start && createdDate <= todayRange.end;
        }).length;

        const todayPicked = allClothes.filter(c => {
            if (c.status !== 'completed') return false;
            const logs = Storage.getLogsByClothingId(c.id);
            const completedLog = logs.find(l => l.toStatus === 'completed');
            if (!completedLog) return false;
            const completedDate = new Date(completedLog.createdAt);
            return completedDate >= todayRange.start && completedDate <= todayRange.end;
        }).length;

        const statusStats = {};
        StateManager.getAllStatuses().forEach(status => {
            statusStats[status.value] = allClothes.filter(c => c.status === status.value).length;
        });

        const totalAmount = allClothes.reduce((sum, c) => sum + Number(c.amount || 0), 0);
        const totalPaid = allClothes.reduce((sum, c) => sum + Number(c.paidAmount || c.amount || 0), 0);

        return {
            todayReceived,
            todayPicked,
            todayAmount: allClothes
                .filter(c => {
                    const createdDate = new Date(c.createdAt);
                    return createdDate >= todayRange.start && createdDate <= todayRange.end;
                })
                .reduce((sum, c) => sum + Number(c.amount || 0), 0),
            todayPaid: allClothes
                .filter(c => {
                    const createdDate = new Date(c.createdAt);
                    return createdDate >= todayRange.start && createdDate <= todayRange.end;
                })
                .reduce((sum, c) => sum + Number(c.paidAmount || c.amount || 0), 0),
            statusStats,
            overdueStats,
            totalClothes: allClothes.length,
            totalAmount,
            totalPaid
        };
    }

    function renderReport(report) {
        document.getElementById('report-received-count').textContent = report.receivedCount;
        document.getElementById('report-picked-count').textContent = report.pickedCount;
        document.getElementById('report-amount').textContent = `¥${report.totalAmount.toFixed(2)}`;
        document.getElementById('report-paid').textContent = `¥${report.totalPaid.toFixed(2)}`;

        renderDetailTable('received-detail-table', report.receivedClothes, 'received');
        renderDetailTable('picked-detail-table', report.pickedClothes, 'picked');
    }

    function renderDetailTable(tableId, clothes, type) {
        const tbody = document.querySelector(`#${tableId} tbody`);
        if (!tbody) return;

        if (!clothes || clothes.length === 0) {
            tbody.innerHTML = `
                <tr>
                    <td colspan="8" style="text-align: center; padding: 24px; color: var(--text-secondary);">
                        暂无数据
                    </td>
                </tr>
            `;
            return;
        }

        tbody.innerHTML = clothes.map(c => {
            const dateField = type === 'received' ? c.createdAt : (() => {
                const logs = Storage.getLogsByClothingId(c.id);
                const completedLog = logs.find(l => l.toStatus === 'completed');
                return completedLog ? completedLog.createdAt : '';
            })();

            const formattedDate = dateField ? new Date(dateField).toLocaleString('zh-CN', {
                year: 'numeric',
                month: '2-digit',
                day: '2-digit',
                hour: '2-digit',
                minute: '2-digit'
            }) : '-';

            return `
                <tr>
                    <td>${c.pickupCode}</td>
                    <td>${c.type}</td>
                    <td>${c.color}</td>
                    <td>${c.quantity}</td>
                    <td>${c.customerPhone}</td>
                    <td>${type === 'received' ? c.pickupDate : formattedDate}</td>
                    <td>¥${Number(c.amount || 0).toFixed(2)}</td>
                    <td>¥${Number(c.paidAmount || c.amount || 0).toFixed(2)}</td>
                </tr>
            `;
        }).join('');
    }

    function getMonthlyReport(year, month) {
        const startDate = new Date(year, month - 1, 1);
        const endDate = new Date(year, month, 0, 23, 59, 59);
        const clothes = Storage.getClothesByDateRange(startDate, endDate);

        const dailyStats = {};
        clothes.forEach(c => {
            const date = new Date(c.createdAt).getDate();
            if (!dailyStats[date]) {
                dailyStats[date] = { received: 0, picked: 0, amount: 0 };
            }
            dailyStats[date].received++;
            dailyStats[date].amount += Number(c.amount || 0);
        });

        return {
            year,
            month,
            totalClothes: clothes.length,
            totalAmount: clothes.reduce((sum, c) => sum + Number(c.amount || 0), 0),
            dailyStats
        };
    }

    return {
        generateDailyReport,
        getStatistics,
        renderReport,
        getMonthlyReport
    };
})();
