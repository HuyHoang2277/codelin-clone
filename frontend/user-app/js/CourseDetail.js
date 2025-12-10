let currentCourse = null;

document.addEventListener("DOMContentLoaded", async () => {
    // 1. Load Header/Footer (Không bắt buộc login)
    if (typeof loadComponent === "function") {
        await Promise.all([
            loadComponent("header-placeholder", "../components/header.html"),
            loadComponent("footer-placeholder", "../components/footer.html")
        ]);
    }
    if (typeof setupHeaderActions === "function") setupHeaderActions();

    // 2. Lấy ID khóa học
    const urlParams = new URLSearchParams(window.location.search);
    const courseId = urlParams.get("id");
    if (!courseId) {
        window.location.href = "TrangChu.html";
        return;
    }

    // 3. Load Dữ liệu (Public API)
    await loadCourseData(courseId);
    loadReviews(courseId);
    
    // 4. Chỉ check enroll nếu đã đăng nhập
    if (getToken()) {
        checkEnrollment(courseId);
    }
});

async function loadCourseData(id) {
    try {
        // API GET DETAIL là PUBLIC (Không cần header Authorization)
        const res = await fetch(API_ENDPOINT.COURSE.GET_DETAIL(id));
        if (!res.ok) throw new Error("Lỗi tải khóa học");

        const data = await res.json();
        // Xử lý structure trả về (có thể là data hoặc data.courseInfo tùy backend)
        currentCourse = data.courseInfo || data; 
        const chapters = data.chapters || [];

        renderHero(currentCourse);
        renderSidebar(currentCourse);
        renderCurriculum(chapters);
        renderDescription(currentCourse.description);

    } catch (e) {
        console.error(e);
        document.getElementById("courseTitle").innerText = "Không tìm thấy khóa học!";
        // Ẩn sidebar nếu lỗi
        const rightCol = document.querySelector(".right-col");
        if (rightCol) rightCol.style.display = "none";
    }
}

// --- RENDER HERO ---
function renderHero(c) {
    document.title = `${c.title} | CodeLin`;
    setText("courseTitle", c.title);
    setText("crumbTitle", c.title);
    
    // Xử lý mô tả ngắn (loại bỏ thẻ HTML để hiển thị text thuần trên Hero)
    const shortDesc = c.description ? c.description.replace(/<[^>]*>?/gm, '').substring(0, 150) + "..." : "";
    setText("courseSubtitle", shortDesc);
    
    // Rating
    const rating = c.averageRating ? parseFloat(c.averageRating).toFixed(1) : "0.0";
    setText("ratingScore", rating);
    setText("reviewCountHero", c.reviewCount || 0);
    renderStars("heroStars", rating);

    setText("studentCount", new Intl.NumberFormat().format(c.studentCount || 0));
    
    // Date
    const date = new Date(c.updatedAt || c.createdAt);
    setText("lastUpdate", date.toLocaleDateString("vi-VN"));

    // Category Badge
    const catContainer = document.getElementById("categoryBadgeContainer");
    const breadcrumb = document.getElementById("categoryBreadcrumb");
    if (c.categories && c.categories.length > 0) {
        const catName = c.categories[0].name;
        breadcrumb.textContent = catName;
        breadcrumb.onclick = () => window.location.href = `AllCourses.html?search=${encodeURIComponent(catName)}`;
        catContainer.innerHTML = c.categories.map(cat => `<span class="cat-badge">${cat.name}</span>`).join("");
    }
}

