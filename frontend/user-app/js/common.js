document.addEventListener("DOMContentLoaded", () => {
    loadHeader();
    loadFooter();
});

// ================== HEADER & FOOTER LOADER ==================

async function loadHeader() {
    const headerPlaceholder = document.getElementById("header-placeholder");
    if (!headerPlaceholder) return;

    try {
        const response = await fetch("../components/header.html");
        if (response.ok) {
            headerPlaceholder.innerHTML = await response.text();
            initHeaderLogic();
            updateAuthUI();
        }
    } catch (error) {
        console.error("Lỗi tải Header:", error);
    }
}

async function loadFooter() {
    const footerPlaceholder = document.getElementById("footer-placeholder");
    if (!footerPlaceholder) return;

    try {
        const response = await fetch("../components/footer.html");
        if (response.ok) {
            footerPlaceholder.innerHTML = await response.text();
        }
    } catch (error) {
        console.error("Lỗi tải Footer:", error);
    }
}

function initHeaderLogic() {
    // 1. Xử lý tìm kiếm
    const searchInput = document.getElementById("globalSearchInput");
    if (searchInput) {
        searchInput.addEventListener("keypress", (e) => {
            if (e.key === "Enter") {
                const keyword = searchInput.value.trim();
                if (keyword) {
                    window.location.href = `AllCourses.html?search=${encodeURIComponent(keyword)}`;
                }
            }
        });
    }

    // 2. Đóng dropdown khi click ra ngoài
    document.addEventListener('click', function(event) {
        const dropdown = document.getElementById('notificationDropdown');
        const content = document.getElementById('notiContent');
        const btn = document.getElementById('headerNotifyBtn');
        
        // Nếu click ra ngoài vùng dropdown thì ẩn menu đi
        if (dropdown && content && !dropdown.contains(event.target) && !btn.contains(event.target)) {
            content.classList.remove('show');
        }
    });

    // 3. Inject CSS cho Toast Notification & Animation
    injectNotificationStyles();
}

// ================== AUTH LOGIC ==================

async function updateAuthUI() {
    const guestSection = document.getElementById("header-guest"); 
    const userSection = document.getElementById("header-user");   
    const token = localStorage.getItem("accessToken");

    if (token) {
        if (guestSection) guestSection.style.display = "none";
        if (userSection) userSection.style.display = "flex";

        try {
            const payload = JSON.parse(atob(token.split('.')[1]));
            const email = payload.sub || "User";
            const userId = payload.userId; 

            // [QUAN TRỌNG] Khởi động WebSocket & Load lịch sử thông báo
            if (userId) {
                connectWebSocket(userId);      
                loadNotificationHistory(userId); 
            }

            const name = email.split('@')[0];
            let displayName = name.charAt(0).toUpperCase() + name.slice(1);
            let avatarUrl = `https://ui-avatars.com/api/?name=${encodeURIComponent(displayName)}&background=f05123&color=fff&bold=true`;

            // Lấy profile chi tiết
            fetch(API_ENDPOINT.USER.GET_MY_PROFILE, {
                headers: { "Authorization": "Bearer " + token }
            })
            .then(res => res.json())
            .then(profile => {
                if (profile.fullName) displayName = profile.fullName;
                if (profile.avatarUrl) avatarUrl = profile.avatarUrl;
                updateHeaderDOM(displayName, email, avatarUrl);
            })
            .catch(() => updateHeaderDOM(displayName, email, avatarUrl));

        } catch (e) {
            console.error("Token invalid:", e);
            handleLogout();
        }
        
        setupDropdownEvents();
    } else {
        if (guestSection) guestSection.style.display = "flex";
        if (userSection) userSection.style.display = "none";
    }
}

function updateHeaderDOM(name, email, avatar) {
    const nameEl = document.getElementById("dropdownName");
    const emailEl = document.getElementById("dropdownEmail");
    const headerAvatar = document.getElementById("headerAvatar");
    const dropdownAvatar = document.getElementById("dropdownAvatar");

    if (nameEl) nameEl.textContent = name;
    if (emailEl) emailEl.textContent = email;
    if (headerAvatar) headerAvatar.src = avatar;
    if (dropdownAvatar) dropdownAvatar.src = avatar;
}

