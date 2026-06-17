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
        const invalidRows = [];
        const priceList = Pricing.getPriceList();

        if (!jsonData || jsonData.length === 0) {
            errors.push('Excel文件中没有数据');
            return { validData, errors, invalidRows };
        }

        jsonData.forEach((row, index) => {
            const rowNum = index + 2;
            const rowData = { ...row, _rowNum: rowNum, _errors: [] };
            
            const type = String(row['衣物类型'] || row['type'] || '').trim();
            const color = String(row['颜色'] || row['color'] || '').trim();
            const quantity = parseInt(row['数量'] || row['quantity']) || 0;
            const customerPhone = String(row['客户电话'] || row['customerPhone'] || '').trim();
            const pickupDateRaw = row['取衣日期'] || row['pickupDate'] || '';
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

            let parsedDate = null;
            if (!pickupDateRaw && pickupDateRaw !== 0) {
                rowErrors.push('取衣日期不能为空');
            } else {
                parsedDate = parseExcelDate(pickupDateRaw);
                if (!parsedDate || isNaN(parsedDate.getTime())) {
                    rowErrors.push(`取衣日期格式不正确"${pickupDateRaw}"`);
                }
            }

            rowData._errors = rowErrors;

            if (rowErrors.length > 0) {
                errors.push(`第${rowNum}行：${rowErrors.join('；')}`);
                invalidRows.push(rowData);
            } else {
                const amount = Pricing.calculatePrice(type, quantity);
                validData.push({
                    type,
                    color,
                    quantity,
                    customerPhone,
                    pickupDate: formatDate(parsedDate),
                    pickupDateRaw,
                    remark,
                    amount,
                    paidAmount: amount,
                    _rowNum: rowNum
                });
            }
        });

        return { validData, errors, invalidRows, totalRows: jsonData.length };
    }

    function parseExcelDate(dateValue) {
        if (dateValue === null || dateValue === undefined || dateValue === '') {
            return null;
        }

        if (dateValue instanceof Date) {
            return dateValue;
        }
        
        if (typeof dateValue === 'number') {
            const epoch = new Date(Date.UTC(1899, 11, 30));
            return new Date(epoch.getTime() + dateValue * 86400000);
        }

        const dateStr = String(dateValue).trim();

        const date = new Date(dateStr);
        if (!isNaN(date.getTime())) {
            return date;
        }

        const formats = [
            /^(\d{4})-(\d{1,2})-(\d{1,2})$/,
            /^(\d{4})\/(\d{1,2})\/(\d{1,2})$/,
            /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/,
            /^(\d{4})年(\d{1,2})月(\d{1,2})日$/,
            /^(\d{1,2})月(\d{1,2})日$/,
            /^(\d{4})(\d{2})(\d{2})$/
        ];

        for (const format of formats) {
            const match = dateStr.match(format);
            if (match) {
                let year, month, day;
                
                if (format === formats[2]) {
                    month = parseInt(match[1]) - 1;
                    day = parseInt(match[2]);
                    year = parseInt(match[3]);
                } else if (format === formats[4]) {
                    month = parseInt(match[1]) - 1;
                    day = parseInt(match[2]);
                    year = new Date().getFullYear();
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

        const cleanStr = dateStr.replace(/[年月.\s]/g, '-').replace(/日/g, '').replace(/-+/g, '-');
        const simpleMatch = cleanStr.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
        if (simpleMatch) {
            const parsed = new Date(parseInt(simpleMatch[1]), parseInt(simpleMatch[2]) - 1, parseInt(simpleMatch[3]));
            if (!isNaN(parsed.getTime())) {
                return parsed;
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
            const amount = Number(item.amount || 0);
            const paidAmount = Number(item.paidAmount || amount);
            
            const clothing = Storage.saveClothing({
                type: item.type,
                color: item.color,
                quantity: Number(item.quantity || 1),
                customerPhone: item.customerPhone,
                pickupDate: item.pickupDate,
                remark: item.remark || '',
                amount,
                paidAmount,
                paymentMethod: item.paymentMethod || 'cash',
                isSettled: paidAmount >= amount,
                debtRemark: item.debtRemark || '',
                pickupCode,
                status: 'received'
            });

            Storage.addLog({
                clothingId: clothing.id,
                fromStatus: null,
                toStatus: 'received',
                operator,
                remark: 'Excel批量导入'
            });

            savedClothes.push(clothing);
        });

        return savedClothes;
    }

    function renderImportPreview(validatedData) {
        const { validData, invalidRows, totalRows } = validatedData;
        const tbody = document.querySelector('#import-preview-table tbody');
        if (!tbody) return '';

        if (!validData && !invalidRows) {
            tbody.innerHTML = '<tr><td colspan="7" style="text-align:center;padding:20px;">暂无数据</td></tr>';
            return;
        }

        const allRows = [
            ...invalidRows.map(r => ({ ...r, _isInvalid: true })),
            ...validData.map(r => ({ ...r, _isInvalid: false }))
        ].sort((a, b) => a._rowNum - b._rowNum);

        tbody.innerHTML = allRows.map(row => {
            const errorClass = row._isInvalid ? 'import-error-row' : '';
            const errors = row._errors || [];
            const errorText = errors.length > 0 ? errors.join('；') : '';

            return `
                <tr class="${errorClass}">
                    <td>${row._rowNum}</td>
                    <td>${row.type || ''}</td>
                    <td>${row.color || ''}</td>
                    <td>${row.quantity || ''}</td>
                    <td>${row.customerPhone || ''}</td>
                    <td>${row.pickupDate || row.pickupDateRaw || ''}</td>
                    <td>¥${Number(row.amount || 0).toFixed(2)}</td>
                </tr>
                ${errorText ? `
                <tr class="import-error-detail">
                    <td colspan="7" style="color: #e74c3c; background: #fdf2f2; padding: 8px 16px;">
                        <i class="fas fa-exclamation-circle"></i> 错误：${errorText}
                    </td>
                </tr>
                ` : ''}
            `;
        }).join('');

        return {
            validCount: validData.length,
            invalidCount: invalidRows.length,
            totalCount: totalRows
        };
    }

    function exportInvalidRows(invalidRows, filename = null) {
        if (typeof XLSX === 'undefined') {
            showToast('Excel导出库未加载', 'error');
            return false;
        }

        if (!invalidRows || invalidRows.length === 0) {
            showToast('没有可导出的错误数据', 'warning');
            return false;
        }

        const ERROR_HEADERS = [
            { key: '_rowNum', label: '原行号' },
            { key: 'type', label: '衣物类型' },
            { key: 'color', label: '颜色' },
            { key: 'quantity', label: '数量' },
            { key: 'customerPhone', label: '客户电话' },
            { key: 'pickupDateRaw', label: '取衣日期' },
            { key: 'remark', label: '备注' },
            { key: '_errors', label: '错误原因' }
        ];

        const exportData = invalidRows.map(row => {
            const out = {};
            ERROR_HEADERS.forEach(header => {
                let value = row[header.key];
                if (header.key === '_errors' && Array.isArray(value)) {
                    value = value.join('；');
                }
                if (value === null || value === undefined) {
                    value = '';
                }
                out[header.label] = value;
            });
            return out;
        });

        const ws = XLSX.utils.json_to_sheet(exportData);
        const wb = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(wb, ws, '待修正数据');

        const today = new Date();
        const dateStr = today.getFullYear() +
            String(today.getMonth() + 1).padStart(2, '0') +
            String(today.getDate()).padStart(2, '0') +
            String(today.getHours()).padStart(2, '0') +
            String(today.getMinutes()).padStart(2, '0');
        const finalFilename = filename || `导入错误修正_${dateStr}.xlsx`;

        XLSX.writeFile(wb, finalFilename);
        showToast('错误行已导出，请修正后重新导入', 'success');
        return true;
    }

    return {
        exportToExcel,
        exportAllToExcel,
        importFromExcel,
        validateImportData,
        saveImportedData,
        renderImportPreview,
        parseExcelDate,
        exportInvalidRows
    };
})();