// --- RENDER SIDEBAR ---
function renderSidebar(c) {
    // Thumbnail
    const thumb = document.getElementById("courseThumbnail");
    if(c.thumbnailUrl) {
        thumb.src = c.thumbnailUrl;
        thumb.onerror = () => { thumb.src = "https://via.placeholder.com/600x400?text=No+Image"; }
    }

    const priceLabel = document.getElementById("priceLabel");
    const oldPriceLabel = document.getElementById("oldPriceLabel");
    const discountBadge = document.getElementById("discountBadge");
    const buyBtn = document.getElementById("buyNowBtn");

    const price = Number(c.price || 0);
    const disc = Number(c.discountPrice || 0);

    if (price === 0) {
        priceLabel.textContent = "Miễn phí";
        buyBtn.textContent = "Đăng ký học ngay";
        oldPriceLabel.textContent = "";
        discountBadge.textContent = "";
    } else {
        if (disc > 0 && disc < price) {
            priceLabel.textContent = formatMoney(disc);
            oldPriceLabel.textContent = formatMoney(price);
            const percent = Math.round(((price - disc) / price) * 100);
            discountBadge.textContent = `Giảm ${percent}%`;
        } else {
            priceLabel.textContent = formatMoney(price);
            oldPriceLabel.textContent = "";
            discountBadge.textContent = "";
        }
    }

    // Gán sự kiện click mua hàng
    buyBtn.onclick = () => handleBuyAction(c);
    
    setText("sidebarDuration", c.totalDuration || "Cập nhật sau");
}

// --- RENDER CURRICULUM (Mục lục) ---
function renderCurriculum(chapters) {
    const container = document.getElementById("chaptersContainer");
    container.innerHTML = "";
    
    let totalLessons = 0;
    chapters.forEach(c => totalLessons += (c.lessons ? c.lessons.length : 0));
    
    setText("totalChapters", `${chapters.length} chương`);
    setText("totalLessons", `${totalLessons} bài học`);
    setText("totalDuration", currentCourse.totalDuration || "00:00");

    chapters.forEach((chap, idx) => {
        const lessons = chap.lessons || [];
        const isOpen = idx === 0; // Mở chương đầu tiên mặc định
        
        const lessonsHtml = lessons.map(l => {
            // Logic nút Xem trước (Preview)
            // Cho phép xem trước kể cả chưa đăng nhập nếu bài học cho phép (isPreviewable = true)
            let previewBtn = "";
            if (l.isPreviewable) {
                previewBtn = `<span class="preview-txt" onclick="openPreviewVideo('${l.videoUrl}')">Xem trước</span>`;
            }

            return `
                <div class="lesson-row">
                    <div class="lesson-title">
                        <i class="fas fa-play-circle"></i> ${l.title}
                    </div>
                    <div class="lesson-meta">
                        ${previewBtn}
                        <span>${l.durationText || formatSeconds(l.durationSeconds)}</span>
                    </div>
                </div>
            `;
        }).join("");

        const html = `
            <div class="accordion-item">
                <div class="accordion-header ${isOpen ? 'active' : ''}" onclick="toggleAccordion(this)">
                    <span>${chap.title}</span>
                    <i class="fas fa-chevron-down"></i>
                </div>
                <div class="accordion-body" style="display: ${isOpen ? 'block' : 'none'}">
                    ${lessonsHtml}
                </div>
            </div>
        `;
        container.insertAdjacentHTML('beforeend', html);
    });
}

// --- PREVIEW VIDEO LOGIC (Modal) ---
function openPreviewVideo(videoUrl) {
    // Hàm này mở Modal xem video
    // Nếu không truyền url trực tiếp, thử lấy từ khóa học
    if (!videoUrl) {
        // Tìm bài học đầu tiên hoặc promo video
        if (currentCourse.promoVideoUrl) {
            videoUrl = currentCourse.promoVideoUrl;
        } else if (currentCourse.chapters && currentCourse.chapters.length > 0) {
             const firstLesson = currentCourse.chapters[0].lessons[0];
             if(firstLesson && firstLesson.videoUrl) videoUrl = firstLesson.videoUrl;
        }
    }

    if (!videoUrl) {
        alert("Khóa học này chưa có video xem thử.");
        return;
    }

    // Xử lý link Youtube
    let embedUrl = videoUrl;
    if (videoUrl.includes("youtube.com") || videoUrl.includes("youtu.be")) {
        const videoId = videoUrl.split("v=")[1] || videoUrl.split("/").pop();
        const cleanId = videoId.split("&")[0];
        embedUrl = `https://www.youtube.com/embed/${cleanId}?autoplay=1`;
    }

    const modal = document.getElementById("videoModal");
    const iframe = document.getElementById("previewIframe");
    if(modal && iframe) {
        iframe.src = embedUrl;
        modal.style.display = "flex";
    }
}

