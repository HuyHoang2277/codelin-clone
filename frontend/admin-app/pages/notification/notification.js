document.addEventListener("DOMContentLoaded", async () => {
    
    // === 1. LOAD LAYOUT (GIỐNG TRANG USERS) ===
    if (typeof loadComponent === "function") {
        await Promise.all([
            loadComponent("sidebar-placeholder", "../../components/sidebar.html"),
            loadComponent("header-placeholder", "../../components/header.html")
        ]);
    }
    
    if (typeof setupHeaderActions === "function") setupHeaderActions();
    
    // Active menu
    const navItem = document.getElementById("nav-notification");
    if (navItem) navItem.classList.add("active");

    // === 2. LOGIC ===
    const token = getToken();
    if (!token) { window.location.href = "../login/index.html"; return; }

    const form = document.getElementById("sendNotiForm");
    
    form.addEventListener("submit", async (e) => {
        e.preventDefault();
        await sendNotification(token);
    });
});

// Chuyển đổi Input
function toggleTargetInput() {
    const type = document.getElementById("targetType").value;
    const group = document.getElementById("userIdGroup");
    group.style.display = (type === "UNICAST") ? "block" : "none";
}

// Gửi thông báo
async function sendNotification(token) {
    const sendBtn = document.getElementById("sendBtn");
    const originalText = sendBtn.innerHTML;
    
    const notiType = document.querySelector('input[name="notiType"]:checked').value;
    const targetType = document.getElementById("targetType").value;
    const userId = document.getElementById("targetUserId").value.trim();
    const title = document.getElementById("notiTitle").value.trim();
    const message = document.getElementById("notiMessage").value.trim();
    const targetUrl = document.getElementById("targetUrl").value.trim();

    if (!title || !message) {
        alert("Thiếu tiêu đề hoặc nội dung!");
        return;
    }
    if (targetType === "UNICAST" && !userId) {
        alert("Chưa nhập User ID!");
        return;
    }

    sendBtn.disabled = true;
    sendBtn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Đang gửi...';

    // Xác định API Endpoint (Kiểm tra kỹ với Backend của bạn)
    const baseUrl = API_ENDPOINT.NOTIFICATION.SEND || "http://localhost:8080/api/notifications/send";
    
    // Payload
    const payload = {
        title, message, type: notiType, targetUrl,
        userId: targetType === "UNICAST" ? parseInt(userId) : null
        // Nếu backend dùng endpoint riêng cho broadcast thì sửa lại logic ở đây
    };

    try {
        const res = await fetch(baseUrl, {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
                "Authorization": "Bearer " + token
            },
            body: JSON.stringify(payload)
        });

        if (res.ok) {
            alert("✅ Gửi thành công!");
            document.getElementById("notiTitle").value = "";
            document.getElementById("notiMessage").value = "";
        } else {
            const err = await res.text();
            alert("❌ Lỗi: " + err);
        }
    } catch (e) {
        console.error(e);
        alert("❌ Lỗi kết nối!");
    } finally {
        sendBtn.disabled = false;
        sendBtn.innerHTML = originalText;
    }
}

function loadNotificationLogs() {
    console.log("Reload logs...");
}