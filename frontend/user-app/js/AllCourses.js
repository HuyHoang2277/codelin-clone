let allCourses = [];
let filteredCourses = [];
let categories = [];

document.addEventListener("DOMContentLoaded", () => {
  if (typeof updateAuthUI === "function") updateAuthUI();
  initApp();
});

async function initApp() {
  await Promise.all([loadCategories(), loadCourses()]);
  setupFilters();
}

async function loadCategories() {
  const container = document.getElementById("categoryFilterList");
  if (!container) return;

  try {
    const res = await fetch(API_ENDPOINT.CATEGORY.GET_ALL);
    if (!res.ok) throw new Error("Lỗi tải danh mục");
    const data = await res.json();
    categories = data.filter((c) => !c.parentId);

    container.innerHTML = categories
      .map(
        (cat) => `
            <label class="custom-checkbox" data-name="${cat.name.toLowerCase()}">
                <input type="checkbox" name="category" value="${cat.id}">
                <span class="checkmark"></span>
                <span>${cat.name}</span>
            </label>
        `
      )
      .join("");

    setupCategorySearch();
  } catch (e) {
    console.error(e);
  }
}

async function loadCourses() {
  const container = document.getElementById("allCoursesList");
  if (!container) return;

  // Skeleton
  container.innerHTML = `
        <div class="course-skeleton"><div class="skeleton-img"></div><div class="skeleton-text"></div><div class="skeleton-text short"></div></div>
        <div class="course-skeleton"><div class="skeleton-img"></div><div class="skeleton-text"></div><div class="skeleton-text short"></div></div>
        <div class="course-skeleton"><div class="skeleton-img"></div><div class="skeleton-text"></div><div class="skeleton-text short"></div></div>
        <div class="course-skeleton"><div class="skeleton-img"></div><div class="skeleton-text"></div><div class="skeleton-text short"></div></div>
    `;

  try {
    const res = await fetch(`${API_ENDPOINT.COURSE.GET_PUBLIC}?size=100`);
    if (!res.ok) throw new Error("Lỗi tải khóa học");

    const data = await res.json();
    allCourses = Array.isArray(data) ? data : data.content || [];

    const urlParams = new URLSearchParams(window.location.search);
    const searchParam = urlParams.get("search");
    if (searchParam) {
      document.getElementById("filterSearchInput").value = searchParam;
    }

    applyFilters();
  } catch (e) {
    console.error(e);
    container.innerHTML = `<div style="grid-column:1/-1; text-align:center; padding:20px; color:red;">Không thể tải khóa học. Vui lòng thử lại.</div>`;
  }
}

// ================== FILTER & SEARCH LOGIC ==================

function setupCategorySearch() {
  const catInput = document.getElementById("catFilterInput");
  if (!catInput) return;
  catInput.addEventListener("input", (e) => {
    const val = e.target.value.toLowerCase().trim();
    const labels = document.querySelectorAll(
      "#categoryFilterList .custom-checkbox"
    );
    labels.forEach((label) => {
      const name = label.getAttribute("data-name");
      if (name.includes(val)) label.style.display = "flex";
      else label.style.display = "none";
    });
  });
}

function setupFilters() {
  const searchInput = document.getElementById("filterSearchInput");
  if (searchInput)
    searchInput.addEventListener("input", debounce(applyFilters, 500));

  const sidebar = document.querySelector(".filters-sidebar");
  if (sidebar)
    sidebar.addEventListener("change", (e) => {
      if (e.target.type === "checkbox") applyFilters();
    });

  const sortSelect = document.getElementById("sortSelect");
  if (sortSelect) sortSelect.addEventListener("change", applyFilters);

  const clearBtn = document.getElementById("clearFilterBtn");
  if (clearBtn)
    clearBtn.addEventListener("click", () => {
      if (searchInput) searchInput.value = "";
      document.getElementById("catFilterInput").value = "";
      document
        .querySelectorAll("#categoryFilterList .custom-checkbox")
        .forEach((el) => (el.style.display = "flex"));
      document
        .querySelectorAll("input[type=checkbox]")
        .forEach((cb) => (cb.checked = false));
      if (sortSelect) sortSelect.value = "newest";
      applyFilters();
    });
}

function applyFilters() {
  const searchInput = document.getElementById("filterSearchInput");
  const keyword = searchInput ? searchInput.value.toLowerCase().trim() : "";
  const checkedCatIds = Array.from(
    document.querySelectorAll("input[name=category]:checked")
  ).map((cb) => parseInt(cb.value));
  const checkedPrices = Array.from(
    document.querySelectorAll("input[name=price]:checked")
  ).map((cb) => cb.value);

  filteredCourses = allCourses.filter((course) => {
    const matchName = course.title.toLowerCase().includes(keyword);
    let matchCat = true;
    if (checkedCatIds.length > 0) {
      if (course.categories && Array.isArray(course.categories)) {
        matchCat = course.categories.some((c) => checkedCatIds.includes(c.id));
      } else {
        matchCat = false;
      }
    }
    let matchPrice = true;
    if (checkedPrices.length > 0) {
      const isFree = course.price === 0;
      const wantFree = checkedPrices.includes("free");
      const wantPaid = checkedPrices.includes("paid");
      if (wantFree && !wantPaid) matchPrice = isFree;
      if (!wantFree && wantPaid) matchPrice = !isFree;
    }
    return matchName && matchCat && matchPrice;
  });

  const sortSelect = document.getElementById("sortSelect");
  const sortType = sortSelect ? sortSelect.value : "newest";

  if (sortType === "newest") {
    filteredCourses.sort(
      (a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0)
    );
  } else if (sortType === "oldest") {
    filteredCourses.sort(
      (a, b) => new Date(a.createdAt || 0) - new Date(b.createdAt || 0)
    );
  } else if (sortType === "price-asc") {
    filteredCourses.sort(
      (a, b) => (a.discountPrice || a.price) - (b.discountPrice || b.price)
    );
  } else if (sortType === "price-desc") {
    filteredCourses.sort(
      (a, b) => (b.discountPrice || b.price) - (a.discountPrice || a.price)
    );
  }

  renderCourses(filteredCourses);
}

