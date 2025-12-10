document.addEventListener("DOMContentLoaded", async () => {
    
    // === 1. SETUP LAYOUT ===
    if (typeof loadComponent === "function") {
        await loadComponent("sidebar-placeholder", "../../components/sidebar.html");
        await loadComponent("header-placeholder", "../../components/header.html");
    }
    if (typeof setupHeaderActions === "function") setupHeaderActions(); 

    document.getElementById("nav-courses")?.classList.add("active");

    // === 2. DOM ELEMENTS ===
    const tableBody = document.getElementById("course-table-body");
    const searchInput = document.getElementById("courseSearchInput");
    const searchButton = document.getElementById("courseSearchButton");
    const statusFilter = document.getElementById("courseStatusFilter");
    
    const userCountDisplay = document.getElementById("coursePageInfo"); 
    const addCourseBtn = document.getElementById("addCourseBtn");
    
    // Ẩn nút phân trang (vì API lấy all admin không phân trang)
    const prevBtn = document.getElementById("coursePrevPageBtn");
    const nextBtn = document.getElementById("courseNextPageBtn");
    if(prevBtn) prevBtn.style.display = 'none';
    if(nextBtn) nextBtn.style.display = 'none';
    
    const token = getToken();
    if (!token) { window.location.href = "../login/index.html"; return; }

    let allCourses = []; // Cache dữ liệu

    // === 3. FETCH DATA ===
    async function fetchCourses() {
        tableBody.innerHTML = '<tr><td colspan="6" class="text-center">Đang tải dữ liệu...</td></tr>';

        try {
            // SỬA: Dùng API_ENDPOINT.COURSE.GET_ALL_ADMIN
            const res = await fetch(API_ENDPOINT.COURSE.GET_ALL_ADMIN, { 
                headers: { "Authorization": "Bearer " + token } 
            });
            
            if (!res.ok) {
                if(res.status === 403) throw new Error("Bạn không có quyền xem danh sách khóa học");
                throw new Error(`Lỗi tải danh sách (${res.status})`);
            }
            
            const data = await res.json();
            // Xử lý linh hoạt nếu BE trả về List hoặc Page
            allCourses = Array.isArray(data) ? data : (data.content || []);
            
            console.log(">>> Courses loaded:", allCourses.length);
            filterAndRender();

        } catch (error) {
            console.error(error);
            tableBody.innerHTML = `<tr><td colspan="6" class="text-center text-danger">${error.message}</td></tr>`;
        }
    }

    // === 4. FILTER & RENDER ===
    function filterAndRender() {
        const search = searchInput.value.trim().toLowerCase();
        const status = statusFilter.value; 

        let filtered = allCourses.filter(c => {
            const title = c.title || "";
            const matchTitle = title.toLowerCase().includes(search);
            const matchStatus = status ? (c.status === status.toUpperCase()) : true;
            return matchTitle && matchStatus;
        });

        if(userCountDisplay) userCountDisplay.textContent = `Tổng: ${filtered.length} khóa học`;
        renderTable(filtered);
    }
    
    function formatStatus(status) {
        if (!status) return '<span class="badge bg-secondary">N/A</span>';
        if (status === 'PUBLISHED') return '<span class="badge bg-success"><i class="fas fa-check-circle"></i> Đã xuất bản</span>';
        if (status === 'ARCHIVED') return '<span class="badge bg-danger"><i class="fas fa-archive"></i> Đã lưu trữ</span>';
        if (status === 'DRAFT') return '<span class="badge bg-secondary"><i class="fas fa-pencil-alt"></i> Bản nháp</span>';
        return `<span class="badge bg-light text-dark">${status}</span>`;
    }

    function renderTable(courses) {
        if (courses.length === 0) {
            tableBody.innerHTML = '<tr><td colspan="6" class="text-center">Không tìm thấy khóa học nào.</td></tr>';
            return;
        }
        
        tableBody.innerHTML = "";
        const fmtMoney = (num) => new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' }).format(num);

        courses.forEach(c => {
            const row = document.createElement("tr");
            
            const price = c.price || 0;
            const discountPrice = c.discountPrice || 0;
            
            let priceHtml = `<span class="text-success fw-bold">Miễn phí</span>`;
            if (price > 0) {
                if (discountPrice > 0 && discountPrice < price) {
                    priceHtml = `<div><span class="text-decoration-line-through text-muted" style="font-size:0.85rem">${fmtMoney(price)}</span></div>
                                 <div class="text-danger fw-bold">${fmtMoney(discountPrice)}</div>`;
                } else {
                    priceHtml = `<div class="fw-bold">${fmtMoney(price)}</div>`;
                }
            }

            const thumbSrc = c.thumbnailUrl ? c.thumbnailUrl : "https://via.placeholder.com/60x40?text=No+Img";

            row.innerHTML = `
                <td>#${c.id}</td>
                <td>
                    <div style="display:flex; gap:10px; align-items:center">
                        <img src="${thumbSrc}" style="width:60px; height:40px; object-fit:cover; border-radius:4px; border:1px solid #eee" onerror="this.src='https://via.placeholder.com/60x40?text=Err'">
                        <div>
                            <div class="fw-bold" style="font-size:15px; max-width:250px; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">${c.title}</div>
                            <div class="text-muted" style="font-size:12px">Instructor ID: ${c.instructorId || 'N/A'}</div>
                        </div>
                    </div>
                </td>
                <td><code class="bg-light px-2 py-1 rounded">/${c.slug}</code></td>
                <td>${priceHtml}</td>
                <td>${formatStatus(c.status)}</td> 
                <td class="text-end">
                    <button class="btn btn-sm btn-outline-primary" onclick="window.manageCourse(${c.id})" title="Quản lý nội dung">
                        <i class="fas fa-cog"></i> Quản lý
                    </button>
                </td>
            `;
            tableBody.appendChild(row);
        });
    }

    // Events
    if(searchButton) searchButton.addEventListener("click", filterAndRender);
    if(statusFilter) statusFilter.addEventListener("change", filterAndRender);
    if(searchInput) searchInput.addEventListener("keyup", (e) => { if(e.key === 'Enter') filterAndRender(); });
    
    if(addCourseBtn) addCourseBtn.addEventListener("click", () => {
        window.location.href = "create.html"; 
    });

    // Global function để HTML gọi được
    window.manageCourse = (id) => {
        sessionStorage.setItem("adminEditCourseId", id);
        window.location.href = "edit.html";
    };
    
    // Init
    fetchCourses();
});