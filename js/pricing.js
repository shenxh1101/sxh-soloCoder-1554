const Pricing = (function() {
    function getPriceByType(type) {
        const priceList = Storage.getPriceList();
        return priceList[type] || 0;
    }

    function calculatePrice(type, quantity) {
        const unitPrice = getPriceByType(type);
        return unitPrice * quantity;
    }

    function getPriceList() {
        return Storage.getPriceList();
    }

    function getClothingTypes() {
        const priceList = getPriceList();
        return Object.keys(priceList).map(type => ({
            type,
            price: priceList[type]
        }));
    }

    function updatePrice(type, price) {
        const settings = Storage.getSettings();
        settings.priceList[type] = price;
        Storage.saveSettings(settings);
    }

    function addClothingType(type, price) {
        const settings = Storage.getSettings();
        settings.priceList[type] = price;
        Storage.saveSettings(settings);
    }

    function removeClothingType(type) {
        const settings = Storage.getSettings();
        delete settings.priceList[type];
        Storage.saveSettings(settings);
    }

    return {
        getPriceByType,
        calculatePrice,
        getPriceList,
        getClothingTypes,
        updatePrice,
        addClothingType,
        removeClothingType
    };
})();