function setupDropdownEvents() {
    const userTrigger = document.getElementById("userMenuToggle");
    const userDropdown = document.getElementById("userDropdown");
    
    if (userTrigger && userDropdown) {
        userTrigger.onclick = (e) => {
            e.stopPropagation();
            userDropdown.classList.toggle("show");
        };
        window.addEventListener('click', (e) => {
            if (!userDropdown.contains(e.target) && !userTrigger.contains(e.target)) {
                userDropdown.classList.remove("show");
            }
        });
    }

    const logoutBtn = document.getElementById("headerLogoutBtn");
    if (logoutBtn) {
        logoutBtn.onclick = (e) => {
            e.preventDefault();
            if(confirm("Bạn có chắc muốn đăng xuất?")) handleLogout();
        };
    }
}

function handleLogout() {
    localStorage.clear();
    if (stompClient) stompClient.disconnect();
    window.location.href = "login.html";
}

// ================== NOTIFICATION SYSTEM (WebSocket & UI) ==================

let stompClient = null;

// 1. Toggle Menu Thông Báo
function toggleNotificationDropdown(event) {
    event.stopPropagation();
    const content = document.getElementById('notiContent');
    if (content) {
        content.classList.toggle('show');
    }
}

// 2. Kết nối WebSocket (Đã cập nhật để nghe 2 kênh)
function connectWebSocket(userId) {
    if (stompClient && stompClient.connected) return;
    
    if (typeof SockJS === 'undefined' || typeof Stomp === 'undefined') {
        console.warn("Chưa load thư viện SockJS/Stomp. Kiểm tra header.html"); 
        return;
    }

    const wsUrl = (typeof API_ENDPOINT !== 'undefined') 
        ? API_ENDPOINT.NOTIFICATION.WS_ENDPOINT 
        : 'http://localhost:8080/ws'; 

    const socket = new SockJS(wsUrl);
    stompClient = Stomp.over(socket);
    stompClient.debug = null; // Tắt log debug cho gọn

    stompClient.connect({}, function (frame) {
        console.log('>>> WS Connected! Listening for User:', userId);

        // KÊNH 1: Tin nhắn riêng (Unicast)
        stompClient.subscribe('/topic/user/' + userId, function (message) {
            console.log(">>> [Private] Tin nhắn mới:", message.body);
            onMessageReceived(message);
        });

        // KÊNH 2: Tin nhắn chung (Broadcast)
        stompClient.subscribe('/topic/public', function (message) {
            console.log(">>> [Broadcast] Tin nhắn mới:", message.body);
            onMessageReceived(message);
        });

    }, function (error) {
        console.warn("Mất kết nối WS, thử lại sau 5s...", error);
        setTimeout(() => connectWebSocket(userId), 5000);
    });
}

// 3. Xử lý tin nhắn đến
function onMessageReceived(message) {
    try {
        const noti = JSON.parse(message.body);
        
        // Hiện Popup góc phải
        showNotificationToast(noti); 
        
        // Cập nhật danh sách & số đỏ ngay lập tức
        prependNotificationToList(noti); 
    } catch (e) { 
        console.error("Lỗi parse thông báo:", e); 
    }
}

// 4. Load lịch sử cũ (API)
function loadNotificationHistory(userId) {
    const token = localStorage.getItem("accessToken");
    const apiUrl = (typeof API_ENDPOINT !== 'undefined') 
        ? API_ENDPOINT.NOTIFICATION.GET_HISTORY(userId)
        : `http://localhost:8080/api/notifications/user/${userId}`;

    fetch(apiUrl, {
        method: 'GET',
        headers: {
            "Authorization": "Bearer " + token,
            "Content-Type": "application/json"
        }
    })
    .then(res => {
        if (!res.ok) throw new Error("Lỗi tải thông báo: " + res.status);
        return res.json();
    })
    .then(data => {
        renderNotificationList(data);
    })
    .catch(err => {
        console.error(err);
        const listEl = document.getElementById('notiList');
        if(listEl) listEl.innerHTML = '<div class="noti-empty">Không thể tải thông báo</div>';
    });
}

