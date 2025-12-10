document.addEventListener("DOMContentLoaded", () => {
    // Khởi tạo các thành phần giao diện
    initSlider();
    renderFixedCategories();
    loadHomeCourses();
});

// ================== 1. SLIDER LOGIC (Banner chạy tự động) ==================
let currentSlide = 0;
let sliderInterval;
const wrapper = document.getElementById("sliderWrapper");
const dotsContainer = document.getElementById("sliderDots");
const getSlides = () => document.querySelectorAll(".slide");

function initSlider() {
    const slides = getSlides();
    if (!wrapper || slides.length === 0) return;

    // Tạo dots
    if (dotsContainer) {
        dotsContainer.innerHTML = "";
        slides.forEach((_, index) => {
            const dot = document.createElement("div");
            dot.className = `dot ${index === 0 ? "active" : ""}`;
            dot.onclick = () => goToSlide(index);
            dotsContainer.appendChild(dot);
        });
    }
    startAutoSlide();
}

function moveSlide(direction) {
    const slides = getSlides();
    currentSlide += direction;
    if (currentSlide >= slides.length) currentSlide = 0;
    if (currentSlide < 0) currentSlide = slides.length - 1;
    updateSliderUI();
    resetAutoSlide();
}

function goToSlide(index) {
    currentSlide = index;
    updateSliderUI();
    resetAutoSlide();
}

function updateSliderUI() {
    if (wrapper) wrapper.style.transform = `translateX(-${currentSlide * 100}%)`;
    const dots = document.querySelectorAll(".dot");
    dots.forEach((d, i) => d.classList.toggle("active", i === currentSlide));
}

function startAutoSlide() {
    sliderInterval = setInterval(() => moveSlide(1), 5000);
}

function resetAutoSlide() {
    clearInterval(sliderInterval);
    startAutoSlide();
}

// ================== 2. FIXED CATEGORIES (Danh mục nổi bật) ==================
function renderFixedCategories() {
    const container = document.getElementById("fixedCategoriesList");
    if (!container) return;

    const fixedCats = [
        { name: "Frontend", icon: "fa-laptop-code", colorClass: "cat-frontend" },
        { name: "Backend", icon: "fa-server", colorClass: "cat-backend" },
        { name: "Database", icon: "fa-database", colorClass: "cat-database" },
        { name: "DevOps", icon: "fa-network-wired", colorClass: "cat-devops" },
    ];

    container.innerHTML = fixedCats
        .map(
            (cat) => `
        <div class="category-card" onclick="quickSearch('${cat.name}')">
            <div class="cat-icon ${cat.colorClass}"><i class="fas ${cat.icon}"></i></div>
            <h4>${cat.name}</h4>
        </div>
    `
        )
        .join("");
}

