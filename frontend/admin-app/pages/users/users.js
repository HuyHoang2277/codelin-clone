document.addEventListener("DOMContentLoaded", async () => {

    // === 1. SETUP LAYOUT ===
    if (typeof loadComponent === "function") {
        await loadComponent("sidebar-placeholder", "../../components/sidebar.html");
        await loadComponent("header-placeholder", "../../components/header.html");
    }
    if (typeof setupHeaderActions === "function") setupHeaderActions();
    document.getElementById("nav-users")?.classList.add("active");

    // === 2. DOM ELEMENTS ===
    const tableBody = document.getElementById("user-table-body");
    const searchInput = document.getElementById("searchInput");
    const roleFilter = document.getElementById("roleFilter");
    const searchButton = document.getElementById("searchButton");

    const viewDetailBtn = document.getElementById("viewDetailBtn");
    const upgradeBtn = document.getElementById("upgradeBtn");
    const downgradeBtn = document.getElementById("downgradeBtn");
    const banBtn = document.getElementById("banBtn");
    const userCountDisplay = document.getElementById("userCountDisplay");
    
    // Modal Elements
    const detailModal = document.getElementById("userDetailModal");
    const detailContent = document.getElementById("userDetailContent");

    // === 3. AUTH CHECK ===
    const token = getToken();
    if (!token) {
        window.location.href = "../login/index.html";
        return;
    }

    let allUsers = []; 
    let selectedUser = null;
    let myEmail = "";
    let amISuperAdmin = false;

    try {
        const payload = JSON.parse(atob(token.split('.')[1]));
        myEmail = payload.sub || payload.email;
        
        const rawRole = payload.role || payload.roles;
        const myRoles = Array.isArray(rawRole) ? rawRole : [rawRole];
        amISuperAdmin = myRoles.includes("ROLE_SUPER_ADMIN");
        
        console.log(`>>> Logged as: ${myEmail}`);
    } catch (e) {
        console.error("Lỗi token:", e);
        logout();
    }

    // === 4. HELPER FUNCTIONS ===

    function getRolesArray(user) {
        let rawRoles = user.roles || user.role || [];
        if (typeof rawRoles === 'string') return [rawRoles];
        if (Array.isArray(rawRoles)) {
            return rawRoles.map(r => (typeof r === 'object' && r.name) ? r.name : r);
        }
        return [];
    }

    function isUserActive(user) {
        return user.status === 1 || user.status === "ACTIVE";
    }

    // === 5. FETCH DATA ===
    async function fetchUsers() {
        tableBody.innerHTML = '<tr><td colspan="5" class="text-center" style="padding:20px">Đang tải dữ liệu...</td></tr>';
        resetActionButtons();

        try {
            const response = await fetch(API_ENDPOINT.AUTH.GET_ALL_ACCOUNTS, {
                method: "GET",
                headers: { "Authorization": "Bearer " + token }
            });

            if (response.status === 401) {
                alert("Phiên đăng nhập hết hạn!");
                logout();
                return;
            }

            if (!response.ok) throw new Error(`Lỗi tải danh sách (${response.status})`);

            allUsers = await response.json();
            filterAndRender();

        } catch (err) {
            console.error(err);
            tableBody.innerHTML = `<tr><td colspan="5" class="text-center text-danger" style="padding:20px">${err.message}</td></tr>`;
        }
    }

    // === 6. FILTER & RENDER ===
    function filterAndRender() {
        const keyword = searchInput.value.trim().toLowerCase();
        const roleCriteria = roleFilter.value;

        let filteredUsers = allUsers.filter(u => {
            const emailMatch = u.email.toLowerCase().includes(keyword);
            const roles = getRolesArray(u);
            const roleMatch = roleCriteria ? roles.includes(roleCriteria) : true;
            return emailMatch && roleMatch;
        });

        if(userCountDisplay) userCountDisplay.textContent = `Tổng: ${filteredUsers.length} tài khoản`;
        renderTable(filteredUsers);
    }

    function renderTable(users) {
        if (!users || users.length === 0) {
            tableBody.innerHTML = '<tr><td colspan="5" class="text-center" style="padding:20px">Không tìm thấy tài khoản nào</td></tr>';
            return;
        }

        tableBody.innerHTML = "";

        users.forEach(user => {
            const tr = document.createElement("tr");
            tr.dataset.userId = user.id;
            tr.style.cursor = "pointer";
            tr.style.borderBottom = "1px solid #eee";

            if (user.email === myEmail) {
                tr.style.backgroundColor = "#e6fffa";
            }

            // --- 1. Role Badge ---
            const rolesArr = getRolesArray(user);
            const rolesHtml = rolesArr.map(r => {
                let style = "padding: 3px 8px; border-radius: 4px; font-size: 11px; color: white; margin-right: 4px; display: inline-block;";
                let label = r.replace("ROLE_", "");
                
                if (r === "ROLE_ADMIN") style += "background-color: #f59e0b;";
                else if (r === "ROLE_SUPER_ADMIN") style += "background-color: #dc2626;";
                else style += "background-color: #3b82f6;";

                return `<span style="${style}">${label}</span>`;
            }).join("");

            // --- 2. Status ---
            const active = isUserActive(user);
            const statusHtml = active 
                ? `<span style="color:green; font-weight:bold"><i class="fas fa-check-circle"></i> Hoạt động</span>`
                : `<span style="color:red; font-weight:bold"><i class="fas fa-ban"></i> Đã khóa</span>`;

            // --- 3. Render Row (ĐÃ BỎ AVATAR) ---
            tr.innerHTML = `
                <td style="padding:12px">#${user.id}</td>
                <td style="padding:12px">
                    <div style="font-weight:500">${user.email}</div>
                    ${user.email === myEmail ? '<small class="text-muted">(Tôi)</small>' : ''}
                </td>
                <td style="padding:12px">${rolesHtml}</td>
                <td style="padding:12px">${statusHtml}</td>
                <td class="text-end" style="padding:12px">
                    <button class="btn-icon" style="border:none; background:none; color:#666"><i class="fas fa-ellipsis-v"></i></button>
                </td>
            `;

            tr.addEventListener("click", () => selectRow(tr, user, rolesArr, active));
            tableBody.appendChild(tr);
        });
    }

    // === 7. SELECTION LOGIC ===
    function selectRow(row, user, roles, isActive) {
        document.querySelectorAll("tr").forEach(r => {
            if(r.innerText.includes("(Tôi)")) r.style.backgroundColor = "#e6fffa";
            else r.style.backgroundColor = "";
        });
        
        if (user.email !== myEmail) row.style.backgroundColor = "#f0f0f0";

        selectedUser = user;
        updateActionButtons(user, roles, isActive);
    }

    function updateActionButtons(user, roles, isActive) {
        viewDetailBtn.disabled = false;
        viewDetailBtn.style.opacity = "1";
        viewDetailBtn.style.cursor = "pointer";

        const isSelf = (user.email === myEmail);
        const isTargetSuper = roles.includes("ROLE_SUPER_ADMIN");
        const isTargetAdmin = roles.includes("ROLE_ADMIN");

        // Logic Ban/Unban
        if (!isSelf && !isTargetSuper) {
            banBtn.disabled = false;
            banBtn.style.opacity = "1";
            banBtn.style.cursor = "pointer";
            if (isActive) {
                banBtn.innerHTML = '<i class="fas fa-lock"></i> Khóa';
                banBtn.style.background = "#ef476f";
                banBtn.dataset.action = "BAN";
            } else {
                banBtn.innerHTML = '<i class="fas fa-unlock"></i> Mở khóa';
                banBtn.style.background = "#06d6a0";
                banBtn.dataset.action = "UNBAN";
            }
        } else {
            banBtn.disabled = true;
            banBtn.style.opacity = "0.6";
            banBtn.style.cursor = "not-allowed";
        }

        // Logic Nâng/Hạ cấp
        if (amISuperAdmin && !isSelf) {
            if (!isTargetAdmin && !isTargetSuper) {
                upgradeBtn.style.display = "inline-block";
                upgradeBtn.disabled = false;
                downgradeBtn.style.display = "none";
            } else if (isTargetAdmin && !isTargetSuper) {
                upgradeBtn.style.display = "none";
                downgradeBtn.style.display = "inline-block";
                downgradeBtn.disabled = false;
            } else {
                upgradeBtn.style.display = "none";
                downgradeBtn.style.display = "none";
            }
        } else {
            upgradeBtn.style.display = "none";
            downgradeBtn.style.display = "none";
        }
    }

    function resetActionButtons() {
        selectedUser = null;
        viewDetailBtn.disabled = true;
        viewDetailBtn.style.opacity = "0.6";
        banBtn.disabled = true;
        banBtn.style.opacity = "0.6";
        if(upgradeBtn) upgradeBtn.style.display = "none";
        if(downgradeBtn) downgradeBtn.style.display = "none";
    }

    // === 8. EVENTS ===
    
    // Filter
    searchButton.addEventListener("click", filterAndRender);
    roleFilter.addEventListener("change", filterAndRender);
    searchInput.addEventListener("keyup", (e) => { if(e.key === "Enter") filterAndRender(); });

    // Ban/Unban
    banBtn.addEventListener("click", async () => {
        if (!selectedUser) return;
        const action = banBtn.dataset.action;
        const statusInt = (action === "BAN") ? 0 : 1;
        if (!confirm(`Xác nhận ${action === "BAN" ? "KHÓA" : "MỞ KHÓA"} tài khoản này?`)) return;

        try {
            const res = await fetch(`${API_ENDPOINT.AUTH.UPDATE_STATUS(selectedUser.id)}?status=${statusInt}`, {
                method: "PUT",
                headers: { "Authorization": "Bearer " + token }
            });
            if (!res.ok) throw new Error(await res.text());
            alert("Thành công!");
            fetchUsers();
        } catch (e) { alert("Lỗi: " + e.message); }
    });

    // Nâng cấp
    if(upgradeBtn) {
        upgradeBtn.addEventListener("click", async () => {
            if (!selectedUser || !confirm(`Nâng cấp "${selectedUser.email}" lên ADMIN?`)) return;
            try {
                const res = await fetch(API_ENDPOINT.AUTH.UPGRADE_ADMIN(selectedUser.id), {
                    method: "PUT",
                    headers: { "Authorization": "Bearer " + token }
                });
                if (!res.ok) throw new Error(await res.text());
                alert("Thành công!");
                fetchUsers();
            } catch (e) { alert("Lỗi: " + e.message); }
        });
    }

    // Hạ cấp
    if(downgradeBtn) {
        downgradeBtn.addEventListener("click", async () => {
            if (!selectedUser || !confirm(`Hạ cấp "${selectedUser.email}" về USER thường?`)) return;
            try {
                const res = await fetch(API_ENDPOINT.AUTH.DOWNGRADE_USER(selectedUser.id), {
                    method: "PUT",
                    headers: { "Authorization": "Bearer " + token }
                });
                if (!res.ok) throw new Error(await res.text());
                alert("Thành công!");
                fetchUsers();
            } catch (e) { alert("Lỗi: " + e.message); }
        });
    }

    // XEM CHI TIẾT (ĐÃ FIX HIỂN THỊ NULL)
    viewDetailBtn.addEventListener("click", async () => {
        if (!selectedUser) return;
        
        detailModal.style.display = "flex"; 
        detailContent.innerHTML = "<p class='text-center'>Đang tải thông tin...</p>";

        try {
            // Gọi API User Service (lưu ý: backend cần có API /users/{id})
            const url = API_ENDPOINT.USER.GET_PROFILE(selectedUser.id);
            const res = await fetch(url, { headers: { "Authorization": "Bearer " + token } });
            
            if(res.ok) {
                const p = await res.json();
                // Xử lý hiển thị null thành "---"
                const fullName = p.fullName || "Chưa cập nhật tên";
                const dob = p.dateOfBirth ? new Date(p.dateOfBirth).toLocaleDateString('vi-VN') : "---";
                const gender = p.gender || "---";
                const phone = p.phone || "---";
                const hometown = p.hometown || "---";
                const bio = p.bio || "Chưa có giới thiệu";
                
                // Avatar nếu null thì dùng UI Avatars
                const ava = p.avatarUrl || `https://ui-avatars.com/api/?name=${encodeURIComponent(p.email)}&background=random`;

                detailContent.innerHTML = `
                    <div style="text-align:center; margin-bottom:20px;">
                        <img src="${ava}" style="width:100px; height:100px; border-radius:50%; object-fit:cover; border:3px solid #eee">
                        <h4 style="margin:10px 0 5px 0">${fullName}</h4>
                        <div style="color:#666">${p.email}</div>
                    </div>
                    <div style="display:grid; grid-template-columns: 1fr 1fr; gap:15px; font-size:14px;">
                        <div><strong>Username:</strong> ${p.username || "---"}</div>
                        <div><strong>SĐT:</strong> ${phone}</div>
                        <div><strong>Ngày sinh:</strong> ${dob}</div>
                        <div><strong>Giới tính:</strong> ${gender}</div>
                        <div><strong>Quê quán:</strong> ${hometown}</div>
                    </div>
                    <div style="margin-top:15px;">
                        <strong>Tiểu sử:</strong>
                        <p style="background:#f8f9fa; padding:10px; border-radius:4px; margin-top:5px; font-size:13px; color:#555">${bio}</p>
                    </div>
                `;
            } else {
                // Trường hợp user chưa tạo profile bên User Service
                detailContent.innerHTML = `
                    <div style="text-align:center; padding: 20px;">
                        <i class="fas fa-user-slash" style="font-size:40px; color:#ccc; margin-bottom:10px"></i>
                        <p class="text-danger">Người dùng này chưa cập nhật hồ sơ.</p>
                        <p class="text-muted small">ID: ${selectedUser.id} | Email: ${selectedUser.email}</p>
                    </div>
                `;
            }
        } catch (e) { 
            detailContent.innerHTML = `<p class="text-danger text-center">Lỗi kết nối: ${e.message}</p>`; 
        }
    });

    // Init
    fetchUsers();
});