let allEnrolledCourses = [];

document.addEventListener("DOMContentLoaded", async () => {
    // Load Header/Footer
    if (typeof loadComponent === "function") {
        await loadComponent("header-placeholder", "../components/header.html");
        await loadComponent("footer-placeholder", "../components/footer.html");
    }
    if (typeof setupHeaderActions === "function") setupHeaderActions();
    
    const token = getToken();
    if (!token) { window.location.href = "login.html"; return; }

    initProfile();
    setupTabs();
});

async function initProfile() {
    await Promise.all([
        loadUserInfo(),
        loadEnrolledCourses(),
        loadUserActivity()
    ]);
}

// ================== 1. USER INFO ==================
async function loadUserInfo() {
    try {
        const res = await fetch(API_ENDPOINT.USER.GET_MY_PROFILE, {
            headers: { "Authorization": "Bearer " + getToken() }
        });
        
        if (res.ok) {
            const user = await res.json();
            document.getElementById("profileName").textContent = user.fullName || user.username;
            document.getElementById("profileUsername").textContent = `@${user.username}`;
            
            if (user.createdAt) {
                const timeAgo = timeSince(new Date(user.createdAt));
                document.getElementById("joinDate").textContent = `Tham gia ${timeAgo}`;
            } else {
                document.getElementById("joinDate").textContent = "Thành viên mới";
            }

            const avatarEl = document.getElementById("userAvatarLarge");
            if (user.avatarUrl) {
                avatarEl.src = user.avatarUrl;
            } else {
                const name = user.fullName || user.username;
                avatarEl.src = `https://ui-avatars.com/api/?name=${encodeURIComponent(name)}&background=1c1d1f&color=fff&size=200&bold=true`;
            }
        }
    } catch (e) { console.error("Lỗi tải thông tin user:", e); }
}

// ================== 2. ENROLLED COURSES (LOGIC MỚI) ==================
async function loadEnrolledCourses() {
    const container = document.getElementById("enrolledCoursesList");
    if (!container) return;

    // Skeleton Loading
    container.innerHTML = `
        <div class="course-skeleton"></div>
        <div class="course-skeleton"></div>
    `;

    try {
        const res = await fetch(API_ENDPOINT.COURSE.GET_MY_COURSES, {
            headers: { "Authorization": "Bearer " + getToken() }
        });

        if (!res.ok) throw new Error("Lỗi API");
        
        const responseData = await res.json();
        allEnrolledCourses = Array.isArray(responseData) ? responseData : (responseData.content || []);

        document.getElementById("courseCount").textContent = allEnrolledCourses.length;
        
        // Mặc định render tất cả
        renderCourses(allEnrolledCourses);

    } catch (e) {
        console.error(e);
        container.innerHTML = `<p style="color:red; text-align:center">Không thể tải danh sách khóa học</p>`;
    }
}

// Hàm render danh sách
function renderCourses(list) {
    const container = document.getElementById("enrolledCoursesList");
    
    if (!list || list.length === 0) {
        container.innerHTML = `
            <div style="text-align:center; padding: 50px; background: white; border-radius: 16px; border: 1px dashed #d1d7dc;">
                <i class="fas fa-folder-open" style="font-size: 40px; color: #cbd5e1; margin-bottom: 15px;"></i>
                <p style="color: #64748b; font-weight: 500;">Bạn chưa có khóa học nào ở mục này.</p>
                <a href="TrangChu.html" style="color: #0d6efd; font-weight: 700; font-size: 14px; text-decoration: none;">Khám phá khóa học ngay &rarr;</a>
            </div>
        `;
        return;
    }

    container.innerHTML = list.map(c => {
        // Xử lý ảnh placeholder đẹp hơn
        const thumb = c.thumbnailUrl || `https://via.placeholder.com/300x200/f3f4f6/9ca3af?text=${encodeURIComponent(c.title.substring(0,10))}`;
        const realId = c.courseId || c.id;
        const percent = Math.round(c.progressPercent || 0);
        const instructor = c.instructorName || "CodeLin Team";
        
        let statusLabel = `<strong style="color:#0d6efd">${percent}%</strong>`;
        let btnText = "Tiếp tục học";
        let icon = "fa-play";
        
        if (c.isCompleted) {
            statusLabel = `<strong style="color:#198754"><i class="fas fa-check-circle"></i> Đã hoàn thành</strong>`;
            btnText = "Ôn tập lại";
            icon = "fa-redo";
        } else if (percent === 0) {
            btnText = "Bắt đầu học";
        }

        return `
            <div class="course-card-profile" onclick="window.location.href='hocKhoaHoc.html?courseId=${realId}'">
                <div class="card-thumb">
                    <img src="${thumb}" alt="${c.title}" loading="lazy">
                </div>
                
                <div class="card-body">
                    <div class="card-header-group">
                        <div>
                            <h3 class="card-title">${c.title}</h3>
                            <p class="card-instructor">${instructor}</p>
                        </div>
                    </div>

                    <div class="progress-area">
                        <div class="progress-info">
                            <span>Tiến độ học tập</span>
                            ${statusLabel}
                        </div>
                        <div class="progress-bg">
                            <div class="progress-fill" style="width: ${percent}%"></div>
                        </div>
                        
                        <div class="action-link">
                            ${btnText} <i class="fas ${icon}"></i>
                        </div>
                    </div>
                </div>
            </div>
        `;
    }).join('');
}

