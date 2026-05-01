// Application State: Workspaces (Datasets)
let workspaces = JSON.parse(localStorage.getItem('bi_workspaces')) || [
    { id: 'ws_default', name: 'Dataset 1', entries: [] }
];
let activeWsId = localStorage.getItem('bi_active_ws') || workspaces[0].id;

function getActiveWorkspace() {
    return workspaces.find(w => w.id === activeWsId) || workspaces[0];
}

let entries = getActiveWorkspace().entries;
let filteredEntries = [];
let barChart, pieChart, lineChart;

// DOM Elements
const form = document.getElementById('dataForm');
const tableBody = document.getElementById('dataTableBody');
const filterMonth = document.getElementById('filterMonth');
const filterCategory = document.getElementById('filterCategory');
const themeToggle = document.getElementById('themeToggle');
const toastContainer = document.getElementById('toastContainer');

const entryCategory = document.getElementById('entryCategory');
const customCategoryInput = document.getElementById('customCategoryInput');
let datePickerInstance;

// Chart Global Settings
Chart.defaults.font.family = "'Inter', sans-serif";
Chart.defaults.color = '#94a3b8';

// Initialize
document.addEventListener('DOMContentLoaded', () => {
    // Initialize Flatpickr Month picker
    datePickerInstance = flatpickr("#entryDate", {
        plugins: [
            new monthSelectPlugin({
              shorthand: true, //defaults to false
              dateFormat: "Y-m", //defaults to "F Y"
              altFormat: "F Y", //defaults to "F Y"
            })
        ],
        altInput: true,
        allowInput: true
    });

    initTheme();
    renderTabs();
    updateFilters();
    applyFilters();
    
    // Simulate initial loading animation for skeletons
    setTimeout(() => {
        document.querySelectorAll('.skeleton').forEach(el => el.classList.add('d-none'));
        document.querySelectorAll('canvas').forEach(el => el.classList.remove('d-none'));
        if (filteredEntries.length > 0) {
            renderCharts();
        }
    }, 600);
});

// 1. Theme Handling (Dark Mode)
function initTheme() {
    const savedTheme = localStorage.getItem('theme') || 'light';
    document.documentElement.setAttribute('data-theme', savedTheme);
    updateThemeIcon(savedTheme);
    
    themeToggle.addEventListener('click', () => {
        const current = document.documentElement.getAttribute('data-theme');
        const next = current === 'light' ? 'dark' : 'light';
        document.documentElement.setAttribute('data-theme', next);
        localStorage.setItem('theme', next);
        updateThemeIcon(next);
        
        if (filteredEntries.length > 0) renderCharts();
    });
}

function updateThemeIcon(theme) {
    themeToggle.innerHTML = theme === 'dark' ? '<i class="fa-solid fa-sun"></i>' : '<i class="fa-solid fa-moon"></i>';
    
    // Update Flatpickr Theme CSS dynamically
    const fpLink = document.getElementById('flatpickr-theme-css');
    fpLink.href = theme === 'dark' 
        ? 'https://cdn.jsdelivr.net/npm/flatpickr/dist/themes/dark.css' 
        : 'https://cdn.jsdelivr.net/npm/flatpickr/dist/themes/light.css';
}

// 2. Tabs / Workspaces Management
function renderTabs() {
    const tabsContainer = document.getElementById('workspaceTabs');
    tabsContainer.innerHTML = '';
    
    workspaces.forEach(ws => {
        const li = document.createElement('li');
        li.className = 'nav-item';
        const isActive = ws.id === activeWsId ? 'active fw-bold' : '';
        
        li.innerHTML = `
            <a class="nav-link px-4 py-2 ${isActive}" href="#" onclick="switchWorkspace('${ws.id}')" style="border-radius: 12px 12px 0 0;">
                <i class="fa-solid fa-table me-2"></i> ${ws.name}
                ${workspaces.length > 1 ? `<span class="ms-2 text-danger" onclick="deleteWorkspace(event, '${ws.id}')" style="opacity: 0.6; cursor: pointer;">&times;</span>` : ''}
            </a>
        `;
        tabsContainer.appendChild(li);
    });

    const addLi = document.createElement('li');
    addLi.className = 'nav-item ms-1';
    addLi.innerHTML = `
        <a class="nav-link px-3 py-2 text-primary" href="#" onclick="createWorkspace()" style="border-radius: 12px 12px 0 0;" title="Create New Dataset">
            <i class="fa-solid fa-plus"></i>
        </a>
    `;
    tabsContainer.appendChild(addLi);
}

window.switchWorkspace = function(id) {
    activeWsId = id;
    entries = getActiveWorkspace().entries;
    saveData();
    renderTabs();
    updateFilters();
    applyFilters();
};

