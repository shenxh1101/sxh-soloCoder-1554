const MockData = (function() {
    const CLOTHING_TYPES = ['外套', '西服', '裙装', '羽绒服', '衬衫', '裤子', '大衣'];
    const COLORS = ['白色', '黑色', '灰色', '蓝色', '红色', '粉色'];
    const STATUSES = ['received', 'washing', 'ironing', 'checking', 'ready', 'completed'];
    const PHONE_PREFIXES = ['138', '139', '158', '159', '188', '189', '136', '137'];

    function randomPhone() {
        const prefix = PHONE_PREFIXES[Math.floor(Math.random() * PHONE_PREFIXES.length)];
        const suffix = Math.floor(10000000 + Math.random() * 90000000).toString();
        return prefix + suffix;
    }

    function randomDate(daysFromNow) {
        const date = new Date();
        date.setDate(date.getDate() + daysFromNow);
        return date.toISOString().split('T')[0];
    }

    function randomDateTime(daysFromNow) {
        const date = new Date();
        date.setDate(date.getDate() + daysFromNow);
        date.setHours(Math.floor(Math.random() * 12) + 9, Math.floor(Math.random() * 60), 0, 0);
        return date.toISOString();
    }

    function generateMockClothing(status, daysOffset = 0) {
        const type = CLOTHING_TYPES[Math.floor(Math.random() * CLOTHING_TYPES.length)];
        const color = COLORS[Math.floor(Math.random() * COLORS.length)];
        const quantity = Math.floor(Math.random() * 3) + 1;
        const amount = Pricing.calculatePrice(type, quantity);

        return {
            pickupCode: CodeGenerator.generatePickupCode(),
            type,
            color,
            quantity,
            customerPhone: randomPhone(),
            pickupDate: randomDate(daysOffset),
            amount,
            paidAmount: amount,
            status,
            remark: Math.random() > 0.7 ? '客户要求小心处理' : '',
            createdAt: randomDateTime(-Math.floor(Math.random() * 5)),
            updatedAt: new Date().toISOString()
        };
    }

    function generateStatusLogs(clothing) {
        const logs = [];
        const statusIndex = STATUSES.indexOf(clothing.status);
        
        let prevStatus = null;
        for (let i = 0; i <= statusIndex; i++) {
            const currentStatus = STATUSES[i];
            if (prevStatus !== null) {
                logs.push({
                    clothingId: clothing.id,
                    fromStatus: prevStatus,
                    toStatus: currentStatus,
                    operator: '系统初始化',
                    createdAt: randomDateTime(-Math.floor(Math.random() * 3))
                });
            }
            prevStatus = currentStatus;
        }
        
        return logs;
    }

    function initMockData(force = false) {
        const existingData = Storage.getAllClothes();
        if (existingData.length > 0 && !force) {
            console.log('已有数据，跳过mock数据初始化');
            return false;
        }

        if (force) {
            Storage.clearAllData();
        }

        const mockClothes = [];

        mockClothes.push({ ...generateMockClothing('received', 3), id: Storage.generateId() });
        mockClothes.push({ ...generateMockClothing('received', 2), id: Storage.generateId() });
        mockClothes.push({ ...generateMockClothing('received', 4), id: Storage.generateId() });

        mockClothes.push({ ...generateMockClothing('washing', 3), id: Storage.generateId() });
        mockClothes.push({ ...generateMockClothing('washing', 2), id: Storage.generateId() });
        mockClothes.push({ ...generateMockClothing('washing', 3), id: Storage.generateId() });

        mockClothes.push({ ...generateMockClothing('ironing', 2), id: Storage.generateId() });
        mockClothes.push({ ...generateMockClothing('ironing', 1), id: Storage.generateId() });

        mockClothes.push({ ...generateMockClothing('checking', 1), id: Storage.generateId() });
        mockClothes.push({ ...generateMockClothing('checking', 2), id: Storage.generateId() });

        mockClothes.push({ ...generateMockClothing('ready', -1), id: Storage.generateId() });
        mockClothes.push({ ...generateMockClothing('ready', 0), id: Storage.generateId() });
        mockClothes.push({ ...generateMockClothing('ready', -2), id: Storage.generateId() });

        mockClothes.push({ ...generateMockClothing('completed', -5), id: Storage.generateId() });
        mockClothes.push({ ...generateMockClothing('completed', -3), id: Storage.generateId() });

        localStorage.setItem('dry_cleaning_clothes', JSON.stringify(mockClothes));

        const allLogs = [];
        mockClothes.forEach(clothing => {
            const logs = generateStatusLogs(clothing);
            logs.forEach(log => {
                allLogs.push({
                    ...log,
                    id: Storage.generateId()
                });
            });
        });

        localStorage.setItem('dry_cleaning_logs', JSON.stringify(allLogs));

        console.log(`已初始化 ${mockClothes.length} 条mock衣物数据`);
        return true;
    }

    function clearMockData() {
        Storage.clearAllData();
        console.log('已清除所有数据');
    }

    return {
        initMockData,
        clearMockData,
        generateMockClothing
    };
})();
