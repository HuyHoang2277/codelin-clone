const API_GATEWAY = "http://localhost:8080";

const API_ENDPOINT = {
    AUTH: {
        LOGIN: `${API_GATEWAY}/api/v1/auth/login`,
        REGISTER: `${API_GATEWAY}/api/v1/auth/register`,
        FORGOT_PASSWORD: `${API_GATEWAY}/api/v1/auth/forgot-password`,
    },
    
    USER: {
        GET_MY_PROFILE: `${API_GATEWAY}/api/v1/users/my-profile`,
        UPDATE_PROFILE: `${API_GATEWAY}/api/v1/users/my-profile`,
    },

    COURSE: {
        GET_PUBLIC: `${API_GATEWAY}/api/v1/courses`, 
        GET_DETAIL: (id) => `${API_GATEWAY}/api/v1/courses/detail/${id}`,
        SEARCH: `${API_GATEWAY}/api/v1/courses/search`,
        ENROLL: (id) => `${API_GATEWAY}/api/v1/courses/${id}/enroll`,
        CHECK_ENROLL: (id) => `${API_GATEWAY}/api/v1/courses/${id}/check-enrollment`,
        GET_MY_COURSES: `${API_GATEWAY}/api/v1/courses/my-courses`,
        UPDATE_PROGRESS: `${API_GATEWAY}/api/v1/courses/progress`,
        CHECK_LESSON_ACCESS: (id) => `${API_GATEWAY}/api/v1/courses/lessons/${id}/access`,
        GET_ACTIVITY: `${API_GATEWAY}/api/v1/courses/activity-log`
    },

    CATEGORY: {
        GET_ALL: `${API_GATEWAY}/api/v1/categories`,
    },

    COUPON: {
        CHECK: (code) => `${API_GATEWAY}/api/v1/coupons/check/${code}`,
    },

    PAYMENT: {
        CREATE: `${API_GATEWAY}/api/v1/payments/create`,
    },

    REVIEW: {
        GET_BY_COURSE: (id) => `${API_GATEWAY}/api/v1/reviews/course/${id}`,
        CREATE: `${API_GATEWAY}/api/v1/reviews`, 
        DELETE: (id) => `${API_GATEWAY}/api/v1/reviews/${id}`,
    },

    NOTIFICATION: {
        WS_ENDPOINT: 'http://localhost:8080/ws', 
        GET_HISTORY: (userId) => `http://localhost:8080/api/notifications/user/${userId}`,
        MARK_ALL_READ: (userId) => `${API_GATEWAY}/api/notifications/read-all/${userId}`
    }
};

function getToken() {
    return localStorage.getItem("accessToken");
}

function setToken(token) {
    localStorage.setItem("accessToken", token);
}

function checkAuth() {
    const token = getToken();
    if (!token) return false;
    try {
        const payload = JSON.parse(atob(token.split('.')[1]));
        if (Date.now() > payload.exp * 1000) {
            localStorage.clear();
            return false;
        }
        return true;
    } catch (e) {
        return false;
    }
}