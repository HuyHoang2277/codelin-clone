document.addEventListener("DOMContentLoaded", () => {
        const token = getToken();
    if (token) {
        try {
            const payload = parseJwt(token);
            if (hasAdminAccess(payload)) {
                window.location.href = "../dashboard/index.html"; 
                return;
            } else {
                logout();
            }
        } catch (e) {
            logout(); 
        }
    }

    const loginForm = document.getElementById("loginForm");
    const messageDiv = document.getElementById("message");

    if (loginForm) {
        loginForm.addEventListener("submit", async (e) => {
            e.preventDefault(); 
            
            const email = document.getElementById("email").value.trim();
            const password = document.getElementById("password").value.trim();
            
            if(messageDiv) {
                messageDiv.textContent = "Đang xử lý...";
                messageDiv.className = "message loading";
                messageDiv.style.display = "block";
            }

            try {
                const response = await fetch(API_ENDPOINT.AUTH.LOGIN, {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ email, password })
                });

                const data = await response.json();
                
                if (!response.ok) {
                    throw new Error(data.message || "Email hoặc mật khẩu không đúng.");
                }

                const accessToken = data.accessToken || data.token;
                if (!accessToken) throw new Error("Lỗi hệ thống: Không nhận được token.");

                const payload = parseJwt(accessToken);
                console.log("Login Payload:", payload); 

                if (hasAdminAccess(payload)) {
                    if(messageDiv) {
                        messageDiv.textContent = "Đăng nhập thành công! Đang chuyển hướng...";
                        messageDiv.className = "message success";
                    }

                    setToken(accessToken);
                    if (payload.sub) localStorage.setItem("userEmail", payload.sub);
                    if (payload.userId) localStorage.setItem("userId", payload.userId);

                    setTimeout(() => {
                        window.location.href = "../dashboard/index.html"; 
                    }, 1000);

                } else {
                    throw new Error("Tài khoản này không có quyền truy cập trang Quản trị.");
                }

            } catch (error) {
                console.error(error);
                if(messageDiv) {
                    messageDiv.textContent = "Lỗi: " + error.message;
                    messageDiv.className = "message error";
                }
            }
        });
    }
});


function parseJwt(token) {
    try {
        return JSON.parse(atob(token.split('.')[1]));
    } catch (e) {
        return {};
    }
}

function hasAdminAccess(payload) {
    const rawRole = payload.roles || payload.role;

    if (!rawRole) return false;

    const roles = Array.isArray(rawRole) ? rawRole : [rawRole];

    const roleNames = roles.map(r => {
        const name = (typeof r === 'object' && r.name) ? r.name : r;
        return name ? name.toString().toUpperCase() : "";
    });

    console.log("Checking Roles:", roleNames);

    return roleNames.includes("ROLE_ADMIN") || 
           roleNames.includes("ROLE_SUPER_ADMIN") || 
           roleNames.includes("ADMIN") || 
           roleNames.includes("SUPER_ADMIN");
}