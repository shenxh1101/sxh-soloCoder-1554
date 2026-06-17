const Storage = (function() {
    const CLOTHES_KEY = 'dry_cleaning_clothes';
    const LOGS_KEY = 'dry_cleaning_logs';
    const SETTINGS_KEY = 'dry_cleaning_settings';

    function generateId() {
        return Date.now().toString(36) + Math.random().toString(36).substr(2);
    }

    function getAllClothes() {
        const data = localStorage.getItem(CLOTHES_KEY);
        return data ? JSON.parse(data) : [];
    }

    function saveAllClothes(clothes) {
        localStorage.setItem(CLOTHES_KEY, JSON.stringify(clothes));
    }

    function saveClothing(clothing) {
        const clothes = getAllClothes();
        const newClothing = {
            id: generateId(),
            ...clothing,
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString()
        };
        clothes.push(newClothing);
        saveAllClothes(clothes);
        return newClothing;
    }

    function getClothingById(id) {
        const clothes = getAllClothes();
        return clothes.find(c => c.id === id);
    }

    function getClothingByPickupCode(code) {
        const clothes = getAllClothes();
        return clothes.find(c => c.pickupCode === code);
    }

    function getClothingByPhone(phone) {
        const clothes = getAllClothes();
        return clothes.filter(c => c.customerPhone.includes(phone));
    }

    function getClothingByStatus(status) {
        const clothes = getAllClothes();
        return clothes.filter(c => c.status === status);
    }

    function updateClothing(id, updates) {
        const clothes = getAllClothes();
        const index = clothes.findIndex(c => c.id === id);
        if (index !== -1) {
            clothes[index] = {
                ...clothes[index],
                ...updates,
                updatedAt: new Date().toISOString()
            };
            saveAllClothes(clothes);
            return clothes[index];
        }
        return null;
    }

    function deleteClothing(id) {
        const clothes = getAllClothes();
        const filtered = clothes.filter(c => c.id !== id);
        saveAllClothes(filtered);
        return filtered.length !== clothes.length;
    }

    function getClothesByDateRange(startDate, endDate, field = 'createdAt') {
        const clothes = getAllClothes();
        return clothes.filter(c => {
            const date = new Date(c[field]);
            return date >= startDate && date <= endDate;
        });
    }

    function getAllLogs() {
        const data = localStorage.getItem(LOGS_KEY);
        return data ? JSON.parse(data) : [];
    }

    function saveAllLogs(logs) {
        localStorage.setItem(LOGS_KEY, JSON.stringify(logs));
    }

    function addLog(log) {
        const logs = getAllLogs();
        const newLog = {
            id: generateId(),
            ...log,
            createdAt: new Date().toISOString()
        };
        logs.push(newLog);
        saveAllLogs(logs);
        return newLog;
    }

    function getLogsByClothingId(clothingId) {
        const logs = getAllLogs();
        return logs
            .filter(l => l.clothingId === clothingId)
            .sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt));
    }

    function getSettings() {
        const data = localStorage.getItem(SETTINGS_KEY);
        return data ? JSON.parse(data) : getDefaultSettings();
    }

    function getDefaultSettings() {
        return {
            priceList: {
                '外套': 35,
                '西服': 50,
                '裙装': 30,
                '羽绒服': 80,
                '衬衫': 20,
                '裤子': 25,
                '大衣': 60
            },
            shopName: '洁净干洗店',
            shopPhone: '400-888-8888',
            shopAddress: '北京市朝阳区xxx街道xxx号'
        };
    }

    function saveSettings(settings) {
        localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
    }

    function getPriceList() {
        const settings = getSettings();
        return settings.priceList;
    }

    function clearAllData() {
        localStorage.removeItem(CLOTHES_KEY);
        localStorage.removeItem(LOGS_KEY);
    }

    function getCustomerProfile(phone) {
        const allClothes = getAllClothes();
        const customerClothes = allClothes.filter(c => c.customerPhone === phone);

        if (customerClothes.length === 0) {
            return null;
        }

        const orderIdentifiers = new Set();
        customerClothes.forEach(c => {
            if (c.orderNo) {
                orderIdentifiers.add('order_' + c.orderNo);
            } else {
                orderIdentifiers.add('single_' + c.id);
            }
        });
        const totalOrders = orderIdentifiers.size;

        const totalPieces = customerClothes.reduce((sum, c) => sum + (Number(c.quantity) || 0), 0);
        const totalAmount = customerClothes.reduce((sum, c) => sum + (Number(c.amount) || 0), 0);
        const totalPaidAmount = customerClothes.reduce((sum, c) => sum + (Number(c.paidAmount) || 0), 0);

        const unpickedClothes = customerClothes.filter(c => c.status !== 'completed');
        const unpickedPieces = unpickedClothes.reduce((sum, c) => sum + (Number(c.quantity) || 0), 0);
        const unpickedAmount = unpickedClothes.reduce((sum, c) => sum + (Number(c.amount) || 0), 0);

        const debtClothes = customerClothes.filter(c => !c.isSettled);
        const totalDebt = debtClothes.reduce((sum, c) => {
            const amt = Number(c.amount || 0) - Number(c.paidAmount || 0);
            return sum + Math.max(0, amt);
        }, 0);

        const overdueClothes = customerClothes.filter(c => OverdueManager && typeof OverdueManager.isOverdue === 'function' 
            ? OverdueManager.isOverdue(c) 
            : (new Date(c.pickupDate) < new Date() && c.status !== 'completed'));

        const sortedClothes = [...customerClothes].sort((a, b) => 
            new Date(b.createdAt) - new Date(a.createdAt)
        );

        const lastVisit = sortedClothes.length > 0 ? sortedClothes[0].createdAt : null;

        return {
            phone,
            totalOrders,
            totalClothes: customerClothes.length,
            totalPieces,
            totalAmount,
            totalPaidAmount,
            unpickedCount: unpickedClothes.length,
            unpickedPieces,
            unpickedAmount,
            debtCount: debtClothes.length,
            totalDebt,
            overdueCount: overdueClothes.length,
            lastVisit,
            allClothes: sortedClothes,
            unpickedClothes: unpickedClothes.sort((a, b) => new Date(a.pickupDate) - new Date(b.pickupDate)),
            debtClothes
        };
    }

    function getAllCustomerProfiles() {
        const allClothes = getAllClothes();
        const phoneMap = new Map();

        allClothes.forEach(c => {
            if (c.customerPhone) {
                phoneMap.set(c.customerPhone, (phoneMap.get(c.customerPhone) || 0) + 1);
            }
        });

        const profiles = [];
        phoneMap.forEach((count, phone) => {
            const profile = getCustomerProfile(phone);
            if (profile) {
                profiles.push(profile);
            }
        });

        return profiles.sort((a, b) => b.totalOrders - a.totalOrders);
    }

    function getClothesByOrderNo(orderNo) {
        const allClothes = getAllClothes();
        return allClothes.filter(c => c.orderNo === orderNo)
            .sort((a, b) => (a.orderIndex || 0) - (b.orderIndex || 0));
    }

    return {
        generateId,
        getAllClothes,
        saveClothing,
        getClothingById,
        getClothingByPickupCode,
        getClothingByPhone,
        getClothingByStatus,
        updateClothing,
        deleteClothing,
        getClothesByDateRange,
        addLog,
        getLogsByClothingId,
        getSettings,
        saveSettings,
        getPriceList,
        clearAllData,
        getCustomerProfile,
        getAllCustomerProfiles,
        getClothesByOrderNo
    };
})();
