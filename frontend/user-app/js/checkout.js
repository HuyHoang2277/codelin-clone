// --- STATE MANAGEMENT ---
let checkoutState = {
    courseId: null,
    course: null,
    
    // Giá trị tiền tệ (Number)
    originalPrice: 0,      // Giá gốc
    sellingPrice: 0,       // Giá bán (đã trừ KM của khóa học)
    
    couponCode: null,
    couponDiscount: 0,     // Tiền giảm thêm do Coupon
    
    finalAmount: 0         // Tổng phải trả
};

document.addEventListener("DOMContentLoaded", async () => {
    // 1. Layout
    if (typeof loadComponent === "function") {
        await Promise.all([
            loadComponent("header-placeholder", "../components/header.html"),
            loadComponent("footer-placeholder", "../components/footer.html")
        ]);
    }
    if (typeof setupHeaderActions === "function") setupHeaderActions();

    // 2. Auth Check
    const token = getToken();
    if (!token) {
        alert("Vui lòng đăng nhập để thanh toán.");
        window.location.href = "login.html";
        return;
    }

    // 3. Get Course ID
    const urlParams = new URLSearchParams(window.location.search);
    checkoutState.courseId = urlParams.get("courseId");
    
    if (!checkoutState.courseId) {
        alert("Đơn hàng không hợp lệ.");
        window.location.href = "TrangChu.html";
        return;
    }

    // 4. Init Data
    await loadCheckoutInfo();
    setupEvents();
});

// ================== LOAD DATA ==================
async function loadCheckoutInfo() {
    try {
        const res = await fetch(API_ENDPOINT.COURSE.GET_DETAIL(checkoutState.courseId), {
            headers: { "Authorization": "Bearer " + getToken() }
        });
        
        if (!res.ok) throw new Error("Không tải được thông tin khóa học");

        const data = await res.json();
        checkoutState.course = data.courseInfo || data;
        
        calculatePrices();
        renderUI();

    } catch (e) {
        console.error(e);
        alert("Lỗi: " + e.message);
    }
}

// ================== LOGIC TÍNH GIÁ ==================
function calculatePrices() {
    const c = checkoutState.course;
    
    // 1. Giá gốc
    checkoutState.originalPrice = Number(c.price || 0);
    
    // 2. Giá bán (Selling Price)
    const discPrice = Number(c.discountPrice || 0);
    if (discPrice > 0 && discPrice < checkoutState.originalPrice) {
        checkoutState.sellingPrice = discPrice;
    } else {
        checkoutState.sellingPrice = checkoutState.originalPrice;
    }

    // 3. Tính tổng cuối
    let final = checkoutState.sellingPrice - checkoutState.couponDiscount;
    if (final < 0) final = 0;
    
    checkoutState.finalAmount = final;
}

// ================== RENDER UI ==================
function renderUI() {
    const c = checkoutState.course;

    // 1. Course Info
    document.getElementById("courseTitle").textContent = c.title;
    document.getElementById("courseThumb").src = c.thumbnailUrl || "https://via.placeholder.com/120x80";
    
    document.getElementById("itemPrice").textContent = formatMoney(checkoutState.sellingPrice);
    
    const oldPriceEl = document.getElementById("itemOldPrice");
    if (checkoutState.sellingPrice < checkoutState.originalPrice) {
        oldPriceEl.textContent = formatMoney(checkoutState.originalPrice);
        oldPriceEl.style.display = "inline";
    } else {
        oldPriceEl.style.display = "none";
    }

    // 2. Summary
    document.getElementById("sumOriginalPrice").textContent = formatMoney(checkoutState.originalPrice);
    
    // Dòng giảm giá khóa học
    const rowCourseDisc = document.getElementById("rowCourseDiscount");
    if (checkoutState.sellingPrice < checkoutState.originalPrice) {
        const diff = checkoutState.originalPrice - checkoutState.sellingPrice;
        document.getElementById("valCourseDiscount").textContent = `-${formatMoney(diff)}`;
        rowCourseDisc.style.display = "flex";
    } else {
        rowCourseDisc.style.display = "none";
    }

    // Dòng giảm giá Coupon
    const rowCoupon = document.getElementById("rowCouponDiscount");
    if (checkoutState.couponDiscount > 0) {
        document.getElementById("couponCodeDisplay").textContent = checkoutState.couponCode;
        document.getElementById("valCouponDiscount").textContent = `-${formatMoney(checkoutState.couponDiscount)}`;
        rowCoupon.style.display = "flex";
    } else {
        rowCoupon.style.display = "none";
    }

    // Tổng tiền
    document.getElementById("finalTotal").textContent = formatMoney(checkoutState.finalAmount);
}

