document.addEventListener("DOMContentLoaded", () => {
    if (typeof updateAuthUI === 'function') updateAuthUI();
    
    const token = getToken();
    if (!token) {
        window.location.href = "login.html";
        return;
    }

    loadProfileData();
    setupEvents();
});

// --- 1. TẢI DỮ LIỆU PROFILE ---
async function loadProfileData() {
    try {
        const res = await fetch(API_ENDPOINT.USER.GET_MY_PROFILE, {
            headers: { "Authorization": "Bearer " + getToken() }
        });

        if (res.ok) {
            const user = await res.json();
            
            // Fill Form Inputs
            document.getElementById("inpFullName").value = user.fullName || "";
            document.getElementById("inpUsername").value = user.username || "";
            document.getElementById("inpEmail").value = user.email || "";
            document.getElementById("inpBio").value = user.bio || "";
            document.getElementById("inpPhone").value = user.phone || "";
            document.getElementById("inpHometown").value = user.hometown || "";
            
            if (user.dateOfBirth) {
                document.getElementById("inpDob").value = user.dateOfBirth.substring(0, 10);
            }
            if (user.gender) {
                document.getElementById("inpGender").value = user.gender;
            }
            
            // Avatar
            if (user.avatarUrl) {
                document.getElementById("settingsAvatar").src = user.avatarUrl;
            }
        }
    } catch (e) {
        console.error("Load profile error:", e);
        showToast("Không thể tải thông tin cá nhân", "error");
    }
}

// --- 2. CẬP NHẬT THÔNG TIN (TEXT) ---
async function updateProfile(e) {
    e.preventDefault();
    const btn = document.getElementById("saveProfileBtn");
    const originalText = btn.textContent;
    btn.textContent = "Đang lưu...";
    btn.disabled = true;

    const dataObj = {
        fullName: document.getElementById("inpFullName").value.trim(),
        username: document.getElementById("inpUsername").value.trim(),
        bio: document.getElementById("inpBio").value.trim(),
        phone: document.getElementById("inpPhone").value.trim(),
        hometown: document.getElementById("inpHometown").value.trim(),
        dateOfBirth: document.getElementById("inpDob").value || null,
        gender: document.getElementById("inpGender").value || null
    };

    // Gửi dạng FormData (Backend yêu cầu Multipart/form-data)
    const formData = new FormData();
    formData.append("data", new Blob([JSON.stringify(dataObj)], { type: "application/json" }));
    
    // Kiểm tra xem có file ảnh mới không
    const fileInput = document.getElementById("fileInput");
    if (fileInput.files.length > 0) {
        formData.append("avatar", fileInput.files[0]);
    }

    try {
        const res = await fetch(API_ENDPOINT.USER.UPDATE_PROFILE, {
            method: "PUT",
            headers: { "Authorization": "Bearer " + getToken() },
            body: formData
        });

        if (res.ok) {
            showToast("Cập nhật hồ sơ thành công!", "success");
            // Refresh trang sau 1s để cập nhật lại header
            setTimeout(() => window.location.reload(), 1000);
        } else {
            const err = await res.text();
            showToast("Lỗi: " + err, "error");
        }
    } catch (e) {
        showToast("Lỗi kết nối server", "error");
    } finally {
        btn.textContent = originalText;
        btn.disabled = false;
    }
}

// --- 3. ĐỔI MẬT KHẨU ---
async function changePassword(e) {
    e.preventDefault();
    const currentPass = document.getElementById("currentPass").value;
    const newPass = document.getElementById("newPass").value;
    const confirmPass = document.getElementById("confirmPass").value;
    
    if (newPass !== confirmPass) {
        showToast("Mật khẩu mới không khớp", "error");
        return;
    }

    const btn = document.getElementById("changePassBtn");
    btn.textContent = "Đang xử lý...";
    btn.disabled = true;

    try {
        // Gọi API Change Password (Nếu config chưa có thì cần thêm vào config.js)
        // Ví dụ: API_ENDPOINT.AUTH.CHANGE_PASSWORD
        const url = API_ENDPOINT.AUTH.CHANGE_PASSWORD || `${API_GATEWAY}/api/v1/auth/change-password`;

        const res = await fetch(url, {
            method: "POST",
            headers: { 
                "Content-Type": "application/json",
                "Authorization": "Bearer " + getToken() 
            },
            body: JSON.stringify({ oldPassword: currentPass, newPassword: newPass })
        });

        if (res.ok) {
            showToast("Đổi mật khẩu thành công!", "success");
            document.getElementById("passwordForm").reset();
        } else {
            const msg = await res.text();
            showToast("Lỗi: " + msg, "error");
        }
    } catch (e) {
        showToast("Lỗi kết nối", "error");
    } finally {
        btn.textContent = "Đổi mật khẩu";
        btn.disabled = false;
    }
}

// --- 4. EVENTS & UTILS ---
function setupEvents() {
    // Submit form
    document.getElementById("generalForm").addEventListener("submit", updateProfile);
    document.getElementById("passwordForm").addEventListener("submit", changePassword);
    
    // Preview Avatar
    document.getElementById("fileInput").addEventListener("change", (e) => {
        const file = e.target.files[0];
        if (file) {
            const reader = new FileReader();
            reader.onload = (e) => {
                document.getElementById("settingsAvatar").src = e.target.result;
            };
            reader.readAsDataURL(file);
        }
    });
}

function switchTab(tabName) {
    // Update menu active
    document.querySelectorAll(".settings-menu li").forEach(li => li.classList.remove("active"));
    event.currentTarget.classList.add("active"); // Lưu ý: event này lấy từ onclick trong HTML
    
    // Show content
    document.querySelectorAll(".tab-content").forEach(div => div.classList.remove("active"));
    document.getElementById(`tab-${tabName}`).classList.add("active");
}