function closePreviewVideo() {
    const modal = document.getElementById("videoModal");
    const iframe = document.getElementById("previewIframe");
    if(modal && iframe) {
        modal.style.display = "none";
        iframe.src = ""; // Dừng video
    }
}

// Đóng modal khi bấm ESC
document.addEventListener('keydown', function(event) {
    if (event.key === "Escape") closePreviewVideo();
});

// --- RENDER REVIEWS ---
async function loadReviews(courseId) {
    const container = document.getElementById("reviewsContainer");
    try {
        const res = await fetch(API_ENDPOINT.REVIEW.GET_BY_COURSE(courseId));
        if (res.ok) {
            const data = await res.json();
            const reviews = Array.isArray(data) ? data : (data.content || []);

            // 1. Render Stats
            const total = reviews.length;
            if (total > 0) {
                const counts = [0,0,0,0,0,0];
                let sumRating = 0;
                reviews.forEach(r => {
                    const rate = Math.round(r.rating || 5);
                    counts[rate]++;
                    sumRating += r.rating;
                });
                
                const avg = (sumRating / total).toFixed(1);
                setText("bigRating", avg);
                renderStars("bigStars", avg);

                // Progress Bars
                const barsContainer = document.querySelector(".review-bars-compact");
                if (barsContainer) {
                    let barsHTML = "";
                    for (let i = 5; i >= 1; i--) {
                        const percent = Math.round((counts[i] / total) * 100);
                        barsHTML += `
                            <div class="bar-row-compact">
                                <div class="bar-bg"><div class="bar-fill" style="width: ${percent}%"></div></div>
                                <div class="star-label">${i} <i class="fas fa-star" style="color:#b4690e"></i></div>
                                <div class="percent-label">${percent}%</div>
                            </div>
                        `;
                    }
                    barsContainer.innerHTML = barsHTML;
                }
            } else {
                // Nếu chưa có review
                const barsContainer = document.querySelector(".review-bars-compact");
                if(barsContainer) barsContainer.innerHTML = "<p class='text-muted'>Chưa có đánh giá.</p>";
            }

            // 2. Render List
            if (reviews.length === 0) {
                container.innerHTML = "<p class='text-center text-muted'>Chưa có đánh giá nào. Hãy là người đầu tiên!</p>";
                return;
            }

            container.innerHTML = reviews.map(r => {
                const name = r.username || "Học viên ẩn danh";
                const initial = name.charAt(0).toUpperCase();
                const stars = Array(5).fill(0).map((_, i) => 
                    `<i class="fas fa-star" style="color: ${i < r.rating ? '#b4690e' : '#ddd'}"></i>`
                ).join("");
                const date = r.createdAt ? new Date(r.createdAt).toLocaleDateString('vi-VN') : "";

                return `
                    <div class="review-item">
                        <div class="u-avatar">${initial}</div>
                        <div class="review-body">
                            <div class="u-info">
                                <h4>${name}</h4>
                                <div class="u-stars">${stars} <span>${date}</span></div>
                            </div>
                            <div class="r-content">${r.content}</div>
                        </div>
                    </div>
                `;
            }).join("");
        }
    } catch (e) {
        console.warn("Lỗi tải review:", e);
    }
}

// --- UTILS & ACTIONS ---
function setText(id, text) {
    const el = document.getElementById(id);
    if(el) el.textContent = text;
}

function renderStars(containerId, rating) {
    const container = document.getElementById(containerId);
    if(!container) return;
    let html = '';
    for(let i=1; i<=5; i++) {
        if(i <= rating) html += '<i class="fas fa-star"></i>';
        else if(i - 0.5 <= rating) html += '<i class="fas fa-star-half-alt"></i>';
        else html += '<i class="far fa-star"></i>';
    }
    container.innerHTML = html;
}