// ================== COUPON LOGIC ==================
async function handleApplyCoupon() {
    const codeInput = document.getElementById("couponInput");
    const msgEl = document.getElementById("couponMsg");
    const code = codeInput.value.trim().toUpperCase();

    if (!code) return;

    try {
        const res = await fetch(API_ENDPOINT.COUPON.CHECK(code), {
            headers: { "Authorization": "Bearer " + getToken() }
        });

        if (!res.ok) {
            throw new Error("Mã giảm giá không hợp lệ hoặc đã hết hạn");
        }

        const coupon = await res.json();
        
        let discountVal = 0;
        if (coupon.discountPercent) {
            discountVal = checkoutState.sellingPrice * (coupon.discountPercent / 100);
            if (coupon.maxDiscountAmount && discountVal > coupon.maxDiscountAmount) {
                discountVal = coupon.maxDiscountAmount;
            }
        } else {
            discountVal = coupon.discountAmount || 0;
        }
        
        if (coupon.minOrderValue && checkoutState.sellingPrice < coupon.minOrderValue) {
             throw new Error(`Đơn hàng phải từ ${formatMoney(coupon.minOrderValue)} mới được dùng mã này.`);
        }

        checkoutState.couponCode = code;
        checkoutState.couponDiscount = discountVal;
        
        calculatePrices();
        renderUI();

        msgEl.textContent = `Đã áp dụng mã ${code}`;
        msgEl.className = "coupon-message success";

    } catch (e) {
        console.warn(e);
        msgEl.textContent = e.message;
        msgEl.className = "coupon-message error";
        
        checkoutState.couponCode = null;
        checkoutState.couponDiscount = 0;
        calculatePrices();
        renderUI();
    }
}

// ================== PAYMENT ACTION (SỬA ĐỂ GỬI TÊN KHÓA HỌC) ==================
async function handlePayment() {
    const btn = document.getElementById("confirmPaymentBtn");
    btn.disabled = true;
    btn.textContent = "Đang xử lý...";

    try {
        const token = getToken();
        const userId = getUserId();
        
        // [QUAN TRỌNG] Thêm courseName vào URL
        const courseNameEncoded = encodeURIComponent(checkoutState.course.title);
        
        // URL API
        const url = new URL(API_ENDPOINT.PAYMENT.CREATE);
        url.searchParams.append("userId", userId);
        url.searchParams.append("courseId", checkoutState.courseId);
        url.searchParams.append("courseName", checkoutState.course.title); // Không cần encode nếu dùng URLSearchParams nó tự lo
        url.searchParams.append("amount", checkoutState.finalAmount);
        
        if (checkoutState.couponCode) {
            url.searchParams.append("couponCode", checkoutState.couponCode);
        }

        // Gọi API với Header Authorization
        const res = await fetch(url, {
            method: "POST",
            headers: { 
                "Authorization": "Bearer " + token // Fix lỗi 403 Forbidden
            }
        });

        if (res.ok) {
            const paymentUrl = await res.text();
            console.log("Redirect to:", paymentUrl);
            window.location.href = paymentUrl;
        } else {
            throw new Error(await res.text());
        }

    } catch (e) {
        alert("Lỗi thanh toán: " + e.message);
        btn.disabled = false;
        btn.textContent = "Thanh toán ngay";
    }
}

// ================== UTILS & EVENTS ==================
function setupEvents() {
    document.getElementById("applyCouponBtn").addEventListener("click", handleApplyCoupon);
    document.getElementById("confirmPaymentBtn").addEventListener("click", handlePayment);
}

function formatMoney(num) {
    return new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' }).format(num);
}

function getUserId() {
    try {
        return JSON.parse(atob(getToken().split('.')[1])).userId;
    } catch (e) { return 0; }
}

function getToken() {
    return localStorage.getItem("accessToken");
}