document.addEventListener("DOMContentLoaded", async () => {
    
    // === 1. SETUP LAYOUT ===
    if (typeof loadComponent === "function") {
        await loadComponent("sidebar-placeholder", "../../components/sidebar.html");
        await loadComponent("header-placeholder", "../../components/header.html");
    }
    if (typeof setupHeaderActions === "function") setupHeaderActions();
    
    document.getElementById("nav-coupons")?.classList.add("active");

    // === 2. DOM ELEMENTS ===
    const tableBody = document.getElementById("coupon-table-body");
    const modal = document.getElementById("couponModal");
    const form = document.getElementById("couponForm");
    const openBtn = document.getElementById("openCreateModalBtn");
    const closeBtns = document.querySelectorAll(".close-btn, .close-btn-action");

    // Inputs
    const inpId = document.getElementById("cp-id");
    const inpCode = document.getElementById("cp-code");
    const inpPercent = document.getElementById("cp-percent");
    const inpAmount = document.getElementById("cp-amount");
    const inpMaxDisc = document.getElementById("cp-max-disc");
    const inpMinOrder = document.getElementById("cp-min-order");
    const inpStart = document.getElementById("cp-start");
    const inpEnd = document.getElementById("cp-end");
    const inpUsage = document.getElementById("cp-usage");

    const token = getToken();
    if (!token) { window.location.href = "../login/index.html"; return; }

    // === 3. LOGIC GIAO DIỆN ===
    function toggleInputs() {
        if (inpPercent.value) {
            inpAmount.value = "";
            inpAmount.disabled = true;
            inpMaxDisc.disabled = false;
        } else if (inpAmount.value) {
            inpPercent.value = "";
            inpPercent.disabled = true;
            inpMaxDisc.value = "";
            inpMaxDisc.disabled = true; 
        } else {
            inpAmount.disabled = false;
            inpPercent.disabled = false;
            inpMaxDisc.disabled = false;
        }
    }

    inpPercent.addEventListener('input', toggleInputs);
    inpAmount.addEventListener('input', toggleInputs);

    // === 4. FETCH DATA ===
    async function fetchCoupons() {
        tableBody.innerHTML = '<tr><td colspan="7" class="text-center">Đang tải dữ liệu...</td></tr>';
        try {
            const res = await fetch(API_ENDPOINT.COUPON.GET_ALL, {
                headers: { "Authorization": "Bearer " + token }
            });

            if (!res.ok) throw new Error(`Lỗi tải danh sách (${res.status})`);
            
            const responseData = await res.json();
            // Hỗ trợ cả Page object và List object
            const list = responseData.content || responseData; 
            
            renderTable(list);

        } catch (e) {
            console.error(e);
            tableBody.innerHTML = `<tr><td colspan="7" class="text-center text-danger">${e.message}</td></tr>`;
        }
    }

    // === 5. RENDER TABLE ===
    function renderTable(list) {
        if (!list || list.length === 0) {
            tableBody.innerHTML = '<tr><td colspan="7" class="text-center">Chưa có mã giảm giá nào.</td></tr>';
            return;
        }
        
        tableBody.innerHTML = "";
        
        const formatCurrency = (num) => new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' }).format(num);
        
        list.forEach(cp => {
            const row = document.createElement("tr");
            
            let discountText = "";
            if (cp.discountPercent) {
                discountText = `<span class="text-warning fw-bold">-${cp.discountPercent}%</span>`;
                if (cp.maxDiscountAmount) {
                    discountText += ` <small class="text-muted d-block">(Max: ${formatCurrency(cp.maxDiscountAmount)})</small>`;
                }
            } else {
                discountText = `<span class="text-success fw-bold">-${formatCurrency(cp.discountAmount)}</span>`;
            }

            const formatDate = (isoString) => {
                if(!isoString) return "";
                const date = new Date(isoString);
                return date.toLocaleString('vi-VN', { hour12: false });
            };

            const from = formatDate(cp.validFrom);
            const to = formatDate(cp.validTo);

            const now = new Date();
            const endDate = new Date(cp.validTo);
            const isExpired = now > endDate;
            const isUsedUp = cp.usageCount >= cp.maxUsage;

            let statusHtml = `<span class="badge bg-success">Đang chạy</span>`;
            if (isExpired) statusHtml = `<span class="badge bg-danger">Hết hạn</span>`;
            else if (isUsedUp) statusHtml = `<span class="badge bg-secondary">Hết lượt</span>`;

            const cpString = encodeURIComponent(JSON.stringify(cp));

            row.innerHTML = `
                <td><span class="badge bg-light text-dark border">${cp.code}</span></td>
                <td>${discountText}</td>
                <td>Min: ${formatCurrency(cp.minOrderValue || 0)}</td>
                <td style="font-size:0.85rem;">
                    Start: ${from} <br> 
                    End: <span class="${isExpired ? 'text-danger' : ''}">${to}</span>
                </td>
                <td><strong>${cp.usageCount}</strong> / ${cp.maxUsage}</td>
                <td>${statusHtml}</td>
                <td>
                    <button class="btn btn-sm btn-outline-primary" onclick="openEdit('${cpString}')" title="Sửa"><i class="fas fa-edit"></i></button>
                    <button class="btn btn-sm btn-outline-danger" onclick="deleteCp(${cp.id})" title="Xóa"><i class="fas fa-trash"></i></button>
                </td>
            `;
            tableBody.appendChild(row);
        });
    }

    // === 6. MODAL LOGIC ===
    if (openBtn) {
        openBtn.onclick = () => {
            form.reset();
            inpId.value = "";
            inpCode.readOnly = false;
            toggleInputs(); // Reset disable state
            document.getElementById("modalTitle").textContent = "Tạo Mã giảm giá";
            modal.style.display = "block";
        }
    }

    window.openEdit = (str) => {
        const cp = JSON.parse(decodeURIComponent(str));
        inpId.value = cp.id;
        inpCode.value = cp.code;
        inpCode.readOnly = true; // Cấm sửa mã code khi update
        
        inpPercent.value = cp.discountPercent || "";
        inpAmount.value = cp.discountAmount || "";
        inpMaxDisc.value = cp.maxDiscountAmount || "";
        inpMinOrder.value = cp.minOrderValue || 0;
        
        // Format datetime-local (YYYY-MM-DDTHH:mm)
        const formatForInput = (iso) => iso ? iso.substring(0, 16) : "";
        inpStart.value = formatForInput(cp.validFrom);
        inpEnd.value = formatForInput(cp.validTo);
        
        inpUsage.value = cp.maxUsage;

        toggleInputs(); 
        document.getElementById("modalTitle").textContent = "Cập nhật Mã";
        modal.style.display = "block";
    }

    closeBtns.forEach(btn => {
        btn.onclick = () => {
            modal.style.display = "none";
            form.reset();
        }
    });

    // === 7. SUBMIT FORM ===
    form.addEventListener("submit", async (e) => {
        e.preventDefault();

        const payload = {
            code: inpCode.value,
            discountPercent: inpPercent.value ? parseInt(inpPercent.value) : null,
            discountAmount: inpAmount.value ? parseFloat(inpAmount.value) : null,
            maxDiscountAmount: inpMaxDisc.value ? parseFloat(inpMaxDisc.value) : null,
            minOrderValue: inpMinOrder.value ? parseFloat(inpMinOrder.value) : 0,
            validFrom: inpStart.value, 
            validTo: inpEnd.value,
            maxUsage: parseInt(inpUsage.value)
        };

        const id = inpId.value;
        let url = API_ENDPOINT.COUPON.CREATE;
        let method = "POST";
        let msg = "Tạo mã thành công!";

        if (id) { 
            // Có ID -> Gọi API Update
            url = API_ENDPOINT.COUPON.UPDATE(id);
            method = "PUT";
            msg = "Cập nhật thành công!";
        }

        try {
            const res = await fetch(url, {
                method: method,
                headers: {
                    "Content-Type": "application/json",
                    "Authorization": "Bearer " + token
                },
                body: JSON.stringify(payload)
            });

            if (!res.ok) {
                const errText = await res.text();
                try {
                    const errJson = JSON.parse(errText);
                    throw new Error(errJson.message || "Lỗi lưu dữ liệu");
                } catch {
                    throw new Error(errText);
                }
            }
            
            alert(msg);
            modal.style.display = "none";
            fetchCoupons();

        } catch (err) {
            alert("Lỗi: " + err.message);
        }
    });

    // === 8. DELETE ===
    window.deleteCp = async (id) => {
        if(!confirm("Bạn có chắc muốn xóa mã này không?")) return;
        try {
            const res = await fetch(API_ENDPOINT.COUPON.DELETE(id), {
                method: "DELETE",
                headers: { "Authorization": "Bearer " + token }
            });
            if (res.ok) {
                alert("Đã xóa thành công!");
                fetchCoupons();
            } else {
                throw new Error(await res.text());
            }
        } catch (e) {
            alert("Lỗi khi xóa: " + e.message);
        }
    }

    fetchCoupons();
});