function formatMoney(num) {
    return new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' }).format(num);
}

function formatSeconds(seconds) {
    if(!seconds) return "00:00";
    const m = Math.floor(seconds / 60);
    const s = Math.floor(seconds % 60);
    return `${m.toString().padStart(2,'0')}:${s.toString().padStart(2,'0')}`;
}

function toggleAccordion(header) {
    header.classList.toggle('active');
    const body = header.nextElementSibling;
    body.style.display = body.style.display === 'block' ? 'none' : 'block';
}

function renderDescription(html) {
    const desc = document.getElementById("courseDescription");
    desc.innerHTML = html || "<p>Chưa có mô tả.</p>";
}

// --- ENROLLMENT LOGIC (Cần Login) ---
async function checkEnrollment(courseId) {
    const token = localStorage.getItem("accessToken");
    if (!token) return; // Chưa login -> Không check, hiển thị nút Mua

    try {
        const res = await fetch(API_ENDPOINT.COURSE.CHECK_ENROLL(courseId), {
            headers: { "Authorization": "Bearer " + token }
        });
        if (res.ok) {
            const data = await res.json();
            if (data.enrolled) {
                // Đã mua -> Đổi nút Mua thành Vào học
                const buyBtn = document.getElementById("buyNowBtn");
                buyBtn.textContent = "Vào học ngay";
                buyBtn.style.background = "#198754";
                buyBtn.onclick = () => window.location.href = `hocKhoaHoc.html?courseId=${currentCourse.id}`;
                
                // Hiện form đánh giá
                const reviewBox = document.getElementById("writeReviewBox");
                if(reviewBox) reviewBox.style.display = "block";
            }
        }
    } catch (e) {}
}

window.submitReview = async function() {
    const token = localStorage.getItem("accessToken");
    if (!token) { alert("Vui lòng đăng nhập để đánh giá"); return; }
    
    const content = document.getElementById("reviewContent").value.trim();
    const ratingEl = document.querySelector('input[name="rating"]:checked');
    const rating = ratingEl ? ratingEl.value : 5;
    
    if(!content) { alert("Vui lòng nhập nội dung đánh giá"); return; }

    try {
        const res = await fetch(API_ENDPOINT.REVIEW.CREATE, {
            method: "POST",
            headers: { "Content-Type": "application/json", "Authorization": "Bearer " + token },
            body: JSON.stringify({ courseId: currentCourse.id, rating: parseInt(rating), content })
        });
        
        if(res.ok) {
            alert("Cảm ơn đánh giá của bạn!");
            document.getElementById("reviewContent").value = "";
            loadReviews(currentCourse.id);
        } else {
            alert("Lỗi: " + await res.text());
        }
    } catch(e) { alert("Lỗi kết nối"); }
};

async function handleBuyAction(c) {
    const token = localStorage.getItem("accessToken");
    
    // Chưa đăng nhập -> Chuyển sang Login
    if(!token) {
        sessionStorage.setItem("redirectAfterLogin", window.location.href);
        window.location.href = "login.html";
        return;
    }
    
    // Đã đăng nhập -> Xử lý mua
    if (c.price == 0) {
        if(!confirm("Đăng ký khóa học miễn phí này?")) return;
        try {
            const res = await fetch(API_ENDPOINT.COURSE.ENROLL(c.id), {
                method: "POST",
                headers: { "Authorization": "Bearer " + token }
            });
            if(res.ok) {
                alert("Đăng ký thành công!");
                window.location.href = `hocKhoaHoc.html?courseId=${c.id}`;
            } else alert("Lỗi: " + await res.text());
        } catch(e) { alert("Lỗi kết nối"); }
    } else {
        window.location.href = `checkout.html?courseId=${c.id}`;
    }
}

// Helpers getToken (nếu file common.js chưa load kịp hoặc bị lỗi)
function getToken() {
    return localStorage.getItem("accessToken");
}