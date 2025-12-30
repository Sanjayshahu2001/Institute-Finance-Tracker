/* --- Sidebar & Navigation Logic --- */
function toggleSidebar() {
    const sidebar = document.querySelector('.sidebar');
    const overlay = document.getElementById('sidebarOverlay');
    sidebar.classList.toggle('open');
    
    if (sidebar.classList.contains('open')) {
        overlay.classList.add('active');
        overlay.style.display = 'block';
    } else {
        overlay.classList.remove('active');
        overlay.style.display = 'none';
    }
}

function showSection(id) {
    document.querySelectorAll('.page-section').forEach(s => s.classList.remove('active'));
    document.querySelectorAll('.nav-menu li').forEach(l => l.classList.remove('active'));
    
    const target = document.getElementById(id);
    if(target) target.classList.add('active');
    
    const navItem = document.getElementById('nav-' + id);
    if(navItem) navItem.classList.add('active');

    const titles = {
        'dashboard': 'Financial Overview',
        'income': 'Income Management',
        'expense': 'Expense Tracking',
        'reports': 'Audit & Reports'
    };
    document.getElementById('pageTitle').innerText = titles[id] || 'Dashboard';

    if (window.innerWidth <= 768) {
        toggleSidebar();
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
}

/* --- UPI/Bank Transfer Selection Logic --- */
function toggleUpiField(type) {
    const mode = document.getElementById(type + 'Mode').value;
    const upiGroup = document.getElementById(type + 'UpiGroup');
    
    if (mode === 'UPI' || mode === 'Bank Transfer') {
        upiGroup.style.display = 'flex';
    } else {
        upiGroup.style.display = 'none';
    }
}

/* --- FILTER MODE TOGGLE (Monthly vs Yearly) --- */
function toggleFilterMode() {
    const type = document.getElementById('reportType').value;
    const monthInput = document.getElementById('monthFilter');
    const yearInput = document.getElementById('yearFilter');

    if (type === 'monthly') {
        monthInput.style.display = 'block';
        yearInput.style.display = 'none';
    } else {
        monthInput.style.display = 'none';
        yearInput.style.display = 'block';
    }
    updateDashboard();
}

/* --- Dashboard Logic (Calculates Date Ranges) --- */
let myChart;

async function updateDashboard() {
    document.getElementById('loader').style.display = 'flex';
    
    const reportType = document.getElementById('reportType').value;
    const selectedBranch = document.getElementById('branchSelector').value;
    
    // Fetch Data
    const incomeData = await getFromSheet("Income");
    const expenseData = await getFromSheet("Expenses");

    let inTotal = 0, outTotal = 0;
    const reportBody = document.getElementById('reportTableBody');
    reportBody.innerHTML = "";

    // --- CALCULATE START & END DATES ---
    let startDate, endDate;
    
    if (reportType === 'monthly') {
        const monthVal = document.getElementById('monthFilter').value; // e.g., "2024-10"
        startDate = new Date(monthVal + "-01");
        // End date is last day of that month
        endDate = new Date(startDate.getFullYear(), startDate.getMonth() + 1, 0);
    } else {
        // Yearly Logic (Financial Year: 1 April to 31 March)
        const yearVal = parseInt(document.getElementById('yearFilter').value); // e.g., 2024
        startDate = new Date(yearVal, 3, 1); // 1st April of selected year (Month index 3 is April)
        endDate = new Date(yearVal + 1, 2, 31); // 31st March of next year
    }

    // Helper to check if a transaction date falls in range
    const isDateInRange = (dateStr) => {
        if (!dateStr) return false;
        const txnDate = new Date(dateStr);
        // Reset time to ensure accurate date comparison
        txnDate.setHours(0,0,0,0);
        
        // Adjust start/end times for comparison
        const s = new Date(startDate); s.setHours(0,0,0,0);
        const e = new Date(endDate); e.setHours(23,59,59,999);
        
        return txnDate >= s && txnDate <= e;
    };

    // Combine & Process Data
    let allTransactions = [];

    const processTransaction = (item, type) => {
        const branchMatch = selectedBranch === 'All' || item.Branch === selectedBranch;
        
        if (branchMatch && isDateInRange(item.Date)) {
            const amount = parseFloat(item.Amount || 0);
            if (type === 'Income') {
                inTotal += amount;
            } else {
                outTotal += amount;
            }
            item.type = type;
            allTransactions.push(item);
        }
    };

    incomeData.forEach(item => processTransaction(item, 'Income'));
    expenseData.forEach(item => processTransaction(item, 'Expense'));

    // Sort mixed transactions by date (Newest First)
    allTransactions.sort((a,b) => new Date(b.Date) - new Date(a.Date));

    // Render Table
    if (allTransactions.length === 0) {
        reportBody.innerHTML = `<tr><td colspan="6" style="text-align:center; padding: 20px;">No records found for this period.</td></tr>`;
    }

    allTransactions.forEach(item => {
        const cleanDate = item.Date.split('T')[0];
        const isIncome = item.type === 'Income';
        
        const row = `
            <tr>
                <td>
                    ${cleanDate}
                    <br><small style="color:#888; font-size: 0.75rem;">${item.Time || ''}</small>
                </td>
                <td>
                    ${isIncome ? (item.Name || 'Student Fee') : item.Description} 
                    <br><small style="color:#aaa">${isIncome ? (item.Course || '') : item.Category}</small>
                    <span style="font-size:0.7rem; background:#eee; padding:2px 6px; border-radius:4px; margin-left:5px;">${item.Branch || 'N/A'}</span>
                </td>
                <td><span class="${isIncome ? 'badge-income' : 'badge-expense'}">${isIncome ? 'Income' : 'Expense'}</span></td>
                <td style="font-weight:600; color:var(--text-dark)">${isIncome ? '+' : '-'}₹${parseFloat(item.Amount).toLocaleString()}</td>
                <td>${item.Mode}</td>
            </tr>
        `;
        reportBody.innerHTML += row;
    });

    document.getElementById('totalIncomeDisplay').innerText = `₹${inTotal.toLocaleString()}`;
    document.getElementById('totalExpenseDisplay').innerText = `₹${outTotal.toLocaleString()}`;
    document.getElementById('netBalanceDisplay').innerText = `₹${(inTotal - outTotal).toLocaleString()}`;

    renderChart(inTotal, outTotal);
    document.getElementById('loader').style.display = 'none';
}

function renderChart(inTotal, outTotal) {
    const ctx = document.getElementById('mainChart').getContext('2d');
    
    const incomeGrad = ctx.createLinearGradient(0, 0, 0, 400);
    incomeGrad.addColorStop(0, 'rgba(108, 92, 231, 0.5)');
    incomeGrad.addColorStop(1, 'rgba(108, 92, 231, 0.0)');

    const expenseGrad = ctx.createLinearGradient(0, 0, 0, 400);
    expenseGrad.addColorStop(0, 'rgba(214, 48, 49, 0.5)');
    expenseGrad.addColorStop(1, 'rgba(214, 48, 49, 0.0)');

    if(myChart) myChart.destroy();

    myChart = new Chart(ctx, {
        type: 'line',
        data: {
            labels: ['Week 1', 'Week 2', 'Week 3', 'Week 4'],
            datasets: [
                {
                    label: 'Income',
                    data: [inTotal * 0.2, inTotal * 0.5, inTotal * 0.8, inTotal],
                    borderColor: '#6C5CE7',
                    backgroundColor: incomeGrad,
                    borderWidth: 3,
                    fill: true,
                    tension: 0.4
                },
                {
                    label: 'Expenses',
                    data: [outTotal * 0.1, outTotal * 0.3, outTotal * 0.6, outTotal],
                    borderColor: '#d63031',
                    backgroundColor: expenseGrad,
                    borderWidth: 3,
                    fill: true,
                    tension: 0.4
                }
            ]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: { position: 'top' }
            },
            scales: {
                y: {
                    beginAtZero: true,
                    grid: { color: 'rgba(0,0,0,0.05)' }
                },
                x: {
                    grid: { display: false }
                }
            }
        }
    });
}

