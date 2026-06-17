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
        clearAllData
    };
})();