window.createWorkspace = function() {
    const name = prompt("Enter a name for the new dataset tab:");
    if (!name || name.trim() === '') return;
    
    const newWs = { id: 'ws_' + Date.now(), name: name.trim(), entries: [] };
    workspaces.push(newWs);
    activeWsId = newWs.id;
    entries = newWs.entries;
    
    saveData();
    renderTabs();
    updateFilters();
    applyFilters();
    showToast('New dataset created!', 'success');
};

window.deleteWorkspace = function(event, id) {
    event.stopPropagation();
    if (workspaces.length <= 1) return;
    if (!confirm("Are you sure you want to delete this dataset?")) return;
    
    workspaces = workspaces.filter(w => w.id !== id);
    if (activeWsId === id) {
        activeWsId = workspaces[0].id;
    }
    entries = getActiveWorkspace().entries;
    
    saveData();
    renderTabs();
    updateFilters();
    applyFilters();
    showToast('Dataset deleted.', 'warning');
};

function saveData() {
    const ws = workspaces.find(w => w.id === activeWsId);
    if (ws) ws.entries = entries;
    localStorage.setItem('bi_workspaces', JSON.stringify(workspaces));
    localStorage.setItem('bi_active_ws', activeWsId);
}

// 3. Form & Custom Category Handling
entryCategory.addEventListener('change', function() {
    if (this.value === 'Other') {
        customCategoryInput.classList.remove('d-none');
        customCategoryInput.required = true;
    } else {
        customCategoryInput.classList.add('d-none');
        customCategoryInput.required = false;
        customCategoryInput.value = '';
    }
});

form.addEventListener('submit', (e) => {
    e.preventDefault();
    const date = document.getElementById('entryDate').value;
    let category = entryCategory.value;
    const amount = parseFloat(document.getElementById('entryAmount').value);

    // Override with custom category if selected
    if (category === 'Other') {
        category = customCategoryInput.value.trim();
        if (!category) {
            showToast('Please enter a custom category name.', 'danger');
            return;
        }
    }

    if (date && category && !isNaN(amount)) {
        entries.push({ id: Date.now().toString(), date, category, amount });
        saveData();
        updateFilters();
        applyFilters();
        // Reset form but keep the selected date
        form.reset();
        datePickerInstance.setDate(date); 
        
        customCategoryInput.classList.add('d-none');
        customCategoryInput.required = false;
        showToast('Record added to current dataset!', 'success');
    } else {
        showToast('Invalid input data.', 'danger');
    }
});

window.deleteEntry = function(id) {
    entries = entries.filter(e => e.id !== id);
    saveData();
    updateFilters();
    applyFilters();
    showToast('Record deleted.', 'warning');
};

window.clearAllData = function() {
    if (!window.confirm("Are you sure you want to delete ALL data in this dataset?")) return;
    entries = [];
    saveData();
    updateFilters();
    applyFilters();
    showToast('Dataset wiped successfully.', 'warning');
}

// 4. Export Dashboard as Image
window.exportDashboard = function() {
    const dashboard = document.getElementById('dashboardContent');
    const exportBtn = document.getElementById('exportBtn');
    exportBtn.innerHTML = '<i class="fa-solid fa-spinner fa-spin me-2"></i> Exporting...';
    exportBtn.disabled = true;

    html2canvas(dashboard, {
        scale: 2,
        backgroundColor: document.documentElement.getAttribute('data-theme') === 'dark' ? '#0f172a' : '#ffffff',
    }).then(canvas => {
        const link = document.createElement('a');
        link.download = `InsightBoard_Dataset_${getActiveWorkspace().name}_${new Date().toISOString().slice(0,10)}.png`;
        link.href = canvas.toDataURL('image/png');
        link.click();
        
        exportBtn.innerHTML = '<i class="fa-solid fa-camera me-2"></i> Export Image';
        exportBtn.disabled = false;
        showToast('Dashboard exported successfully!', 'success');
    }).catch(err => {
        console.error("Export failed:", err);
        exportBtn.innerHTML = '<i class="fa-solid fa-camera me-2"></i> Export Image';
        exportBtn.disabled = false;
        showToast('Export failed. Please try again.', 'danger');
    });
};

// 5. Filtering Logic
filterMonth.addEventListener('change', applyFilters);
filterCategory.addEventListener('change', applyFilters);

function updateFilters() {
    const months = [...new Set(entries.map(e => e.date))].sort();
    const categories = [...new Set(entries.map(e => e.category))].sort();
    
    const currentMonth = filterMonth.value;
    const currentCategory = filterCategory.value;
    
    filterMonth.innerHTML = '<option value="All">All Months</option>';
    months.forEach(m => {
        const opt = document.createElement('option');
        opt.value = m;
        opt.textContent = m;
        filterMonth.appendChild(opt);
    });
    if (months.includes(currentMonth)) filterMonth.value = currentMonth;
    
    filterCategory.innerHTML = '<option value="All">All Categories</option>';
    categories.forEach(c => {
        const opt = document.createElement('option');
        opt.value = c;
        opt.textContent = c;
        filterCategory.appendChild(opt);
    });
    if (categories.includes(currentCategory)) filterCategory.value = currentCategory;
}

