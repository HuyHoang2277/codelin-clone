// Biến global để giữ chart instance
let revenueChartInstance = null;

document.addEventListener("DOMContentLoaded", async () => {
    // 1. Layout & Auth
    if (typeof loadComponent === "function") {
        await Promise.all([
            loadComponent("sidebar-placeholder", "../../components/sidebar.html"),
            loadComponent("header-placeholder", "../../components/header.html")
        ]);
    }
    if (typeof setupHeaderActions === "function") setupHeaderActions();
    document.getElementById("nav-dashboard")?.classList.add("active");

    const token = getToken();
    if (!token) { window.location.href = "../login/index.html"; return; }

    // 2. Set Date
    document.getElementById("current-date").textContent = new Date().toLocaleDateString('vi-VN', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' });

    // 3. Init Data
    loadOverviewStats(token);
    
    // 4. Load Chart
    window.switchChart('WEEK'); 
});

// ================== 1. LOAD STATS ==================
async function loadOverviewStats(token) {
    try {
        const [users, courses, coupons, stats] = await Promise.all([
            fetchData(API_ENDPOINT.AUTH.GET_ALL_ACCOUNTS, token),
            fetchData(API_ENDPOINT.COURSE.GET_ALL_ADMIN, token),
            fetchData(API_ENDPOINT.COUPON.GET_ALL, token),
            fetchData(API_ENDPOINT.PAYMENT.GET_STATS, token)
        ]);

        animateValue("stat-users", 0, users.length || 0, 1000);
        animateValue("stat-courses", 0, courses.length || 0, 1000);
        animateValue("stat-coupons", 0, coupons.length || 0, 1000);

        // Revenue Stats
        const totalRev = stats.totalRevenue || 0;
        document.getElementById("stat-revenue").textContent = formatMoney(totalRev);

        const growth = stats.monthlyGrowth || 0;
        const trendEl = document.getElementById("revenue-badge");
        if(trendEl) {
            const isPos = growth >= 0;
            trendEl.className = `trend-badge ${isPos ? 'positive' : 'negative'}`;
            trendEl.innerHTML = `<i class="fas fa-arrow-${isPos ? 'up' : 'down'}"></i> ${Math.abs(growth).toFixed(1)}%`;
        }

        // [MỚI] Cập nhật Mini Stats
        // 1. Doanh thu
        document.getElementById("detail-revenue-this").textContent = formatMoney(stats.thisMonthRevenue);
        document.getElementById("detail-revenue-last").textContent = `vs ${formatMoney(stats.lastMonthRevenue)} tháng trước`;
        renderGrowthBadge("detail-revenue-growth", stats.monthlyGrowth);

        // 2. Đơn hàng
        document.getElementById("detail-orders-this").textContent = stats.thisMonthOrders || 0;
        document.getElementById("detail-orders-last").textContent = `vs ${stats.lastMonthOrders || 0} đơn tháng trước`;
        renderGrowthBadge("detail-orders-growth", stats.orderGrowth);

        // 3. Tổng bán
        document.getElementById("detail-total-sold").textContent = stats.totalCoursesSold || 0;

    } catch (e) { console.error("Stats error:", e); }
}

// ================== 2. LOAD CHART & TOP COURSES ==================
window.switchChart = async function(type) {
    const token = getToken();
    
    // UI Tabs
    document.querySelectorAll('.filter-btn').forEach(b => b.classList.remove('active'));
    if(type === 'WEEK') document.getElementById('btn-week').classList.add('active');
    if(type === 'MONTH') document.getElementById('btn-month').classList.add('active');

    try {
        const url = API_ENDPOINT.PAYMENT.GET_CHART(type);
        const res = await fetch(url, { headers: { "Authorization": "Bearer " + token } });
        
        if (res.ok) {
            const data = await res.json();
            
            // Update KPI
            document.getElementById("current-period-total").textContent = formatMoney(data.totalRevenue);
            
            const growthEl = document.getElementById("chart-growth");
            if(growthEl) {
                const g = data.growthRate || 0;
                growthEl.className = `growth-text ${g >= 0 ? 'up' : 'down'}`;
                growthEl.innerHTML = `<i class="fas fa-chart-line"></i> ${g >= 0 ? '+' : ''}${g.toFixed(1)}%`;
            }
            document.getElementById("chart-subtitle").textContent = data.comparisonLabel || "So sánh với kỳ trước";

            // Render
            renderComparisonChart(data);
            renderTopCourses(data.topCourses || []);
        } 
    } catch (e) { console.error("Chart error:", e); }
};

function renderComparisonChart(data) {
    const canvas = document.getElementById('revenueChart');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (revenueChartInstance) revenueChartInstance.destroy();

    // Gradient Premium
    const gradient = ctx.createLinearGradient(0, 0, 0, 300);
    gradient.addColorStop(0, 'rgba(79, 70, 229, 0.4)'); // Primary color with opacity
    gradient.addColorStop(1, 'rgba(79, 70, 229, 0.0)');

    revenueChartInstance = new Chart(ctx, {
        type: 'line',
        data: {
            labels: data.labels,
            datasets: [
                {
                    label: 'Kỳ này',
                    data: data.currentData,
                    borderColor: '#4f46e5',
                    backgroundColor: gradient,
                    borderWidth: 3,
                    tension: 0.4,
                    fill: true,
                    pointRadius: 4,
                    pointHoverRadius: 6,
                    pointBackgroundColor: '#fff',
                    pointBorderColor: '#4f46e5',
                    pointBorderWidth: 2
                },
                {
                    label: 'Kỳ trước',
                    data: data.previousData,
                    borderColor: '#cbd5e1',
                    borderWidth: 2,
                    borderDash: [6, 6],
                    tension: 0.4,
                    fill: false,
                    pointRadius: 0,
                    pointHoverRadius: 4
                }
            ]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            interaction: { mode: 'index', intersect: false },
            plugins: {
                tooltip: {
                    backgroundColor: 'rgba(17, 24, 39, 0.9)',
                    titleFont: { family: 'Plus Jakarta Sans', size: 13 },
                    bodyFont: { family: 'Plus Jakarta Sans', size: 13 },
                    padding: 12,
                    cornerRadius: 8,
                    callbacks: { label: (c) => ` ${c.dataset.label}: ${formatMoney(c.parsed.y)}` }
                },
                legend: { display: false } // Ẩn legend mặc định cho sạch
            },
            scales: {
                y: { 
                    beginAtZero: true, 
                    grid: { borderDash: [4, 4], color: '#f3f4f6' }, 
                    ticks: { 
                        font: { family: 'Plus Jakarta Sans', size: 11 },
                        callback: (v) => new Intl.NumberFormat('vi-VN', { notation: "compact" }).format(v) 
                    } 
                },
                x: { 
                    grid: { display: false },
                    ticks: { font: { family: 'Plus Jakarta Sans', size: 11 } }
                }
            }
        }
    });
}

function renderTopCourses(courses) {
    const container = document.getElementById("topCourseList");
    if (!container) return;

    if (!courses || courses.length === 0) {
        container.innerHTML = "<div class='loading-state'>Chưa có dữ liệu bán hàng.</div>";
        return;
    }

    let html = "";
    courses.forEach((c, index) => {
        const name = c.courseName || `Khóa học #${c.courseId}`;
        
        let rankClass = "rank-other";
        let rankIcon = index + 1;
        if (index === 0) { rankClass = "rank-1"; rankIcon = '<i class="fas fa-crown"></i>'; }
        if (index === 1) { rankClass = "rank-2"; }
        if (index === 2) { rankClass = "rank-3"; }

        html += `
            <div class="rank-item">
                <div class="rank-badge ${rankClass}">${rankIcon}</div>
                <div class="course-info">
                    <h4 title="${name}">${name}</h4>
                    <p>${c.totalSold} lượt mua</p>
                </div>
                <div class="sales-badge">
                    ${formatMoney(c.totalRevenue)}
                </div>
            </div>
        `;
    });
    container.innerHTML = html;
}

// --- UTILS ---
function animateValue(id, start, end, duration) {
    const obj = document.getElementById(id);
    if(!obj) return;
    let startTimestamp = null;
    const step = (timestamp) => {
        if (!startTimestamp) startTimestamp = timestamp;
        const progress = Math.min((timestamp - startTimestamp) / duration, 1);
        obj.innerHTML = Math.floor(progress * (end - start) + start);
        if (progress < 1) {
            window.requestAnimationFrame(step);
        }
    };
    window.requestAnimationFrame(step);
}

async function fetchData(url, token) {
    try {
        const res = await fetch(url, { headers: { "Authorization": "Bearer " + token } });
        if (!res.ok) return [];
        const data = await res.json();
        return data.content || data; 
    } catch(e) { return []; }
}

function formatMoney(num) {
    return new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' }).format(num || 0);
}

function renderGrowthBadge(elementId, value) {
    const el = document.getElementById(elementId);
    if (!el) return;
    
    const val = value || 0;
    const isUp = val >= 0;
    
    el.className = `mini-badge ${isUp ? 'badge-up' : 'badge-down'}`;
    el.innerHTML = `<i class="fas fa-arrow-${isUp ? 'up' : 'down'}"></i> ${Math.abs(val).toFixed(1)}%`;
}