/* --- INCOME Form Submission --- */
document.getElementById('incomeForm').onsubmit = async (e) => {
    e.preventDefault();
    document.getElementById('loader').style.display = 'flex';
    
    const currentTime = new Date().toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: true });

    let modeValue = document.getElementById('iMode').value;
    if(modeValue === 'UPI' || modeValue === 'Bank Transfer') {
        const owner = document.getElementById('iUpiName').value;
        modeValue = `${modeValue} (${owner})`;
    }

    const payload = {
        type: "Income",
        values: [
            document.getElementById('iDate').value,
            document.getElementById('iName').value,
            document.getElementById('iCourse').value,
            document.getElementById('iAmount').value,
            modeValue, 
            document.getElementById('iStaff').value,
            document.getElementById('iBranch').value,
            currentTime
        ]
    };
    
    await postToSheet(payload);
    alert(`Income Added Successfully via ${modeValue}!`);
    e.target.reset();
    document.getElementById('iUpiGroup').style.display = 'none';
    updateDashboard();
};

/* --- EXPENSE Form Submission --- */
document.getElementById('expenseForm').onsubmit = async (e) => {
    e.preventDefault();
    document.getElementById('loader').style.display = 'flex';
    
    const currentTime = new Date().toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: true });

    let modeValue = document.getElementById('eMode').value;
    if(modeValue === 'UPI' || modeValue === 'Bank Transfer') {
        const owner = document.getElementById('eUpiName').value;
        modeValue = `${modeValue} (${owner})`;
    }

    const payload = {
        type: "Expenses",
        values: [
            document.getElementById('eDate').value,
            document.getElementById('eCategory').value,
            document.getElementById('eDesc').value,
            document.getElementById('eAmount').value,
            modeValue,
            document.getElementById('ePaidTo').value,
            document.getElementById('eBranch').value,
            currentTime
        ]
    };
    
    await postToSheet(payload);
    alert(`Expense Recorded Successfully via ${modeValue}!`);
    e.target.reset();
    document.getElementById('eUpiGroup').style.display = 'none';
    updateDashboard();
};