function applyFilters() {
    const m = filterMonth.value;
    const c = filterCategory.value;
    
    filteredEntries = entries.filter(e => {
        return (m === 'All' || e.date === m) && (c === 'All' || e.category === c);
    });
    
    renderTable();
    updateKPIs();
    
    if (filteredEntries.length > 0) {
        document.querySelectorAll('canvas').forEach(el => el.classList.remove('d-none'));
        renderCharts();
    }
}

// 6. Render Data Table
function renderTable() {
    tableBody.innerHTML = '';
    
    if (filteredEntries.length === 0) {
        tableBody.innerHTML = '<tr><td colspan="4" class="text-center text-muted py-3">No entries found.</td></tr>';
        return;
    }

    const displayEntries = [...filteredEntries].reverse();
    
    displayEntries.forEach(e => {
        const tr = document.createElement('tr');
        tr.innerHTML = `
            <td class="small fw-semibold">${e.date}</td>
            <td><span class="badge bg-secondary bg-opacity-10 text-secondary border border-secondary border-opacity-25">${e.category}</span></td>
            <td class="fw-bold small">$${e.amount.toLocaleString()}</td>
            <td><button class="btn btn-sm text-danger border-0 p-0" onclick="deleteEntry('${e.id}')" title="Delete"><i class="fa-solid fa-trash-can"></i></button></td>
        `;
        tableBody.appendChild(tr);
    });
}

// 7. KPI Count-Up Animation
function animateValue(obj, start, end, duration, isCurrency = false) {
    let startTimestamp = null;
    const step = (timestamp) => {
        if (!startTimestamp) startTimestamp = timestamp;
        const progress = Math.min((timestamp - startTimestamp) / duration, 1);
        const current = Math.floor(progress * (end - start) + start);
        obj.innerHTML = isCurrency ? '$' + current.toLocaleString() : current.toLocaleString();
        if (progress < 1) {
            window.requestAnimationFrame(step);
        } else {
            obj.innerHTML = isCurrency ? '$' + end.toLocaleString() : end.toLocaleString();
        }
    };
    window.requestAnimationFrame(step);
}

// Update KPIs and Empty State
function updateKPIs() {
    const emptyState = document.getElementById('emptyState');
    const chartsContainer = document.getElementById('chartsContainer');
    
    if (filteredEntries.length === 0) {
        emptyState.classList.remove('d-none');
        chartsContainer.classList.add('d-none');
        document.getElementById('kpiEntries').textContent = '0';
        document.getElementById('kpiRevenue').textContent = '$0';
        document.getElementById('kpiAvg').textContent = '$0';
        document.getElementById('kpiTop').textContent = '-';
        return;
    } else {
        emptyState.classList.add('d-none');
        chartsContainer.classList.remove('d-none');
    }

    const totalE = filteredEntries.length;
    const totalR = filteredEntries.reduce((sum, e) => sum + e.amount, 0);
    const avgR = totalE ? totalR / totalE : 0;
    
    const catTotals = {};
    filteredEntries.forEach(e => {
        catTotals[e.category] = (catTotals[e.category] || 0) + e.amount;
    });
    
    let topCat = '-';
    let maxR = -1;
    for (let [cat, rev] of Object.entries(catTotals)) {
        if (rev > maxR) { maxR = rev; topCat = cat; }
    }

    animateValue(document.getElementById('kpiEntries'), 0, totalE, 800);
    animateValue(document.getElementById('kpiRevenue'), 0, totalR, 800, true);
    animateValue(document.getElementById('kpiAvg'), 0, avgR, 800, true);
    document.getElementById('kpiTop').textContent = topCat;
}