function renderCourses(courses) {
  const container = document.getElementById("allCoursesList");
  const countEl = document.getElementById("totalResults");

  if (countEl) countEl.textContent = courses.length;
  if (!container) return;

  if (courses.length === 0) {
    container.innerHTML = `
            <div style="grid-column: 1/-1; text-align: center; padding: 60px;">
                <i class="fas fa-search" style="font-size:3rem; color:#e2e8f0; margin-bottom: 15px;"></i>
                <h3 style="color:#64748b; font-size:1.1rem; margin-bottom:5px;">Không tìm thấy khóa học nào</h3>
                <p style="color:#94a3b8; font-size:0.9rem;">Thử thay đổi từ khóa hoặc bộ lọc của bạn.</p>
            </div>
        `;
    return;
  }

  container.innerHTML = courses
    .map((course) => {
      const thumb =
        course.thumbnailUrl ||
        "https://files.fullstack.edu.vn/f8-prod/courses/7.png";

      // Các thông số chi tiết (Giống TrangChu.js)
      const students =
        course.studentCount !== undefined
          ? course.studentCount
          : Math.floor(Math.random() * 1000) + 100;
      const rating = course.averageRating
        ? parseFloat(course.averageRating).toFixed(1)
        : "5.0";
      const reviewCount =
        course.reviewCount || Math.floor(Math.random() * 50) + 10;
      const lessonsCount =
        course.totalLessons || Math.floor(Math.random() * 20) + 10;
      const totalTime = course.totalDuration || "10h 30m";

      let priceHTML = "";
      let badgeHTML = "";

      if (course.price > 0) {
        const price = new Intl.NumberFormat("vi-VN", {
          style: "currency",
          currency: "VND",
        }).format(course.price);
        if (course.discountPrice && course.discountPrice < course.price) {
          const disc = new Intl.NumberFormat("vi-VN", {
            style: "currency",
            currency: "VND",
          }).format(course.discountPrice);
          priceHTML = `<span class="price" style="color:#f05123; font-weight:700;">${disc}</span>`;
          badgeHTML = `<div class="badge-sale">Sale</div>`;
        } else {
          priceHTML = `<span class="price" style="color:#f05123; font-weight:700;">${price}</span>`;
        }
      } else {
        priceHTML = `<span class="price free" style="color:#333; font-weight:700;">Miễn phí</span>`;
      }

      return `
            <div class="course-card" onclick="handleCourseClick(${course.id})">

                <!-- 1. Ảnh -->
                <div class="course-image">
                    <img src="${thumb}" alt="${course.title}" loading="lazy">
                    ${badgeHTML}
                    <div class="course-overlay">
                        <button class="btn-preview">Xem chi tiết</button>
                    </div>
                </div>
                
                <!-- 2. Nội dung -->
                <div class="course-content">
                    <h3 class="course-title" title="${course.title}">${course.title}</h3>
                    
                    <!-- 3. Meta (Rating, Giá, Thông số chi tiết) -->
                    <div class="course-meta" style="display: block; padding-top: 10px; border-top: 1px solid #f0f0f0;">
                        
                        <!-- Hàng 1: Rating & Giá -->
                        <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 8px;">
                            <div class="rating" style="display: flex; align-items: center; gap: 4px; font-size: 0.9rem;">
                                <i class="fas fa-star" style="color: #ffc107; font-size: 0.8rem;"></i>
                                <span style="font-weight: 700; color: #ffc107;">${rating}</span>
                                <span style="color: #999; font-size: 0.8rem;">(${reviewCount})</span>
                            </div>
                            <div>${priceHTML}</div>
                        </div>

                        <!-- Hàng 2: Thông số chi tiết -->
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
}

function debounce(func, wait) {
  let timeout;
  return function (...args) {
    clearTimeout(timeout);
    timeout = setTimeout(() => func.apply(this, args), wait);
  };
}
// Khi click vào một khóa học trong trang Tất cả khóa học:
async function handleCourseClick(courseId) {
  const token = localStorage.getItem("accessToken");
  if (!token) {
    window.location.href = `CourseDetail.html?id=${courseId}`;
    return;
  }

  try {
    const res = await fetch(API_ENDPOINT.COURSE.CHECK_ENROLL(courseId), {
      headers: { Authorization: "Bearer " + token },
    });

    if (res.ok) {
      const data = await res.json();
      if (data.enrolled) {
        window.location.href = `hocKhoaHoc.html?courseId=${courseId}`;
        return;
      }
    }
  } catch (e) {
    console.error("Check enroll from AllCourses error:", e);
  }

  window.location.href = `CourseDetail.html?id=${courseId}`;
}
