const ReceiptManager = (function() {
    function generateReceiptHTML(clothing, qrCodeDataUrl = null) {
        const settings = Storage.getSettings();
        const statusInfo = StateManager.getStatusInfo(clothing.status);
        
        const formatDate = (dateStr) => {
            const date = new Date(dateStr);
            return date.toLocaleDateString('zh-CN', {
                year: 'numeric',
                month: '2-digit',
                day: '2-digit',
                hour: '2-digit',
                minute: '2-digit'
            });
        };

        let qrCodeHTML = '';
        if (qrCodeDataUrl) {
            qrCodeHTML = `<div class="qr-code"><img src="${qrCodeDataUrl}" alt="取衣码二维码" style="width: 100px; height: 100px;"></div>`;
        }

        return `
            <div class="receipt-content" id="print-receipt-content">
                <div class="receipt-header">
                    <h3>${settings.shopName}</h3>
                    <p>电话：${settings.shopPhone}</p>
                    <p>${settings.shopAddress}</p>
                </div>
                
                <div style="text-align: center; margin: 12px 0;">
                    <h4 style="margin: 0; font-size: 14px;">取 衣 小 票</h4>
                </div>
                
                ${qrCodeHTML}
                
                <div style="margin: 12px 0;">
                    <div class="receipt-row">
                        <span>取衣码：</span>
                        <span style="font-weight: bold; font-size: 14px;">${clothing.pickupCode}</span>
                    </div>
                    <div class="receipt-row">
                        <span>衣物类型：</span>
                        <span>${clothing.type}</span>
                    </div>
                    <div class="receipt-row">
                        <span>颜色：</span>
                        <span>${clothing.color}</span>
                    </div>
                    <div class="receipt-row">
                        <span>数量：</span>
                        <span>${clothing.quantity} 件</span>
                    </div>
                    <div class="receipt-row">
                        <span>客户电话：</span>
                        <span>${clothing.customerPhone}</span>
                    </div>
                    <div class="receipt-row">
                        <span>收衣时间：</span>
                        <span>${formatDate(clothing.createdAt)}</span>
                    </div>
                    <div class="receipt-row">
                        <span>约定取衣日期：</span>
                        <span>${clothing.pickupDate}</span>
                    </div>
                </div>
                
                <div style="border-top: 1px dashed #999; padding-top: 12px; margin-top: 12px;">
                    <div class="receipt-row">
                        <span>应收金额：</span>
                        <span style="color: #e63946; font-weight: bold; font-size: 14px;">¥${Number(clothing.amount).toFixed(2)}</span>
                    </div>
                    <div class="receipt-row">
                        <span>实收金额：</span>
                        <span style="font-weight: bold;">¥${Number(clothing.paidAmount || clothing.amount).toFixed(2)}</span>
                    </div>
                    <div class="receipt-row">
                        <span>当前状态：</span>
                        <span style="color: ${statusInfo.color}; font-weight: bold;">${statusInfo.label}</span>
                    </div>
                </div>
                
                ${clothing.remark ? `
                <div style="margin-top: 12px; padding-top: 12px; border-top: 1px dashed #999;">
                    <div class="receipt-row">
                        <span>备注：</span>
                        <span>${clothing.remark}</span>
                    </div>
                </div>
                ` : ''}
                
                <div class="receipt-footer">
                    <p>请妥善保管此小票，取衣时请出示</p>
                    <p>感谢您的惠顾！</p>
                </div>
            </div>
        `;
    }

    function generateQRCode(text, elementId) {
        return new Promise((resolve, reject) => {
            const element = document.getElementById(elementId);
            if (!element) {
                reject(new Error('Element not found'));
                return;
            }

            const qrUrl = `https://api.qrserver.com/v1/create-qr-code/?size=120x120&margin=1&data=${encodeURIComponent(text)}`;
            element.innerHTML = `<img src="${qrUrl}" alt="取衣码二维码" style="width:100px;height:100px;">`;
            resolve(qrUrl);
        });
    }

    function asyncGenerateQRCodeDataUrl(text) {
        return new Promise((resolve) => {
            const qrUrl = `https://api.qrserver.com/v1/create-qr-code/?size=120x120&margin=1&data=${encodeURIComponent(text)}`;
            resolve(qrUrl);
        });
    }

    function showReceiptModal(clothing) {
        return new Promise(async (resolve) => {
            const modal = document.getElementById('receipt-modal');
            const modalBody = document.getElementById('receipt-modal-body');
            
            try {
                const qrCodeDataUrl = await asyncGenerateQRCodeDataUrl(clothing.pickupCode);
                modalBody.innerHTML = generateReceiptHTML(clothing, qrCodeDataUrl);
            } catch (e) {
                modalBody.innerHTML = generateReceiptHTML(clothing);
            }
            
            modal.classList.add('active');
            resolve(true);
        });
    }

    function printReceipt() {
        const printContent = document.getElementById('print-receipt-content');
        if (!printContent) {
            showToast('没有可打印的内容', 'error');
            return;
        }

        const printWindow = window.open('', '_blank', 'width=400,height=600');
        printWindow.document.write(`
            <!DOCTYPE html>
            <html>
            <head>
                <title>取衣小票</title>
                <style>
                    body {
                        font-family: 'Courier New', monospace;
                        font-size: 12px;
                        line-height: 1.8;
                        padding: 20px;
                        max-width: 300px;
                        margin: 0 auto;
                    }
                    .receipt-header, .receipt-footer {
                        text-align: center;
                    }
                    .receipt-header {
                        border-bottom: 1px dashed #999;
                        padding-bottom: 10px;
                        margin-bottom: 10px;
                    }
                    .receipt-footer {
                        border-top: 1px dashed #999;
                        padding-top: 10px;
                        margin-top: 10px;
                    }
                    .receipt-row {
                        display: flex;
                        justify-content: space-between;
                    }
                    .qr-code {
                        text-align: center;
                        margin: 10px 0;
                    }
                    .qr-code img {
                        width: 100px;
                        height: 100px;
                    }
                    h3, h4 {
                        margin: 5px 0;
                    }
                </style>
            </head>
            <body>
                ${printContent.innerHTML}
            </body>
            </html>
        `);
        
        printWindow.document.close();
        printWindow.focus();
        setTimeout(() => {
            printWindow.print();
            printWindow.close();
        }, 250);
    }

    return {
        generateReceiptHTML,
        generateQRCode,
        asyncGenerateQRCodeDataUrl,
        showReceiptModal,
        printReceipt
    };
})();
