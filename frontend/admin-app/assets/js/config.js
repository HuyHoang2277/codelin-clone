const API_GATEWAY = "http://localhost:8080";

const API_ENDPOINT = {
    
    // 1. AUTH SERVICE
    AUTH: {
        LOGIN: `${API_GATEWAY}/api/v1/auth/login`,
        REGISTER: `${API_GATEWAY}/api/v1/auth/register`,
        FORGOT_PASSWORD: `${API_GATEWAY}/api/v1/auth/forgot-password`,
        RESET_PASSWORD: `${API_GATEWAY}/api/v1/auth/reset-password`,
        CHANGE_PASSWORD: `${API_GATEWAY}/api/v1/auth/change-password`,
        
        // Admin quản lý User Account
        GET_ALL_ACCOUNTS: `${API_GATEWAY}/api/v1/auth/admin/accounts`,
        UPDATE_STATUS: (id) => `${API_GATEWAY}/api/v1/auth/admin/accounts/${id}/status`, 
        UPGRADE_ADMIN: (id) => `${API_GATEWAY}/api/v1/auth/admin/accounts/${id}/roles/admin`,
        DOWNGRADE_USER: (id) => `${API_GATEWAY}/api/v1/auth/admin/accounts/${id}/roles/user`
    },

    // 2. USER PROFILE
    USER: {
        GET_MY_PROFILE: `${API_GATEWAY}/api/v1/users/my-profile`,
        UPDATE_PROFILE: `${API_GATEWAY}/api/v1/users/my-profile`,
        GET_PROFILE: (id) => `${API_GATEWAY}/api/v1/users/${id}`, 
        
        // Lấy danh sách profile (để map ID -> Tên trong bảng Payment)
        // Cần bổ sung API này ở UserController nếu chưa có (hoặc dùng Account list tạm)
        GET_ALL: `${API_GATEWAY}/api/v1/users`, 
    },

    // 3. COURSE SERVICE
    COURSE: {
        GET_ALL_ADMIN: `${API_GATEWAY}/api/v1/courses/admin`,
        CREATE: `${API_GATEWAY}/api/v1/courses`,
        UPDATE: (id) => `${API_GATEWAY}/api/v1/courses/${id}`,
        DELETE: (id) => `${API_GATEWAY}/api/v1/courses/${id}`,
        CHANGE_STATUS: (id) => `${API_GATEWAY}/api/v1/courses/${id}/status`,
        
        GET_DETAIL: (id) => `${API_GATEWAY}/api/v1/courses/detail/${id}`,
        GET_BY_SLUG: (slug) => `${API_GATEWAY}/api/v1/courses/${slug}`,
        GET_PUBLISHED: `${API_GATEWAY}/api/v1/courses`,
    },

    // 4. CONTENT (Chapter & Lesson)
    CHAPTER: {
        CREATE: `${API_GATEWAY}/api/v1/chapters`, 
        UPDATE: (id) => `${API_GATEWAY}/api/v1/chapters/${id}`,
        DELETE: (id) => `${API_GATEWAY}/api/v1/chapters/${id}`,
    },

    LESSON: {
        CREATE: `${API_GATEWAY}/api/v1/lessons`,
        UPDATE: (id) => `${API_GATEWAY}/api/v1/lessons/${id}`,
        DELETE: (id) => `${API_GATEWAY}/api/v1/lessons/${id}`,
        GET_DETAIL: (id) => `${API_GATEWAY}/api/v1/lessons/${id}`,
    },

    // 5. CATEGORY
    CATEGORY: {
        GET_ALL: `${API_GATEWAY}/api/v1/categories`,
        CREATE: `${API_GATEWAY}/api/v1/categories`,
        UPDATE: (id) => `${API_GATEWAY}/api/v1/categories/${id}`,
        DELETE: (id) => `${API_GATEWAY}/api/v1/categories/${id}`,
    },

    // 6. COUPON
    COUPON: {
        GET_ALL: `${API_GATEWAY}/api/v1/coupons`,
        CREATE: `${API_GATEWAY}/api/v1/coupons`,
        UPDATE: (id) => `${API_GATEWAY}/api/v1/coupons/${id}`, 
        CHECK: (code) => `${API_GATEWAY}/api/v1/coupons/check/${code}`,
        DELETE: (id) => `${API_GATEWAY}/api/v1/coupons/${id}`,
    },
    
    // 7. REVIEW
    REVIEW: {
        GET_BY_COURSE: (courseId) => `${API_GATEWAY}/api/v1/reviews/course/${courseId}`,
        DELETE: (id) => `${API_GATEWAY}/api/v1/reviews/${id}`, // Admin xóa review
    },

    // 8. PAYMENT & STATS
    PAYMENT: {
        CREATE: `${API_GATEWAY}/api/v1/payments/create`,
        
        // Admin xem danh sách giao dịch
        GET_ALL: `${API_GATEWAY}/api/v1/payments`, 
        
        // Dashboard Stats
        GET_STATS: `${API_GATEWAY}/api/v1/payments/stats`,
        
        // Biểu đồ (Hàm nhận type 'WEEK' hoặc 'MONTH')
        GET_CHART: (type) => `${API_GATEWAY}/api/v1/payments/chart?type=${type}`
    },

    NOTIFICATION: {
        SEND: `${API_GATEWAY}/api/notifications/send`
    }
};


function getToken() {
    return localStorage.getItem("accessToken");
}

function setToken(token) {
    localStorage.setItem("accessToken", token);
}

function getUserRole() {
    const token = getToken();
    if (!token) return null;
    try {
        const payload = JSON.parse(atob(token.split('.')[1]));
        const rawRole = payload.roles || payload.role;
        
        if (Array.isArray(rawRole)) {
            return rawRole.map(r => (typeof r === 'object' ? r.name : r));
        }
        return [rawRole];
    } catch (e) {
        return null;
    }
}

function logout() {
    localStorage.clear();
    const currentPath = window.location.pathname;
    let loginPath = "/frontend/admin-app/pages/login/index.html";
    
    if (currentPath.includes("/pages/")) {
        const parts = currentPath.split("/pages/");
        if(parts[1]) {
            const depth = parts[1].split("/").length;
            loginPath = "../".repeat(depth) + "login/index.html";
        }
    }
    
    window.location.href = loginPath; 
}