// Hàm xử lý Tab Filter
function setupTabs() {
    const tabs = document.querySelectorAll(".tab-item");
    tabs.forEach(tab => {
        tab.addEventListener("click", (e) => {
            // Active state
            tabs.forEach(t => t.classList.remove("active"));
            e.target.classList.add("active");
            
            const type = e.target.dataset.type || 'all'; // Cần thêm data-type vào HTML
            
            let filtered = [];
            if (type === 'learning') {
                filtered = allEnrolledCourses.filter(c => !c.isCompleted);
            } else if (type === 'completed') {
                filtered = allEnrolledCourses.filter(c => c.isCompleted);
            } else {
                filtered = allEnrolledCourses;
            }
            
            renderCourses(filtered);
        });
    });
}

// ================== 3. HEATMAP LOGIC (Giữ nguyên logic cũ) ==================
async function loadUserActivity() {
    try {
        const res = await fetch(API_ENDPOINT.COURSE.GET_ACTIVITY, {
            headers: { "Authorization": "Bearer " + getToken() }
        });

        if (res.ok) {
            const activityMap = await res.json();
            renderActivityHeatmap(activityMap);
        } else {
            renderActivityHeatmap(generateMockActivityData());
        }
    } catch (e) {
        renderActivityHeatmap(generateMockActivityData());
    }
}

function renderActivityHeatmap(activityMap) {
    const grid = document.getElementById("heatmapGrid");
    if(!grid) return;
    grid.innerHTML = "";
    
    const today = new Date();
    const oneYearAgo = new Date();
    oneYearAgo.setFullYear(today.getFullYear() - 1);

    // Render 53 tuần (cột) x 7 ngày (hàng)
    for (let i = 0; i < 371; i++) { 
        const d = new Date(oneYearAgo);
        d.setDate(d.getDate() + i);
        
        if (d > today) break;

        const dateKey = d.toISOString().split('T')[0];
        const count = activityMap[dateKey] || 0;
        
        let level = 0;
        if (count >= 1) level = 1;
        if (count >= 3) level = 2;
        if (count >= 5) level = 3;
        if (count >= 10) level = 4;
        
        const daySquare = document.createElement("div");
        daySquare.className = "day-square";
        daySquare.setAttribute("data-level", level);
        daySquare.title = `${count} hoạt động vào ${d.toLocaleDateString('vi-VN')}`;
        
        grid.appendChild(daySquare);
    }
}

function generateMockActivityData() {
    const data = {};
    const today = new Date();
    for(let i = 0; i < 365; i++) {
        if(Math.random() > 0.7) {
            const date = new Date();
            date.setDate(today.getDate() - i);
            const dateString = date.toISOString().split('T')[0];
            data[dateString] = Math.floor(Math.random() * 10) + 1;
        }
    }
    return data;
}

// ================== UTILS ==================
function timeSince(date) {
    const seconds = Math.floor((new Date() - date) / 1000);
    let interval = seconds / 31536000;
    if (interval > 1) return Math.floor(interval) + " năm trước";
    interval = seconds / 2592000;
    if (interval > 1) return Math.floor(interval) + " tháng trước";
    interval = seconds / 86400;
    if (interval > 1) return Math.floor(interval) + " ngày trước";
    return "vừa mới đây";
}