function renderNotificationList(notifications) {
    const listEl = document.getElementById("notiList");
    const badgeEl = document.getElementById("notiBadge");
    
    if (!listEl) return;

    if (!notifications || notifications.length === 0) {
        listEl.innerHTML = '<div class="noti-empty">Bạn chưa có thông báo nào</div>';
        if(badgeEl) badgeEl.style.display = 'none';
        return;
    }

    const unreadCount = notifications.filter(n => {
        const isRead = (n.read !== undefined) ? n.read : n.isRead;
        return isRead === false; 
    }).length;

    if (badgeEl) {
        if (unreadCount > 0) {
            badgeEl.innerText = unreadCount > 99 ? '99+' : unreadCount;
            badgeEl.style.display = 'block';
        } else {
            badgeEl.style.display = 'none';
        }
    }

    let html = '';
    notifications.forEach(noti => {
        html += createNotificationItemHTML(noti);
    });
    listEl.innerHTML = html;
}

function prependNotificationToList(noti) {
    const listEl = document.getElementById("notiList");
    const badgeEl = document.getElementById("notiBadge");
    const bellIcon = document.querySelector('#headerNotifyBtn i');
    
    if (!listEl) return;

    // A. Xóa dòng "Trống" nếu có
    const emptyEl = listEl.querySelector('.noti-empty');
    if (emptyEl) emptyEl.remove();

    // B. Cập nhật Badge (Số đỏ)
    if (badgeEl) {
        let currentCount = parseInt(badgeEl.innerText) || 0;
        let newCount = currentCount + 1;
        badgeEl.innerText = newCount > 99 ? '99+' : newCount;
        badgeEl.style.display = 'block';

        // C. Rung chuông (Reset animation để rung lại mỗi lần tin đến)
        if(bellIcon) {
            bellIcon.classList.remove('fa-shake'); 
            void bellIcon.offsetWidth; // Trigger reflow (Mẹo reset CSS animation)
            bellIcon.classList.add('fa-shake');
        }
    }

    // D. Tạo HTML item mới với hiệu ứng Highlight
    const timeDisplay = noti.createdAt || new Date().toLocaleString('vi-VN');
    const newItemHTML = `
        <li class="notify-item unread" 
            onclick="handleNotificationClick('${noti.targetUrl}')"
            style="animation: highlightFade 2s ease-out; background-color: #eef7ff;">
            
            <div class="notify-avatar ${getAvatarClass(noti.type)}">
                <i class="fas ${getIconClass(noti.type)}"></i>
            </div>
            
            <div class="notify-content">
                <div class="notify-title" style="font-weight: 700; color: #333;">
                    ${noti.title} <span style="color:red; font-size:10px; vertical-align:super; margin-left:2px">NEW</span>
                </div>
                <p class="notify-text">${noti.message}</p>
                <span class="notify-time" style="color: #2b5ce7; font-weight:600">${timeDisplay}</span>
            </div>
        </li>
    `;
    
    // E. Chèn vào đầu danh sách
    listEl.insertAdjacentHTML('afterbegin', newItemHTML);
}

// 7. Helpers
function createNotificationItemHTML(noti) {
    const iconClass = getIconClass(noti.type);
    const typeClass = getAvatarClass(noti.type);
    const isRead = noti.read || noti.isRead;
    const activeClass = !isRead ? 'unread' : '';

    return `
        <li class="notify-item ${activeClass}" onclick="handleNotificationClick('${noti.targetUrl}')">
            <div class="notify-avatar ${typeClass}">
                <i class="fas ${iconClass}"></i>
            </div>
            <div class="notify-content">
                <div class="notify-title">${noti.title}</div>
                <p class="notify-text">${noti.message}</p>
                <span class="notify-time">${noti.createdAt}</span>
            </div>
        </li>
    `;
}

function getAvatarClass(type) {
    if(type === 'SUCCESS') return 'success';
    if(type === 'WARNING') return 'warning';
    if(type === 'ERROR') return 'error';
    return 'info';
}

function getIconClass(type) {
    if(type === 'SUCCESS') return 'fa-check';
    if(type === 'WARNING') return 'fa-exclamation';
    if(type === 'ERROR') return 'fa-times';
    return 'fa-info'; // Default
}

function handleNotificationClick(url) {
    if (url && url !== 'null' && url !== 'undefined') {
        window.location.href = url;
    }
}

// ================== TOAST NOTIFICATION UI ==================

