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

        const receivedPieces = receivedClothes.reduce((sum, c) => sum + Number(c.quantity || 1), 0);
        const pickedPieces = pickedClothes.reduce((sum, c) => sum + Number(c.quantity || 1), 0);

        const totalReceivedAmount = receivedClothes.reduce((sum, c) => sum + Number(c.amount || 0), 0);
        const totalReceivedPaid = receivedClothes.reduce((sum, c) => sum + Number(c.paidAmount || c.amount || 0), 0);
        const totalPickedAmount = pickedClothes.reduce((sum, c) => sum + Number(c.amount || 0), 0);
        const totalPickedPaid = pickedClothes.reduce((sum, c) => sum + Number(c.paidAmount || c.amount || 0), 0);

        const typeStats = {};
        receivedClothes.forEach(c => {
            if (!typeStats[c.type]) {
                typeStats[c.type] = { pieces: 0, amount: 0, orders: 0 };
            }
            typeStats[c.type].pieces += c.quantity;
            typeStats[c.type].orders += 1;
            typeStats[c.type].amount += Number(c.amount || 0);
        });

        const paymentStats = {};
        StateManager.getPaymentMethods().forEach(pm => {
            paymentStats[pm.value] = { label: pm.label, pieces: 0, amount: 0, orders: 0 };
        });
        pickedClothes.forEach(c => {
            const pm = c.paymentMethod || 'cash';
            if (!paymentStats[pm]) {
                paymentStats[pm] = { label: pm, pieces: 0, amount: 0, orders: 0 };
            }
            paymentStats[pm].pieces += Number(c.quantity || 1);
            paymentStats[pm].orders += 1;
            paymentStats[pm].amount += Number(c.paidAmount || c.amount || 0);
        });

        const unsettledCount = pickedClothes.filter(c => c.isSettled === false).length;
        const unsettledAmount = pickedClothes
            .filter(c => c.isSettled === false)
            .reduce((sum, c) => sum + (Number(c.amount || 0) - Number(c.paidAmount || 0)), 0);

        return {
            date: range.start.toLocaleDateString('zh-CN'),
            receivedOrders: receivedClothes.length,
            receivedPieces,
            pickedOrders: pickedClothes.length,
            pickedPieces,
            totalReceivedAmount,
            totalReceivedPaid,
            totalPickedAmount,
            totalPickedPaid,
            totalAmount: totalReceivedAmount,
            totalPaid: totalReceivedPaid,
            receivedClothes,
            pickedClothes,
            typeStats,
            paymentStats,
            unsettledCount,
            unsettledAmount
        };
    }

    function getStatistics() {
        const allClothes = Storage.getAllClothes();
        const todayRange = getTodayRange();
        const overdueStats = OverdueManager.getOverdueStats();

        const todayReceivedClothes = allClothes.filter(c => {
            const createdDate = new Date(c.createdAt);
            return createdDate >= todayRange.start && createdDate <= todayRange.end;
        });

        const todayPickedClothes = allClothes.filter(c => {
            if (c.status !== 'completed') return false;
            const logs = Storage.getLogsByClothingId(c.id);
            const completedLog = logs.find(l => l.toStatus === 'completed');
            if (!completedLog) return false;
            const completedDate = new Date(completedLog.createdAt);
            return completedDate >= todayRange.start && completedDate <= todayRange.end;
        });

        const todayReceivedOrders = todayReceivedClothes.length;
        const todayReceivedPieces = todayReceivedClothes.reduce((sum, c) => sum + Number(c.quantity || 1), 0);
        const todayPickedOrders = todayPickedClothes.length;
        const todayPickedPieces = todayPickedClothes.reduce((sum, c) => sum + Number(c.quantity || 1), 0);

        const statusStats = {};
        StateManager.getAllStatuses().forEach(status => {
            const clothes = allClothes.filter(c => c.status === status.value);
            statusStats[status.value] = {
                orders: clothes.length,
                pieces: clothes.reduce((sum, c) => sum + Number(c.quantity || 1), 0)
            };
        });

        const totalAmount = allClothes.reduce((sum, c) => sum + Number(c.amount || 0), 0);
        const totalPaid = allClothes.reduce((sum, c) => sum + Number(c.paidAmount || c.amount || 0), 0);

        return {
            todayReceivedOrders,
            todayReceivedPieces,
            todayPickedOrders,
            todayPickedPieces,
            todayReceived: todayReceivedOrders,
            todayPicked: todayPickedOrders,
            todayAmount: todayReceivedClothes.reduce((sum, c) => sum + Number(c.amount || 0), 0),
            todayPaid: todayReceivedClothes.reduce((sum, c) => sum + Number(c.paidAmount || c.amount || 0), 0),
            statusStats,
            overdueStats,
            totalClothes: allClothes.length,
            totalPieces: allClothes.reduce((sum, c) => sum + Number(c.quantity || 1), 0),
            totalAmount,
            totalPaid
        };
    }

    function renderReport(report) {
        document.getElementById('report-received-count').textContent = `${report.receivedOrders} 单 / ${report.receivedPieces} 件`;
        document.getElementById('report-picked-count').textContent = `${report.pickedOrders} 单 / ${report.pickedPieces} 件`;
        document.getElementById('report-amount').textContent = `¥${report.totalAmount.toFixed(2)}`;
        document.getElementById('report-paid').textContent = `¥${report.totalPaid.toFixed(2)}`;

        renderPaymentSummary(report.paymentStats, report.unsettledCount, report.unsettledAmount);
        renderDetailTable('received-detail-table', report.receivedClothes, 'received');
        renderDetailTable('picked-detail-table', report.pickedClothes, 'picked');
    }

    function renderPaymentSummary(paymentStats, unsettledCount, unsettledAmount) {
        const container = document.getElementById('payment-summary');
        if (!container) return;

        let html = '<div class="payment-summary">';
        html += '<h4>收款方式汇总</h4>';
        html += '<div class="payment-grid">';

        Object.keys(paymentStats).forEach(key => {
            const stat = paymentStats[key];
            if (stat.orders > 0) {
                html += `
                    <div class="payment-item">
                        <div class="payment-label">${stat.label}</div>
                        <div class="payment-count">${stat.orders} 单 / ${stat.pieces} 件</div>
                        <div class="payment-amount">¥${stat.amount.toFixed(2)}</div>
                    </div>
                `;
            }
        });

        if (unsettledCount > 0) {
            html += `
                <div class="payment-item unsettled">
                    <div class="payment-label">未结清</div>
                    <div class="payment-count">${unsettledCount} 单</div>
                    <div class="payment-amount">¥${unsettledAmount.toFixed(2)}</div>
                </div>
            `;
        }

        html += '</div></div>';
        container.innerHTML = html;
    }

    function renderDetailTable(tableId, clothes, type) {
        const tbody = document.querySelector(`#${tableId} tbody`);
        if (!tbody) return;

        const isPickedTable = type === 'picked';

        if (!clothes || clothes.length === 0) {
            const colSpan = isPickedTable ? 10 : 8;
            tbody.innerHTML = `
                <tr>
                    <td colspan="${colSpan}" style="text-align: center; padding: 24px; color: var(--text-secondary);">
                        暂无数据
                    </td>
                </tr>
            `;
            return;
        }

        const thead = document.querySelector(`#${tableId} thead tr`);
        if (thead && isPickedTable && thead.children.length < 10) {
            thead.innerHTML = `
                <th>取衣码</th>
                <th>衣物类型</th>
                <th>颜色</th>
                <th>数量</th>
                <th>客户电话</th>
                <th>取衣时间</th>
                <th>应收金额</th>
                <th>实收金额</th>
                <th>付款方式</th>
                <th>结清状态</th>
            `;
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

            const baseRow = `
                <tr>
                    <td>${c.pickupCode}</td>
                    <td>${c.type}</td>
                    <td>${c.color}</td>
                    <td>${c.quantity}</td>
                    <td>${c.customerPhone}</td>
                    <td>${type === 'received' ? c.pickupDate : formattedDate}</td>
                    <td>¥${Number(c.amount || 0).toFixed(2)}</td>
                    <td>¥${Number(c.paidAmount || c.amount || 0).toFixed(2)}</td>
            `;

            if (isPickedTable) {
                const paymentLabel = c.paymentMethod ? StateManager.getPaymentMethodLabel(c.paymentMethod) : '-';
                const settledClass = c.isSettled === false ? 'unsettled' : 'settled';
                const settledText = c.isSettled === false ? '未结清' : '已结清';
                return baseRow + `
                    <td>${paymentLabel}</td>
                    <td><span class="status-badge ${settledClass}">${settledText}</span></td>
                </tr>`;
            }

            return baseRow + '</tr>';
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
