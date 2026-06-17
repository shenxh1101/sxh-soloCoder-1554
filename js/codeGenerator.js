const CodeGenerator = (function() {
    function generatePickupCode() {
        const now = new Date();
        const year = now.getFullYear();
        const month = String(now.getMonth() + 1).padStart(2, '0');
        const day = String(now.getDate()).padStart(2, '0');
        const datePart = `${year}${month}${day}`;
        
        const randomPart = Math.floor(1000 + Math.random() * 9000);
        
        const code = `DC${datePart}${randomPart}`;
        
        if (isCodeExists(code)) {
            return generatePickupCode();
        }
        
        return code;
    }

    function isCodeExists(code) {
        return !!Storage.getClothingByPickupCode(code);
    }

    function validatePickupCode(code) {
        const pattern = /^DC\d{12}$/;
        return pattern.test(code);
    }

    function formatCode(code) {
        if (!code) return '';
        return code.toUpperCase().trim();
    }

    function parseCode(code) {
        if (!validatePickupCode(code)) {
            return null;
        }
        
        return {
            fullCode: code,
            prefix: code.substring(0, 2),
            datePart: code.substring(2, 10),
            randomPart: code.substring(10),
            date: new Date(
                parseInt(code.substring(2, 6)),
                parseInt(code.substring(6, 8)) - 1,
                parseInt(code.substring(8, 10))
            )
        };
    }

    function generateOrderNo() {
        const now = new Date();
        const year = now.getFullYear();
        const month = String(now.getMonth() + 1).padStart(2, '0');
        const day = String(now.getDate()).padStart(2, '0');
        const hour = String(now.getHours()).padStart(2, '0');
        const minute = String(now.getMinutes()).padStart(2, '0');
        const second = String(now.getSeconds()).padStart(2, '0');
        const datePart = `${year}${month}${day}${hour}${minute}${second}`;
        
        const randomPart = Math.floor(100 + Math.random() * 900);
        
        return `DD${datePart}${randomPart}`;
    }

    function validateOrderNo(orderNo) {
        const pattern = /^DD\d{20}$/;
        return pattern.test(orderNo);
    }

    return {
        generatePickupCode,
        isCodeExists,
        validatePickupCode,
        formatCode,
        parseCode,
        generateOrderNo,
        validateOrderNo
    };
})();