/* --- CSV Export --- */
function downloadCSV() {
    let csv = "Date,Time,Details,Branch,Type,Amount,Mode\n";
    document.querySelectorAll("#reportTableBody tr").forEach(tr => {
        let row = [];
        tr.querySelectorAll("td").forEach(td => {
            row.push(td.innerText.replace(/\n/g, ' ').replace('₹',''));
        });
        csv += row.join(",") + "\n";
    });
    
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    
    const reportType = document.getElementById('reportType').value;
    let fileName = "";
    if(reportType === 'monthly') {
        fileName = `Finance_Report_${document.getElementById('monthFilter').value}.csv`;
    } else {
        fileName = `Finance_Report_FY_${document.getElementById('yearFilter').value}.csv`;
    }

    a.download = fileName;
    a.click();
}

/* --- PDF Export Logic (Updated for Yearly FY) --- */
function downloadPDF() {
    const { jsPDF } = window.jspdf;
    const doc = new jsPDF();

    // 1. Get Current Filters & Totals
    const branch = document.getElementById('branchSelector').value;
    const reportType = document.getElementById('reportType').value;
    
    let periodText = "";
    let fileNameDate = "";

    if (reportType === 'monthly') {
        const monthRaw = document.getElementById('monthFilter').value; // Format: YYYY-MM
        const dateObj = new Date(monthRaw + '-01');
        periodText = dateObj.toLocaleString('default', { month: 'long', year: 'numeric' });
        fileNameDate = monthRaw;
    } else {
        const yearVal = document.getElementById('yearFilter').value;
        const nextYear = parseInt(yearVal) + 1;
        periodText = `FY ${yearVal}-${nextYear} (1 Apr - 31 Mar)`;
        fileNameDate = `FY_${yearVal}_${nextYear}`;
    }

    // Fix Currency Symbol
    const totalIncome = document.getElementById('totalIncomeDisplay').innerText.replace(/₹/g, 'Rs. ');
    const totalExpense = document.getElementById('totalExpenseDisplay').innerText.replace(/₹/g, 'Rs. ');
    const netBalance = document.getElementById('netBalanceDisplay').innerText.replace(/₹/g, 'Rs. ');

    // --- PDF DESIGN START ---

    // 2. Header Section
    doc.setFillColor(155, 26, 160); // Purple Color
    doc.rect(0, 0, 210, 40, 'F'); // Header Background

    doc.setTextColor(255, 255, 255); // White Text
    doc.setFontSize(22);
    doc.text("FinanceFlow Balance Sheet", 14, 20);
    
    doc.setFontSize(12);
    doc.text("Generated by Codeline.AI", 14, 30);
    
    // Right Side Header Info
    doc.setFontSize(10);
    doc.text(`Report Date: ${new Date().toLocaleDateString()}`, 150, 20);
    doc.text(`Branch: ${branch}`, 150, 28);
    doc.text(`Period: ${periodText}`, 150, 36); // Shows Month or FY

    // 3. Summary Box
    doc.setTextColor(0, 0, 0); // Black Text
    doc.setFontSize(14);
    doc.text("Financial Summary", 14, 55);

    const summaryData = [
        ['Total Income', 'Total Expenses', 'Net Balance'],
        [totalIncome, totalExpense, netBalance]
    ];

    doc.autoTable({
        startY: 60,
        head: [summaryData[0]],
        body: [summaryData[1]],
        theme: 'grid',
        headStyles: { fillColor: [155, 26, 160], textColor: 255, fontStyle: 'bold' },
        bodyStyles: { fontSize: 12, cellPadding: 6 },
        columnStyles: {
            0: { textColor: [0, 184, 148], fontStyle: 'bold' }, // Green
            1: { textColor: [214, 48, 49], fontStyle: 'bold' }, // Red
            2: { textColor: [0, 0, 0], fontStyle: 'bold' }      // Black
        }
    });

    // 4. Transaction Details Table
    doc.text("Detailed Transactions", 14, doc.lastAutoTable.finalY + 15);

    const rows = [];
    document.querySelectorAll("#reportTableBody tr").forEach(tr => {
        let rowData = [];
        tr.querySelectorAll("td").forEach(td => {
            let cleanText = td.innerText.replace(/\n/g, ' ').replace(/₹/g, '').trim();
            rowData.push(cleanText);
        });
        rows.push(rowData);
    });

    doc.autoTable({
        startY: doc.lastAutoTable.finalY + 20,
        head: [['Date', 'Details', 'Type', 'Amount', 'Mode']],
        body: rows,
        theme: 'striped',
        headStyles: { fillColor: [45, 52, 54] },
        styles: { fontSize: 9 },
        didParseCell: function(data) {
            if (data.section === 'body' && data.column.index === 2) {
                if (data.cell.raw.includes('Income')) {
                    data.cell.styles.textColor = [0, 184, 148];
                } else {
                    data.cell.styles.textColor = [214, 48, 49];
                }
            }
            if (data.section === 'body' && data.column.index === 3) {
                data.cell.styles.halign = 'right';
            }
        }
    });

    // 5. Footer
    const pageCount = doc.internal.getNumberOfPages();
    for(let i = 1; i <= pageCount; i++) {
        doc.setPage(i);
        doc.setFontSize(10);
        doc.setTextColor(150);
        doc.text('Page ' + i + ' of ' + pageCount, 105, 290, null, null, "center");
    }

    // 6. Save File
    doc.save(`Balance_Sheet_${branch}_${fileNameDate}.pdf`);
}

/* --- Initialization --- */
window.onload = () => {
    // Set default month to current month
    document.getElementById('monthFilter').value = new Date().toISOString().slice(0, 7);
    
    // Set default year to current financial year logic
    const today = new Date();
    const currentYear = today.getFullYear();
    const currentMonth = today.getMonth(); // 0 = Jan, 3 = April
    
    // If we are in Jan, Feb, or March (e.g. 2025), the FY started in previous year (2024)
    const fyYear = currentMonth < 3 ? currentYear - 1 : currentYear;
    
    // Select the correct year in dropdown if it exists
    const yearSelect = document.getElementById('yearFilter');
    if (yearSelect.querySelector(`option[value="${fyYear}"]`)) {
        yearSelect.value = fyYear;
    }

    updateDashboard();
};