// 8. Chart Rendering
function renderCharts() {
    const isDark = document.documentElement.getAttribute('data-theme') === 'dark';
    const textColor = isDark ? '#94a3b8' : '#64748b';
    const gridColor = isDark ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.05)';
    
    Chart.defaults.color = textColor;
    
    const monthlyTotals = {};
    const categoryTotals = {};
    
    filteredEntries.forEach(e => {
        monthlyTotals[e.date] = (monthlyTotals[e.date] || 0) + e.amount;
        categoryTotals[e.category] = (categoryTotals[e.category] || 0) + e.amount;
    });
    
    const sortedMonths = Object.keys(monthlyTotals).sort();
    const monthlyData = sortedMonths.map(m => monthlyTotals[m]);
    const pieLabels = Object.keys(categoryTotals);
    const pieData = pieLabels.map(l => categoryTotals[l]);

    const commonOptions = {
        responsive: true,
        maintainAspectRatio: false,
        animation: { duration: 600, easing: 'easeOutQuart' },
        plugins: { 
            legend: { display: false },
            tooltip: { backgroundColor: 'rgba(15, 23, 42, 0.9)', padding: 12, cornerRadius: 8 }
        },
        scales: {
            y: { beginAtZero: true, grid: { color: gridColor, drawBorder: false }, border: {display: false} },
            x: { grid: { display: false, drawBorder: false }, border: {display: false} }
        }
    };

    // --- Bar Chart ---
    const barCtx = document.getElementById('barChart').getContext('2d');
    if(barChart) barChart.destroy();
    
    const barGradient = barCtx.createLinearGradient(0,0,0,250);
    barGradient.addColorStop(0, 'rgba(59, 130, 246, 0.9)');
    barGradient.addColorStop(1, 'rgba(59, 130, 246, 0.2)');

    barChart = new Chart(barCtx, {
        type: 'bar',
        data: {
            labels: sortedMonths,
            datasets: [{
                data: monthlyData,
                backgroundColor: barGradient,
                hoverBackgroundColor: '#2563eb',
                borderRadius: 6,
                barThickness: 'flex',
                maxBarThickness: 45
            }]
        },
        options: commonOptions
    });

    // --- Pie Chart ---
    const pieCtx = document.getElementById('pieChart').getContext('2d');
    if(pieChart) pieChart.destroy();
    
    pieChart = new Chart(pieCtx, {
        type: 'doughnut',
        data: {
            labels: pieLabels,
            datasets: [{
                data: pieData,
                backgroundColor: ['#3b82f6', '#10b981', '#8b5cf6', '#f59e0b', '#ec4899', '#ef4444', '#06b6d4', '#84cc16'],
                borderWidth: isDark ? 2 : 0,
                borderColor: isDark ? '#1e293b' : '#fff',
                hoverOffset: 8
            }]
        },
        options: {
            responsive: true, maintainAspectRatio: false,
            animation: { duration: 600, animateScale: true },
            cutout: '75%',
            plugins: { 
                legend: { position: 'bottom', labels: { usePointStyle: true, padding: 15, font:{size:11} } },
                tooltip: { backgroundColor: 'rgba(15, 23, 42, 0.9)', padding: 10, cornerRadius: 8 }
            }
        }
    });

    // --- Line Chart ---
    const lineCtx = document.getElementById('lineChart').getContext('2d');
    if(lineChart) lineChart.destroy();
    
    lineChart = new Chart(lineCtx, {
        type: 'line',
        data: {
            labels: sortedMonths,
            datasets: [{
                data: monthlyData,
                borderColor: '#10b981',
                backgroundColor: (context) => {
                    const ctx = context.chart.ctx;
                    const gradient = ctx.createLinearGradient(0,0,0,250);
                    gradient.addColorStop(0, 'rgba(16, 185, 129, 0.3)');
                    gradient.addColorStop(1, 'rgba(16, 185, 129, 0.0)');
                    return gradient;
                },
                borderWidth: 3,
                fill: true,
                tension: 0.4,
                pointBackgroundColor: '#fff',
                pointBorderColor: '#10b981',
                pointRadius: 4,
                pointHoverRadius: 6
            }]
        },
        options: commonOptions
    });
}

// 9. Toast Feedback UI
function showToast(message, type='primary') {
    const toast = document.createElement('div');
    toast.className = `toast align-items-center text-bg-${type} border-0 show shadow-lg mb-2`;
    toast.setAttribute('role', 'alert');
    toast.innerHTML = `
        <div class="d-flex">
            <div class="toast-body fw-bold">
                <i class="fa-solid fa-circle-info me-2"></i> ${message}
            </div>
            <button type="button" class="btn-close btn-close-white me-2 m-auto" data-bs-dismiss="toast"></button>
        </div>
    `;
    toastContainer.appendChild(toast);
    setTimeout(() => {
        toast.classList.remove('show');
        setTimeout(() => toast.remove(), 300);
    }, 2500);
}

// Button Ripple CSS Inject
const style = document.createElement('style');
style.innerHTML = `
.ripple { position: relative; overflow: hidden; }
.ripple::after {
    content: ""; display: block; position: absolute; width: 100%; height: 100%; top: 0; left: 0; pointer-events: none;
    background-image: radial-gradient(circle, #fff 10%, transparent 10.01%);
    background-repeat: no-repeat; background-position: 50%; transform: scale(10, 10); opacity: 0; transition: transform .5s, opacity 1s;
}
.ripple:active::after { transform: scale(0, 0); opacity: .3; transition: 0s; }
`;
document.head.appendChild(style);