function showNotificationToast(noti) {
    const div = document.createElement("div");
    div.className = `toast-notification toast-${(noti.type || 'INFO').toLowerCase()}`;
    
    const iconClass = getIconClass(noti.type);

    div.innerHTML = `
        <div class="toast-icon"><i class="fas ${iconClass}"></i></div>
        <div class="toast-content">
            <div class="toast-title">${noti.title}</div>
            <div class="toast-msg">${noti.message}</div>
        </div>
        <div class="toast-close" onclick="this.parentElement.remove()">&times;</div>
    `;

    if (noti.targetUrl) {
        div.style.cursor = "pointer";
        div.onclick = (e) => {
            if(!e.target.classList.contains('toast-close')) window.location.href = noti.targetUrl;
        }
    }

    document.body.appendChild(div);

    setTimeout(() => {
        div.style.opacity = '0';
        div.style.transform = 'translateX(100%)';
        setTimeout(() => div.remove(), 300);
    }, 5000);
}

function injectNotificationStyles() {
    if (document.getElementById("notification-styles")) return;
    const style = document.createElement('style');
    style.id = "notification-styles";
    // Thêm animation highlightFade
    style.innerHTML = `
        .toast-notification {
            position: fixed; top: 90px; right: 20px;
            background: white; padding: 16px; border-radius: 8px;
            box-shadow: 0 4px 20px rgba(0,0,0,0.15); z-index: 9999;
            display: flex; gap: 12px; min-width: 320px;
            animation: slideInRight 0.4s ease; border-left: 5px solid #0d6efd;
            transition: all 0.3s;
        }
        @keyframes slideInRight { from { transform: translateX(100%); } to { transform: translateX(0); } }
        
        @keyframes highlightFade {
            0% { background-color: #ffeeb0; transform: scale(0.98); }
            50% { transform: scale(1.02); }
            100% { background-color: #eef7ff; transform: scale(1); }
        }

        .toast-success { border-left-color: #198754; } .toast-success .toast-icon { color: #198754; }
        .toast-warning { border-left-color: #ffc107; } .toast-warning .toast-icon { color: #ffc107; }
        .toast-error { border-left-color: #dc3545; } .toast-error .toast-icon { color: #dc3545; }
        .toast-icon { font-size: 20px; display: flex; align-items: center; justify-content: center; }
        .toast-content { flex: 1; }
        .toast-title { font-weight: 700; margin-bottom: 4px; font-size: 14px; color: #333; }
        .toast-msg { font-size: 13px; color: #666; line-height: 1.4; }
        .toast-close { cursor: pointer; color: #999; font-size: 18px; padding: 0 4px; }
        .toast-close:hover { color: #333; }
    `;
    document.head.appendChild(style);
}

// 8. Đánh dấu tất cả là đã đọc (Gọi API)
function markAllAsRead(event) {
    if (event) event.stopPropagation(); // Ngăn dropdown đóng lại

    const token = localStorage.getItem("accessToken");
    if (!token) return;

    // Lấy userId từ token
    let userId = null;
    try {
        const payload = JSON.parse(atob(token.split('.')[1]));
        userId = payload.userId;
    } catch (e) {
        console.error("Lỗi parse token:", e);
        return;
    }

    const apiUrl = (typeof API_ENDPOINT !== 'undefined' && API_ENDPOINT.NOTIFICATION && API_ENDPOINT.NOTIFICATION.MARK_ALL_READ)
        ? API_ENDPOINT.NOTIFICATION.MARK_ALL_READ(userId)
        : `http://localhost:8080/api/notifications/read-all/${userId}`;

    fetch(apiUrl, {
        method: 'PUT',
        headers: {
            "Authorization": "Bearer " + token
        }
    })
    .then(res => {
        if (res.ok) {
            const badgeEl = document.getElementById("notiBadge");
            if (badgeEl) badgeEl.style.display = 'none';

            const unreadItems = document.querySelectorAll('.notify-item.unread');
            unreadItems.forEach(item => {
                item.classList.remove('unread');
                item.style.backgroundColor = 'transparent';
            });

            console.log("Đã đánh dấu tất cả là đã đọc.");
        } else {
            console.error("Lỗi API mark read:", res.status);
        }
    })
    .catch(err => console.error("Lỗi mạng mark read:", err));
}