function authGuard() {
    if (typeof getToken !== 'function') {
        console.error("Lỗi: Không tìm thấy config.js. Hãy import config.js trước main.js");
        return false;
    }

    const token = getToken();
    
    const currentPath = window.location.pathname;
    let loginPath = "/frontend/admin-app/pages/login/index.html"; 
    
    // Logic tính đường dẫn login tương đối cho authGuard
    if (currentPath.includes("/pages/")) {
        const pathParts = currentPath.split("/pages/")[1].split("/");
        const depth = pathParts.length - 1; 
        
        // Khởi tạo rỗng thay vì "../" để vòng lặp tự tính đúng số lượng
        let prefix = ""; 
        for(let i=0; i < depth; i++) {
             prefix += "../";
        }
        loginPath = prefix + "login/index.html";
    }

    if (!token) {
        if (!currentPath.includes("login")) {
            window.location.href = loginPath;
        }
        return false;
    }

    try {
        const payload = JSON.parse(atob(token.split('.')[1]));
        
        if (Date.now() > payload.exp * 1000) {
            alert("Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.");
            logout();
            return false;
        }

        const rawRole = payload.roles || payload.role;
        const roles = Array.isArray(rawRole) ? rawRole : [rawRole];
        const roleNames = roles.map(r => (typeof r === 'object' && r.name) ? r.name : r);

        const hasAccess = roleNames.includes("ROLE_ADMIN") || roleNames.includes("ROLE_SUPER_ADMIN");

        if (!hasAccess) {
             if (!currentPath.includes("login")) {
                 alert("Tài khoản của bạn không có quyền truy cập trang Quản trị.");
                 logout();
             }
             return false;
        }
        
        return true;

    } catch (error) {
        console.error("Token không hợp lệ:", error);
        logout();
        return false;
    }
}

async function loadComponent(elementId, filePath) {
    const element = document.getElementById(elementId);
    if (!element) return;
    
    try {
        const response = await fetch(filePath);
        if (response.ok) {
            element.innerHTML = await response.text();
            
            if (elementId === "header-container") {
                setupHeaderActions();
            }
            if (elementId === "sidebar-container") {
                highlightActiveMenu();
            }
        } else {
            console.error(`Không thể load file: ${filePath}`);
        }
    } catch (error) {
        console.error(`Lỗi khi load component ${filePath}:`, error);
    }
}

async function setupHeaderActions() {
    const token = typeof getToken === 'function' ? getToken() : localStorage.getItem("accessToken");
    if (!token) return;

    const avatarButton = document.getElementById("avatarButton");
    const dropdownMenu = document.getElementById("dropdownMenu");
    const logoutButton = document.getElementById("logoutButton");
    const userInfoDiv = document.getElementById("userInfo");
    const viewProfileLink = document.getElementById("viewProfileLink");

    let userEmail = "Admin";
    let isAdmin = false;
    try {
        const payload = JSON.parse(atob(token.split('.')[1]));
        userEmail = payload.sub || payload.email || "Admin";
        
        const rawRole = payload.roles || payload.role;
        const roles = Array.isArray(rawRole) ? rawRole : [rawRole];
        if(roles.includes("ROLE_SUPER_ADMIN")) isAdmin = true;
        
        if (userInfoDiv) userInfoDiv.textContent = userEmail;
    } catch (e) {}

    if (avatarButton) {
        try {
            const res = await fetch(API_ENDPOINT.USER.GET_MY_PROFILE, {
                headers: { 
                    "Authorization": "Bearer " + token,
                    "Content-Type": "application/json"
                }
            });

            if (res.ok) {
                const profile = await res.json();
                
                if (profile.avatarUrl && profile.avatarUrl.startsWith("http")) {
                    avatarButton.src = profile.avatarUrl;
                } else {
                    const displayName = profile.fullName || userEmail;
                    avatarButton.src = `https://ui-avatars.com/api/?name=${encodeURIComponent(displayName)}&background=0D8ABC&color=fff&size=128&bold=true`;
                }
                
                if (userInfoDiv) {
                    const roleLabel = isAdmin ? "Super Admin" : "Admin";
                    const fullName = profile.fullName || "Administrator";
                    
                    userInfoDiv.innerHTML = `
                        <div style="font-weight: 600; font-size: 14px;">${fullName}</div>
                        <div style="font-size: 11px; color: #8898aa;">${userEmail} <span style="color: #0D8ABC;">(${roleLabel})</span></div>
                    `;
                }
            } else {
                console.warn("Chưa lấy được profile chi tiết (có thể chưa tạo profile)");
                avatarButton.src = `https://ui-avatars.com/api/?name=${encodeURIComponent(userEmail)}&background=0D8ABC&color=fff`;
            }
        } catch (error) {
            console.warn("Lỗi kết nối User Service:", error);
        }
    }

    if (avatarButton && dropdownMenu) {
        avatarButton.addEventListener("click", (e) => { 
            e.stopPropagation(); 
            dropdownMenu.classList.toggle("show"); 
        });

        window.addEventListener("click", (e) => {
            if (!dropdownMenu.contains(e.target) && e.target !== avatarButton) {
                dropdownMenu.classList.remove("show");
            }
        });
    }
    
    if (logoutButton) {
        logoutButton.addEventListener("click", (e) => {
            e.preventDefault();
            if (confirm("Bạn có chắc chắn muốn đăng xuất không?")) {
                logout(); 
            }
        });
    }

    if (viewProfileLink) {
        viewProfileLink.addEventListener("click", (e) => {
            e.preventDefault();
            const currentPath = window.location.pathname;
            let profilePath = "pages/profile/index.html";

            if (currentPath.includes("/pages/")) {
                profilePath = "../profile/index.html";
            }
            window.location.href = profilePath;
        });
    }
}

function highlightActiveMenu() {
    const currentPath = window.location.pathname;
    const menuLinks = document.querySelectorAll(".sidebar-menu a"); 

    menuLinks.forEach(link => {
        if (currentPath.includes(link.getAttribute("href").replace("..", ""))) {
            link.parentElement.classList.add("active"); 
        }
    });
}

// [MỚI] Hàm format tiền tệ dùng chung
function formatMoney(amount) {
    if (amount === undefined || amount === null) return "0 ₫";
    return new Intl.NumberFormat('vi-VN', { 
        style: 'currency', 
        currency: 'VND' 
    }).format(amount);
}

function logout() {
    localStorage.clear();
    const currentPath = window.location.pathname;
    let loginPath = "/frontend/admin-app/pages/login/index.html";
    
    if (currentPath.includes("/pages/")) {
        const parts = currentPath.split("/pages/")[1].split("/").filter(p => p);

        const depth = parts.length - 1;
        
        loginPath = "../".repeat(depth) + "login/index.html";
    }
    
    window.location.href = loginPath; 
}