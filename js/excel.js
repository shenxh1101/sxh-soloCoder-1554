const ExcelManager = (function() {
    const EXCEL_HEADERS = [
        { key: 'type', label: '衣物类型' },
        { key: 'color', label: '颜色' },
        { key: 'quantity', label: '数量' },
        { key: 'customerPhone', label: '客户电话' },
        { key: 'pickupDate', label: '取衣日期' },
        { key: 'remark', label: '备注' }
    ];

    const EXPORT_HEADERS = [
        { key: 'pickupCode', label: '取衣码' },
        { key: 'type', label: '衣物类型' },
        { key: 'color', label: '颜色' },
        { key: 'quantity', label: '数量' },
        { key: 'customerPhone', label: '客户电话' },
        { key: 'pickupDate', label: '取衣日期' },
        { key: 'status', label: '当前状态' },
        { key: 'amount', label: '应收金额' },
        { key: 'paidAmount', label: '实收金额' },
        { key: 'createdAt', label: '收衣时间' },
        { key: 'remark', label: '备注' }
    ];

    function exportToExcel(clothes, filename = null) {
        if (typeof XLSX === 'undefined') {
            showToast('Excel导出库未加载', 'error');
            return false;
        }

        if (!clothes || clothes.length === 0) {
            showToast('没有可导出的数据', 'warning');
            return false;
        }

        const exportData = clothes.map(clothing => {
            const row = {};
            EXPORT_HEADERS.forEach(header => {
                let value = clothing[header.key];
                if (header.key === 'status') {
                    value = StateManager.getStatusLabel(value);
                } else if (header.key === 'createdAt') {
                    value = formatDateTime(value);
                } else if (header.key === 'amount' || header.key === 'paidAmount') {
                    value = Number(value || 0).toFixed(2);
                }
                row[header.label] = value;
            });
            return row;
        });

        const worksheet = XLSX.utils.json_to_sheet(exportData);
        const workbook = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(workbook, worksheet, '衣物清单');

        worksheet['!cols'] = EXPORT_HEADERS.map(() => ({ wch: 15 }));

        const exportFilename = filename || `衣物清单_${formatDateForFilename()}.xlsx`;
        XLSX.writeFile(workbook, exportFilename);
        
        showToast(`成功导出 ${clothes.length} 条记录`, 'success');
        return true;
    }

    function exportAllToExcel() {
        const clothes = Storage.getAllClothes();
        return exportToExcel(clothes);
    }

    function importFromExcel(file) {
        return new Promise((resolve, reject) => {
            if (typeof XLSX === 'undefined') {
                reject(new Error('Excel导入库未加载'));
                return;
            }

            if (!file) {
                reject(new Error('请选择要导入的文件'));
                return;
            }

            const validExtensions = ['.xlsx', '.xls'];
            const fileName = file.name.toLowerCase();
            if (!validExtensions.some(ext => fileName.endsWith(ext))) {
                reject(new Error('请上传Excel文件（.xlsx或.xls格式）'));
                return;
            }

            const reader = new FileReader();
            reader.onload = function(e) {
                try {
                    const data = new Uint8Array(e.target.result);
                    const workbook = XLSX.read(data, { type: 'array' });
                    const firstSheetName = workbook.SheetNames[0];
                    const worksheet = workbook.Sheets[firstSheetName];
                    const jsonData = XLSX.utils.sheet_to_json(worksheet, { defval: '' });

                    const validatedData = validateImportData(jsonData);
                    
                    if (validatedData.errors.length > 0) {
                        reject(new Error(`数据验证失败：\n${validatedData.errors.join('\n')}`));
                        return;
                    }

                    resolve({
                        data: validatedData.validData,
                        count: validatedData.validData.length,
                        rawData: jsonData
                    });
                } catch (error) {
                    reject(new Error(`解析Excel文件失败：${error.message}`));
                }
            };

            reader.onerror = function() {
                reject(new Error('读取文件失败'));
            };

            reader.readAsArrayBuffer(file);
        });
    }

    function validateImportData(jsonData) {
        const errors = [];
        const validData = [];
        const priceList = Pricing.getPriceList();

        if (!jsonData || jsonData.length === 0) {
            errors.push('Excel文件中没有数据');
            return { validData, errors };
        }

        jsonData.forEach((row, index) => {
            const rowNum = index + 2;
            
            const type = row['衣物类型'] || row['type'] || '';
            const color = row['颜色'] || row['color'] || '';
            const quantity = parseInt(row['数量'] || row['quantity']) || 0;
            const customerPhone = String(row['客户电话'] || row['customerPhone'] || '').trim();
            const pickupDate = String(row['取衣日期'] || row['pickupDate'] || '').trim();
            const remark = String(row['备注'] || row['remark'] || '').trim();

            const rowErrors = [];

            if (!type) {
                rowErrors.push('衣物类型不能为空');
            } else if (!priceList[type]) {
                rowErrors.push(`衣物类型"${type}"不在价格表中`);
            }

            if (!color) {
                rowErrors.push('颜色不能为空');
            }

            if (!quantity || quantity <= 0) {
                rowErrors.push('数量必须大于0');
            }

            if (!customerPhone) {
                rowErrors.push('客户电话不能为空');
            } else if (!/^1[3-9]\d{9}$/.test(customerPhone)) {
                rowErrors.push('客户电话格式不正确');
            }

            if (!pickupDate) {
                rowErrors.push('取衣日期不能为空');
            } else {
                const date = parseExcelDate(pickupDate);
                if (!date || isNaN(date.getTime())) {
                    rowErrors.push('取衣日期格式不正确');
                }
            }

            if (rowErrors.length > 0) {
                errors.push(`第${rowNum}行：${rowErrors.join('；')}`);
            } else {
                const amount = Pricing.calculatePrice(type, quantity);
                validData.push({
                    type,
                    color,
                    quantity,
                    customerPhone,
                    pickupDate: formatDate(parseExcelDate(pickupDate)),
                    remark,
                    amount,
                    paidAmount: amount
                });
            }
        });

        return { validData, errors };
    }

    function parseExcelDate(dateValue) {
        if (dateValue instanceof Date) {
            return dateValue;
        }
        
        if (typeof dateValue === 'number') {
            const epoch = new Date(Date.UTC(1899, 11, 30));
            return new Date(epoch.getTime() + dateValue * 86400000);
        }

        const date = new Date(dateValue);
        if (!isNaN(date.getTime())) {
            return date;
        }

        const formats = [
            /^(\d{4})-(\d{1,2})-(\d{1,2})$/,
            /^(\d{4})\/(\d{1,2})\/(\d{1,2})$/,
            /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/
        ];

        for (const format of formats) {
            const match = String(dateValue).match(format);
            if (match) {
                let year, month, day;
                if (format === formats[2]) {
                    month = parseInt(match[1]) - 1;
                    day = parseInt(match[2]);
                    year = parseInt(match[3]);
                } else {
                    year = parseInt(match[1]);
                    month = parseInt(match[2]) - 1;
                    day = parseInt(match[3]);
                }
                const parsed = new Date(year, month, day);
                if (!isNaN(parsed.getTime())) {
                    return parsed;
                }
            }
        }

        return null;
    }

    function formatDate(date) {
        if (!date) return '';
        const year = date.getFullYear();
        const month = String(date.getMonth() + 1).padStart(2, '0');
        const day = String(date.getDate()).padStart(2, '0');
        return `${year}-${month}-${day}`;
    }

    function formatDateTime(dateStr) {
        if (!dateStr) return '';
        const date = new Date(dateStr);
        return date.toLocaleString('zh-CN', {
            year: 'numeric',
            month: '2-digit',
            day: '2-digit',
            hour: '2-digit',
            minute: '2-digit'
        });
    }

    function formatDateForFilename() {
        const now = new Date();
        const year = now.getFullYear();
        const month = String(now.getMonth() + 1).padStart(2, '0');
        const day = String(now.getDate()).padStart(2, '0');
        return `${year}${month}${day}`;
    }

    function saveImportedData(importData, operator = '批量导入') {
        const savedClothes = [];
        
        importData.forEach(item => {
            const pickupCode = CodeGenerator.generatePickupCode();
            const clothing = Storage.saveClothing({
                ...item,
                pickupCode,
                status: 'received'
            });

            Storage.addLog({
                clothingId: clothing.id,
                fromStatus: null,
                toStatus: 'received',
                operator
            });

            savedClothes.push(clothing);
        });

        return savedClothes;
    }

    return {
        exportToExcel,
        exportAllToExcel,
        importFromExcel,
        validateImportData,
        saveImportedData
    };
})();