// ================== 3. LOAD COURSES (DỮ LIỆU THẬT) ==================
async function loadHomeCourses() {
    const container = document.getElementById("newCoursesList");
    if (!container) return;

    // Skeleton Loading (Hiệu ứng chờ)
    container.innerHTML = `
        <div class="course-skeleton"><div class="skeleton-img"></div><div class="skeleton-text"></div><div class="skeleton-text short"></div></div>
        <div class="course-skeleton"><div class="skeleton-img"></div><div class="skeleton-text"></div><div class="skeleton-text short"></div></div>
        <div class="course-skeleton"><div class="skeleton-img"></div><div class="skeleton-text"></div><div class="skeleton-text short"></div></div>
        <div class="course-skeleton"><div class="skeleton-img"></div><div class="skeleton-text"></div><div class="skeleton-text short"></div></div>
    `;

    try {
        // Gọi API Public (Không cần Token)
        // Lấy 8 khóa học mới nhất
        const res = await fetch(`${API_ENDPOINT.COURSE.GET_PUBLIC}?size=8&sort=createdAt,desc`);
        
        if (!res.ok) throw new Error("Lỗi kết nối Server");

        const data = await res.json();
        // Xử lý dữ liệu trả về (hỗ trợ cả dạng Page và List)
        const courses = Array.isArray(data) ? data : data.content || [];

        if (courses.length === 0) {
            container.innerHTML = `<p style="grid-column:1/-1; text-align:center; color:#888; padding: 20px;">Chưa có khóa học nào được xuất bản.</p>`;
            return;
        }

        container.innerHTML = courses
            .map((course) => {
                // 1. Xử lý ảnh bìa
                const thumb = course.thumbnailUrl || "https://files.fullstack.edu.vn/f8-prod/courses/7.png";

                // 2. Xử lý dữ liệu thống kê (DỮ LIỆU THẬT TỪ BE)
                // Rating
                const rating = course.averageRating ? parseFloat(course.averageRating).toFixed(1) : "5.0";
                const reviewCount = course.reviewCount || 0;
                
                // Số học viên
                const students = course.studentCount !== undefined ? course.studentCount : 0;
                
                // Số bài học
                const lessonsCount = course.totalLessons !== undefined ? course.totalLessons : 0;
                
                // Thời lượng (xử lý hiển thị đẹp)
                const totalTime = (course.totalDuration && course.totalDuration !== "00:00" && course.totalDuration !== "00:00:00") 
                                    ? course.totalDuration 
                                    : "Cập nhật sau";

                // 3. Xử lý Giá tiền & Badge
                let priceHTML = "";
                let badgeHTML = "";

                if (course.price > 0) {
                    const fmtPrice = new Intl.NumberFormat("vi-VN", { style: "currency", currency: "VND" }).format(course.price);
                    
                    if (course.discountPrice && course.discountPrice < course.price) {
                        const fmtDisc = new Intl.NumberFormat("vi-VN", { style: "currency", currency: "VND" }).format(course.discountPrice);
                        priceHTML = `
                            <span class="old-price" style="text-decoration:line-through; color:#999; font-size:0.8rem; margin-right:5px;">${fmtPrice}</span>
                            <span class="price" style="color:#f05123; font-weight:700;">${fmtDisc}</span>
                        `;
                        badgeHTML = `<div class="badge-sale">Sale</div>`;
                    } else {
                        priceHTML = `<span class="price" style="color:#f05123; font-weight:700;">${fmtPrice}</span>`;
                    }
                } else {
                    priceHTML = `<span class="price free" style="color:#333; font-weight:700;">Miễn phí</span>`;
                }

                // 4. Render HTML
                return `
                <div class="course-item" onclick="handleCourseClick(${course.id})">
                    <div class="course-thumb">
                        <img src="${thumb}" alt="${course.title}" loading="lazy" onerror="this.src='https://via.placeholder.com/300x170?text=No+Image'">
                        ${badgeHTML}
                        <div class="course-overlay">
                            <button class="btn-view-course">Xem chi tiết</button>
                        </div>
                    </div>
                    
                    <div class="course-content">
                        <h4 class="course-title" title="${course.title}">${course.title}</h4>
                        
                        <div class="course-meta" style="display: block; padding-top: 10px; border-top: 1px solid #f0f0f0;">
                            
                            <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 8px;">
                                <div class="rating" style="display: flex; align-items: center; gap: 4px; font-size: 0.9rem;">
                                    ${reviewCount > 0 ? `<i class="fas fa-star" style="color: #ffc107; font-size: 0.8rem;"></i>` : `<i class="far fa-star" style="color: #ccc; font-size: 0.8rem;"></i>`}
                                    <span style="font-weight: 700; color: #ffc107;">${rating}</span>
                                    <span style="color: #999; font-size: 0.8rem;">(${reviewCount})</span>
                                </div>
                                <div style="text-align: right;">${priceHTML}</div>
                            </div>

                            <div style="display: flex; justify-content: space-between; align-items: center; color: #666; font-size: 0.75rem;">
                                <span title="Số lượng học viên"><i class="fas fa-users"></i> ${students}</span>
                                <span title="Số bài học"><i class="fas fa-play-circle"></i> ${lessonsCount}</span>
                                <span title="Thời lượng"><i class="fas fa-clock"></i> ${totalTime}</span>
                            </div>

                        </div>
                    </div>
                </div>
            `;
            })
            .join("");
    } catch (e) {
        console.error(e);
        container.innerHTML = `<p style="grid-column:1/-1; text-align:center; color:red">Không thể tải danh sách khóa học. Vui lòng thử lại sau.</p>`;
    }
}

// ================== 4. UTILS & ACTIONS ==================

// Tìm kiếm nhanh theo danh mục
function quickSearch(keyword) {
    window.location.href = `AllCourses.html?search=${encodeURIComponent(keyword)}`;
}

// Xử lý khi click vào khóa học
async function handleCourseClick(courseId) {
    const token = getToken();
    
    // 1. Nếu chưa đăng nhập -> Vào trang chi tiết (để xem giới thiệu và nút mua)
    if (!token) {
        window.location.href = `CourseDetail.html?id=${courseId}`;
        return;
    }

    // 2. Nếu đã đăng nhập -> Kiểm tra xem đã mua chưa?
    try {
        const res = await fetch(API_ENDPOINT.COURSE.CHECK_ENROLL(courseId), {
            headers: { "Authorization": "Bearer " + token },
        });

        if (res.ok) {
            const data = await res.json();
            // Backend trả về { enrolled: true/false }
            if (data.enrolled === true || data === true) {
                // Đã mua -> Vào học ngay
                window.location.href = `hocKhoaHoc.html?courseId=${courseId}`;
                return;
            }
        }
    } catch (e) {
        console.warn("Lỗi kiểm tra enroll:", e);
    }

    window.location.href = `CourseDetail.html?id=${courseId}`;
}