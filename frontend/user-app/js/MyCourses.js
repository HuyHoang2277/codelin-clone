let allEnrolledCourses = [];

document.addEventListener("DOMContentLoaded", async () => {
    if (typeof loadComponent === "function") {
        await loadComponent("header-placeholder", "../components/header.html");
        await loadComponent("footer-placeholder", "../components/footer.html");
    }
    if (typeof setupHeaderActions === "function") setupHeaderActions();

    const token = getToken();
    if (!token) { window.location.href = "login.html"; return; }

    fetchMyCourses();
});

async function fetchMyCourses() {
    const container = document.getElementById("myCoursesGrid");
    
    try {
        const res = await fetch(API_ENDPOINT.COURSE.GET_MY_COURSES, {
            headers: { "Authorization": "Bearer " + getToken() }
        });
        
        if (!res.ok) throw new Error("Lỗi tải khóa học");

        allEnrolledCourses = await res.json();
        
        // Mặc định hiển thị tất cả
        renderCourses(allEnrolledCourses);

    } catch (e) {
        console.error(e);
        container.innerHTML = `<p style="grid-column:1/-1; text-align:center; color:red;">Lỗi kết nối: ${e.message}</p>`;
    }
}

function filterCourses(type) {
    // Update UI Tabs
    document.querySelectorAll(".tab-btn").forEach(btn => btn.classList.remove("active"));
    event.target.classList.add("active");

    // Filter Data
    let filtered = [];
    if (type === 'all') {
        filtered = allEnrolledCourses;
    } else if (type === 'learning') {
        // Đang học: Chưa hoàn thành (isCompleted = false)
        filtered = allEnrolledCourses.filter(c => !c.isCompleted);
    } else if (type === 'completed') {
        // Đã xong
        filtered = allEnrolledCourses.filter(c => c.isCompleted);
    }

    renderCourses(filtered);
}

function renderCourses(courses) {
    const container = document.getElementById("myCoursesGrid");
    const emptyState = document.getElementById("emptyState");

    if (!courses || courses.length === 0) {
        container.style.display = "none";
        emptyState.style.display = "block";
        return;
    }

    container.style.display = "grid";
    emptyState.style.display = "none";

    container.innerHTML = courses.map(c => {
        const thumb = c.thumbnailUrl || "https://via.placeholder.com/300x200?text=CodeLin";
        const percent = Math.round(c.progressPercent || 0);
        
        const btnText = c.isCompleted ? "Ôn tập lại" : (percent > 0 ? "Học tiếp" : "Bắt đầu học");
        const btnClass = c.isCompleted ? "btn-continue completed" : "btn-continue";

        // --- SỬA LỖI Ở ĐÂY ---
        // Backend trả về 'courseId', không phải 'id'
        // Ta dùng toán tử || để fallback cho chắc chắn
        const idToUse = c.courseId || c.id; 
        // ---------------------

        return `
            <div class="my-course-card">
                <div class="card-thumb">
                    <img src="${thumb}" alt="${c.title}">
                </div>
                <div class="card-body">
                    <h3 class="card-title">${c.title}</h3>
                    <p class="card-instructor">Giảng viên: ${c.instructorName || 'CodeLin Team'}</p>
                    
                    <div class="progress-wrapper">
                        <div class="progress-info">
                            <span>${percent}% hoàn thành</span>
                        </div>
                        <div class="progress-bg">
                            <div class="progress-fill" style="width: ${percent}%"></div>
                        </div>
                    </div>

                    <a href="hocKhoaHoc.html?courseId=${idToUse}" class="${btnClass}">
                        ${btnText} <i class="fas fa-arrow-right"></i>
                    </a>
                </div>
            </div>
        `;
    }).join("");
}
