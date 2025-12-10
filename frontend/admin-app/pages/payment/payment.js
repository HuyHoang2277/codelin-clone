document.addEventListener("DOMContentLoaded", async () => {
    
    if (typeof loadComponent === "function") {
        await loadComponent("sidebar-placeholder", "../../components/sidebar.html");
        await loadComponent("header-placeholder", "../../components/header.html");
    }
    if (typeof setupHeaderActions === "function") setupHeaderActions();
    
    document.getElementById("nav-payments")?.classList.add("active");

    const token = getToken();
    if (!token) { 
        window.location.href = "../login/index.html"; 
        return; 
    }

    const tableBody = document.getElementById("payment-table-body");
    const refreshBtn = document.getElementById("refreshBtn");
    
    const totalRevEl = document.getElementById("total-revenue");
    const successCountEl = document.getElementById("success-count");
    const pendingCountEl = document.getElementById("pending-count");

    async function loadData() {
        tableBody.innerHTML = `<tr><td colspan="7" class="text-center loading-row"><i class="fas fa-spinner fa-spin"></i> Đang đồng bộ dữ liệu...</td></tr>`;

        try {
            const [paymentRes, userRes] = await Promise.all([
                fetch(API_ENDPOINT.PAYMENT.GET_ALL, { 
                    headers: { "Authorization": "Bearer " + token } 
                }),
                fetch(API_ENDPOINT.USER.GET_ALL, { 
                    headers: { "Authorization": "Bearer " + token } 
                }) 
            ]);

            if (!paymentRes.ok) throw new Error("Lỗi tải danh sách giao dịch");
            
            const payments = await paymentRes.json();
            
            let usersMap = new Map();
            if (userRes.ok) {
                const users = await userRes.json();
                users.forEach(u => {
                    const uid = u.accountId || u.id; 
                    usersMap.set(uid, u);
                });
            }

            renderTable(payments, usersMap);
            calculateStats(payments);

        } catch (e) {
            console.error(e);
            tableBody.innerHTML = `<tr><td colspan="7" class="text-center" style="color:red; padding:20px;">Lỗi: ${e.message}</td></tr>`;
        }
    }

    function renderTable(payments, usersMap) {
        if (!payments || payments.length === 0) {
            tableBody.innerHTML = `<tr><td colspan="7" class="text-center" style="padding:30px;">Chưa có giao dịch nào</td></tr>`;
            return;
        }

        let html = "";
        payments.forEach(p => {
            const user = usersMap.get(p.userId) || { fullName: "Không xác định", email: `ID: ${p.userId}` };
            
            const amountFormatted = new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' }).format(p.amount);
            
            const date = new Date(p.createdAt).toLocaleString('vi-VN');

            let statusClass = "status-pending";
            let statusText = "Chờ xử lý";
            
            if (p.status === "SUCCESS") {
                statusClass = "status-success";
                statusText = "Thành công";
            } else if (p.status === "FAILED") {
                statusClass = "status-failed";
                statusText = "Thất bại";
            }

            html += `
                <tr>
                    <td class="font-mono">${p.transactionNo || '---'}</td>
                    <td>
                        <div class="user-cell">
                            <span class="user-name">${user.fullName || user.username || "User"}</span>
                            <span class="user-email">${user.email}</span>
                        </div>
                    </td>
                    <td><span class="course-id">#${p.courseId}</span></td>
                    <td class="amount-cell">${amountFormatted}</td>
                    <td>${p.bankCode || '-'}</td>
                    <td style="color:#666">${date}</td>
                    <td><span class="badge-status ${statusClass}">${statusText}</span></td>
                </tr>
            `;
        });
        tableBody.innerHTML = html;
    }

    function calculateStats(payments) {
        let totalRevenue = 0;
        let successCount = 0;
        let pendingCount = 0;

        payments.forEach(p => {
            if (p.status === 'SUCCESS') {
                totalRevenue += p.amount;
                successCount++;
            }
            if (p.status === 'PENDING') {
                pendingCount++;
            }
        });

        totalRevEl.textContent = new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' }).format(totalRevenue);
        successCountEl.textContent = successCount;
        pendingCountEl.textContent = pendingCount;
    }

    refreshBtn.addEventListener("click", loadData);

    loadData();
});