document.addEventListener("DOMContentLoaded", async () => {

    // === 1. LOAD COMPONENTS ===
    if (typeof loadComponent === "function") {
        await loadComponent("sidebar-placeholder", "../../components/sidebar.html");
        await loadComponent("header-placeholder", "../../components/header.html");
    }
    if (typeof setupHeaderActions === "function") setupHeaderActions();

    // === 2. AUTH CHECK ===
    const token = getToken();
    if (!token) { 
        window.location.href = "../login/index.html"; 
        return; 
    }

    // === 3. DOM ELEMENTS ===
    const loadingDiv = document.getElementById("profile-loading");
    const contentDiv = document.getElementById("profile-content");
    const profileForm = document.getElementById("profileForm");
    const profileMsg = document.getElementById("profile-message");
    
    // Avatar Elements
    const avatarPreview = document.getElementById("avatar-preview");
    const avatarUpload = document.getElementById("avatar-upload");
    const avatarMsg = document.getElementById("avatar-message");
    const displayNameEl = document.getElementById("display-name");

    // Input Fields
    const fields = {
        email: document.getElementById("profile-email"),
        username: document.getElementById("profile-username"),
        fullname: document.getElementById("profile-fullname"),
        phone: document.getElementById("profile-phone"),
        dob: document.getElementById("profile-dob"),
        gender: document.getElementById("profile-gender"),
        hometown: document.getElementById("profile-hometown"),
        bio: document.getElementById("profile-bio")
    };

    // === 4. LOAD PROFILE DATA ===
    async function loadProfile() {
        try {
            // API: GET /users/my-profile
            const res = await fetch(API_ENDPOINT.USER.GET_MY_PROFILE, {
                method: "GET",
                headers: { 
                    "Authorization": "Bearer " + token,
                    "Cache-Control": "no-cache"
                }
            });

            if (!res.ok) throw new Error("Không thể tải thông tin hồ sơ");
            
            const data = await res.json();
            
            // Fill Data
            fields.email.value = data.email || ''; // Email thường nằm trong token hoặc user details
            
            // Nếu API my-profile không trả email (do bảo mật), lấy từ token
            if (!data.email) {
                try {
                    const payload = JSON.parse(atob(token.split('.')[1]));
                    fields.email.value = payload.sub || payload.email || '';
                } catch(e) {}
            }

            fields.username.value = data.username || '';
            fields.fullname.value = data.fullName || '';
            fields.phone.value = data.phone || '';
            fields.hometown.value = data.hometown || '';
            fields.bio.value = data.bio || '';

            if (data.dateOfBirth) {
                fields.dob.value = data.dateOfBirth.substring(0, 10);
            }
            if (data.gender) {
                fields.gender.value = data.gender;
            }

            // Update UI Sidebar
            displayNameEl.textContent = data.fullName || data.username || "Admin";
            
            if (data.avatarUrl) {
                avatarPreview.src = data.avatarUrl;
                updateHeaderAvatar(data.avatarUrl);
            } else {
                // Placeholder
                avatarPreview.src = `https://ui-avatars.com/api/?name=${data.fullName || 'User'}&background=0D8ABC&color=fff&size=150`;
            }

            // Show UI
            loadingDiv.style.display = 'none';
            contentDiv.style.display = 'grid';

        } catch (error) {
            console.error(error);
            loadingDiv.innerHTML = `<div class="text-danger">Lỗi: ${error.message}</div>`;
        }
    }

    // === 5. UPDATE PROFILE (TEXT ONLY) ===
    profileForm.addEventListener("submit", async (e) => {
        e.preventDefault();
        
        showMsg(profileMsg, "Đang lưu thay đổi...", "loading");

        // Chuẩn bị object JSON
        const dataObj = {
            fullName: fields.fullname.value,
            username: fields.username.value,
            phone: fields.phone.value,
            bio: fields.bio.value,
            hometown: fields.hometown.value,
            dateOfBirth: fields.dob.value || null,
            gender: fields.gender.value || null
        };

        // Gói vào FormData (Spring Boot yêu cầu @RequestPart("data"))
        const formData = new FormData();
        formData.append("data", new Blob([JSON.stringify(dataObj)], { type: "application/json" }));
        
        // Không gửi file ở đây, chỉ update info
        
        try {
            const res = await fetch(API_ENDPOINT.USER.UPDATE_PROFILE, {
                method: "PUT",
                headers: { "Authorization": "Bearer " + token },
                body: formData
            });

            if (!res.ok) throw new Error(await res.text());

            showMsg(profileMsg, "Cập nhật thành công!", "success");
            
            // Cập nhật tên hiển thị bên trái luôn cho mượt
            displayNameEl.textContent = dataObj.fullName || dataObj.username;

        } catch (error) {
            showMsg(profileMsg, "Lỗi: " + error.message, "error");
        }
    });

    // === 6. UPLOAD AVATAR (FILE ONLY) ===
    avatarUpload.addEventListener("change", async (e) => {
        const file = e.target.files[0];
        if (!file) return;

        showMsg(avatarMsg, "Đang tải ảnh...", "loading");

        const formData = new FormData();
        // Backend yêu cầu file ở part "avatar"
        formData.append("avatar", file);
        
        // Backend vẫn yêu cầu part "data" (dù rỗng) nếu method là chung
        const emptyJson = new Blob([JSON.stringify({})], { type: "application/json" });
        formData.append("data", emptyJson);

        try {
            const res = await fetch(API_ENDPOINT.USER.UPDATE_PROFILE, {
                method: "PUT",
                headers: { "Authorization": "Bearer " + token },
                body: formData
            });

            if (!res.ok) throw new Error(await res.text());

            const updatedUser = await res.json();
            
            showMsg(avatarMsg, "Đổi ảnh thành công!", "success");
            
            // Update ảnh preview
            if (updatedUser.avatarUrl) {
                avatarPreview.src = updatedUser.avatarUrl;
                updateHeaderAvatar(updatedUser.avatarUrl);
            }

        } catch (error) {
            showMsg(avatarMsg, "Lỗi: " + error.message, "error");
        }
    });

    // === HELPERS ===
    function showMsg(el, text, type) {
        el.textContent = text;
        el.className = `message-box ${type}`;
        el.style.display = 'block';
        
        if (type === 'success') {
            setTimeout(() => { el.style.display = 'none'; }, 3000);
        }
    }

    function updateHeaderAvatar(url) {
        const headerImg = document.getElementById("avatarButton");
        if(headerImg) headerImg.src = url;
    }

    // Start
    loadProfile();
});