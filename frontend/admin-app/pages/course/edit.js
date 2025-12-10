document.addEventListener("DOMContentLoaded", async () => {

    // === 1. SETUP LAYOUT ===
    if (typeof loadComponent === "function") {
        await loadComponent("sidebar-placeholder", "../../components/sidebar.html");
        await loadComponent("header-placeholder", "../../components/header.html");
    }
    if (typeof setupHeaderActions === "function") setupHeaderActions();
    document.getElementById("nav-courses")?.classList.add("active");

    // === 2. AUTH & INIT ===
    const token = getToken();
    if (!token) { window.location.href = "../login/index.html"; return; }

    const courseId = sessionStorage.getItem("adminEditCourseId");
    if (!courseId) { 
        alert("Không tìm thấy ID khóa học. Vui lòng quay lại danh sách."); 
        window.location.href = "index.html"; 
        return; 
    }

    // Elements Form
    const form = document.getElementById("courseEditForm");
    const msgDiv = document.getElementById("course-edit-message");
    const categoryListDiv = document.getElementById("category-checkbox-list");
    const categorySearchInput = document.getElementById("categorySearchInput");
    const chapterContainer = document.getElementById("curriculum-container");
    
    // Elements Modal & Back
    const backBtn = document.getElementById("backToCoursesBtn");
    const deleteBtn = document.getElementById("deleteCourseBtn");
    const addChapterBtn = document.getElementById("addChapterBtn");
    
    // Modal Lesson
    const lessonModal = document.getElementById("lessonEditModal");
    const lessonForm = document.getElementById("lessonEditForm");
    const lessonMsg = document.getElementById("lesson-edit-message");
    const closeModalBtn = document.getElementById("modalCloseBtn");
    const loadingDiv = document.querySelector(".chapter-loading");

    // Biến toàn cục
    let currentChapterId = null;
    let currentLessonId = null;
    let currentCourseInfo = {}; // Lưu thông tin khóa học để dùng lại

    // === 3. LOAD DATA ===
    async function loadData() {
        try {
            if (loadingDiv) loadingDiv.style.display = 'block';
            console.log(`>>> Loading Course ID: ${courseId}`);

            // Gọi song song 2 API: Lấy List Danh mục & Chi tiết Khóa học
            // Thêm cache: "no-store" để luôn lấy dữ liệu mới nhất từ server
            const [catRes, courseRes] = await Promise.all([
                fetch(API_ENDPOINT.CATEGORY.GET_ALL, { 
                    headers: { "Authorization": "Bearer " + token },
                    cache: "no-store" 
                }),
                fetch(API_ENDPOINT.COURSE.GET_DETAIL(courseId), { 
                    headers: { "Authorization": "Bearer " + token },
                    cache: "no-store"
                })
            ]);

            if (!catRes.ok) throw new Error("Lỗi tải danh mục");
            if (!courseRes.ok) throw new Error("Lỗi tải khóa học");

            const categories = await catRes.json();
            const courseDetail = await courseRes.json(); 
            
            currentCourseInfo = courseDetail.courseInfo || courseDetail;
            const chapters = courseDetail.chapters || [];

            // 1. Fill thông tin text
            fillCourseInfo(currentCourseInfo);

            // 2. Render Danh mục (Logic mới: Đưa đã chọn lên top)
            renderCategories(categories, currentCourseInfo.categories);

            // 3. Render Chương trình học
            renderCurriculum(chapters);
            
            if (loadingDiv) loadingDiv.style.display = 'none';

        } catch (e) {
            console.error(e);
            alert("Lỗi tải dữ liệu: " + e.message);
        }
    }

    // === RELOAD CURRICULUM (Chỉ load lại phần nội dung học) ===
    async function reloadCurriculum() {
        try {
            const res = await fetch(API_ENDPOINT.COURSE.GET_DETAIL(courseId), { 
                headers: { "Authorization": "Bearer " + token },
                cache: "no-store"
            });
            
            if (!res.ok) return;

            const data = await res.json();
            const chapters = data.chapters || data.courseInfo?.chapters || [];
            renderCurriculum(chapters);
            
        } catch (e) {
            console.error("Lỗi refresh danh sách:", e);
        }
    }

    function fillCourseInfo(info) {
        document.getElementById("course-title-header").textContent = info.title;
        document.getElementById("course-title").value = info.title;
        document.getElementById("course-slug").value = info.slug;
        document.getElementById("course-price").value = info.price;
        document.getElementById("course-discount-price").value = info.discountPrice || 0;
        document.getElementById("course-description").value = info.description || "";
        
        const statusSelect = document.getElementById("course-status");
        if(statusSelect) statusSelect.value = (info.status || "DRAFT").toUpperCase();

        const img = document.getElementById("thumbnail-preview");
        if (info.thumbnailUrl) {
            img.src = info.thumbnailUrl;
            img.style.display = "block";
        } else {
            img.style.display = "none";
        }
    }

    // === 4. RENDER CATEGORIES (ĐÃ NÂNG CẤP) ===
function renderCategories(allCats, selectedCats) {
    const listDiv = document.getElementById("category-checkbox-list");
    listDiv.innerHTML = "";

    // --- DEBUG: Bật F12 Console lên xem nó in ra cái gì ---
    console.log(">>> Tất cả danh mục:", allCats);
    console.log(">>> Danh mục đã chọn (Raw):", selectedCats);

    // 1. Xử lý dữ liệu an toàn (Chấp nhận cả List Object lẫn List ID)
    const selectedIds = new Set();
    
    if (selectedCats && Array.isArray(selectedCats)) {
        selectedCats.forEach(item => {
            // Nếu item là object {id: 1, ...} -> lấy id
            if (item && item.id) {
                selectedIds.add(Number(item.id));
            } 
            // Nếu item là số hoặc chuỗi ID [1, "2"] -> lấy trực tiếp
            else if (item) {
                selectedIds.add(Number(item));
            }
        });
    }
    
    console.log(">>> Các ID cần tích:", selectedIds);

    // 2. Sắp xếp: Đưa cái nào ĐÃ CHỌN lên đầu tiên
    allCats.sort((a, b) => {
        const isSelectedA = selectedIds.has(Number(a.id));
        const isSelectedB = selectedIds.has(Number(b.id));

        if (isSelectedA && !isSelectedB) return -1; // A chọn -> A lên
        if (!isSelectedA && isSelectedB) return 1;  // B chọn -> B lên
        
        // Sau đó xếp theo Parent
        const pA = a.parentId || 0;
        const pB = b.parentId || 0;
        return pA - pB;
    });

    if (allCats.length === 0) {
        listDiv.innerHTML = "<p class='text-muted p-2'>Chưa có danh mục nào</p>";
        return;
    }

    // 3. Render HTML
    allCats.forEach(cat => {
        const div = document.createElement("div");
        div.className = "cat-item";
        
        const catId = Number(cat.id); // Ép kiểu số cho chắc
        const isChecked = selectedIds.has(catId); // Kiểm tra có trong Set không
        const isChild = cat.parentId != null;

        // Logic Style: Nếu chọn rồi thì nền xanh
        let style = "display:flex; align-items:center; padding:8px 10px; border-radius:6px; cursor:pointer; margin-bottom:4px; transition:0.2s;";
        if (isChecked) {
            style += "background-color: #e0f2fe; border: 1px solid #0d6efd; font-weight:600;";
        } else {
            const indent = isChild ? "margin-left: 20px; border-left: 2px solid #eee;" : "";
            style += `background-color: #f9f9f9; border: 1px solid transparent; ${indent}`;
        }
        
        div.style.cssText = style;
        div.setAttribute("data-name", cat.name.toLowerCase());

        const parentBadge = (cat.parentId && cat.parentName)
            ? `<span style="font-size:10px; color:#666; background:#eee; padding:2px 6px; border-radius:4px; margin-left:auto">${cat.parentName}</span>`
            : "";

        div.innerHTML = `
            <input type="checkbox" id="cat-${catId}" value="${catId}" name="categories" 
                   ${isChecked ? "checked" : ""} 
                   style="margin-right:10px; transform:scale(1.2); cursor:pointer; accent-color: #0d6efd;">
            
            <label for="cat-${catId}" style="cursor:pointer; flex:1; margin:0; user-select:none;">
                ${cat.name} 
                ${isChecked ? '<i class="fas fa-check-circle text-primary ms-2"></i>' : ''}
            </label>
            
            ${parentBadge}
        `;
        
        // Event Click Div -> Tích checkbox
        div.addEventListener("click", (e) => {
            if (e.target.tagName !== 'INPUT' && e.target.tagName !== 'LABEL') {
                const checkbox = div.querySelector('input');
                checkbox.checked = !checkbox.checked;
                updateCatItemStyle(div, checkbox.checked, isChild);
            }
        });
        
        // Event Click Checkbox
        const checkbox = div.querySelector('input');
        checkbox.addEventListener("change", () => {
            updateCatItemStyle(div, checkbox.checked, isChild);
        });

        listDiv.appendChild(div);
    });
}

    function updateCatItemStyle(div, isChecked, isChild) {
    if (isChecked) {
        div.style.backgroundColor = "#e0f2fe";
        div.style.border = "1px solid #0d6efd";
        div.style.fontWeight = "600";
        
        const label = div.querySelector('label');
        if (!label.querySelector('.fa-check-circle')) {
            label.innerHTML += ' <i class="fas fa-check-circle text-primary ms-2"></i>';
        }
    } else {
        div.style.backgroundColor = "#f9f9f9";
        div.style.border = "1px solid transparent";
        div.style.fontWeight = "normal";
        
        const icon = div.querySelector('.fa-check-circle');
        if (icon) icon.remove();
        
        if (isChild) {
            div.style.marginLeft = "20px";
            div.style.borderLeft = "2px solid #eee";
        }
    }
}

    // Filter Search
    if (categorySearchInput) {
        categorySearchInput.addEventListener("input", (e) => {
            const keyword = e.target.value.toLowerCase();
            document.querySelectorAll(".cat-item").forEach(item => {
                const name = item.getAttribute("data-name");
                item.style.display = name.includes(keyword) ? "flex" : "none";
            });
        });
    }

    // === 5. RENDER CURRICULUM ===
    function renderCurriculum(chapters) {
        chapterContainer.innerHTML = "";

        if (!chapters || chapters.length === 0) {
            chapterContainer.innerHTML = `<div class="empty-state"><p class="text-muted text-center p-4 border border-dashed rounded">Chưa có nội dung. Hãy thêm chương đầu tiên.</p></div>`;
            return;
        }

        chapters.sort((a, b) => (a.sortOrder || 0) - (b.sortOrder || 0));

        chapters.forEach(chap => {
            const chapDiv = document.createElement("div");
            chapDiv.className = "chapter-card";

            const lessons = chap.lessons || [];
            lessons.sort((a, b) => (a.sortOrder || 0) - (b.sortOrder || 0));

            const lessonsHtml = lessons.length > 0 
                ? lessons.map(l => `
                    <div class="lesson-item">
                        <div class="lesson-info">
                            <i class="fab fa-youtube text-danger" style="font-size: 18px;"></i>
                            <div style="display:flex; flex-direction:column;">
                                <span class="lesson-name">${l.title}</span>
                                <div style="display:flex; align-items:center; gap:8px; margin-top:2px;">
                                    <span class="lesson-meta">
                                        <i class="far fa-clock" style="font-size:11px;"></i> 
                                        ${formatDuration(l.durationSeconds)}
                                    </span>
                                    ${l.isPreviewable ? '<span class="badge-preview">Học thử</span>' : ''}
                                </div>
                            </div>
                        </div>

                        <div class="lesson-actions">
                             <span class="status-icon ${l.status === 'PUBLISHED' ? 'text-success' : 'text-muted'}" title="${l.status}">
                                ${l.status === 'PUBLISHED' ? '<i class="fas fa-check-circle"></i>' : '<i class="fas fa-eye-slash"></i>'}
                            </span>
                            <button class="btn-icon btn-edit-lesson" data-id="${l.id}" title="Sửa bài học">
                                <i class="fas fa-pen"></i>
                            </button>
                            <button class="btn-icon btn-delete-lesson" data-id="${l.id}" title="Xóa bài học">
                                <i class="fas fa-trash"></i>
                            </button>
                        </div>
                    </div>
                `).join('') 
                : '<div class="lesson-empty">Chưa có bài học nào</div>';

            chapDiv.innerHTML = `
                <div class="chapter-header">
                    <span class="chapter-title"><i class="fas fa-folder"></i> ${chap.title}</span>
                    <div class="chapter-actions">
                        <button class="btn-sm btn-primary btn-add-lesson" data-chap-id="${chap.id}" style="padding: 5px 10px; border:none; border-radius:4px; background:#3b82f6; color:white; cursor:pointer;">
                            <i class="fas fa-plus"></i> Thêm bài
                        </button>
                        <button class="btn-delete-chapter" data-chap-id="${chap.id}" title="Xóa chương" style="margin-left:5px; border:none; background:#fee2e2; color:#dc2626; border-radius:4px; padding:5px 8px; cursor:pointer;">
                            <i class="fas fa-times"></i>
                        </button>
                    </div>
                </div>
                <div class="lesson-list">${lessonsHtml}</div>
            `;
            chapterContainer.appendChild(chapDiv);
        });

        // Gắn sự kiện click
        document.querySelectorAll(".btn-add-lesson").forEach(btn => {
            btn.addEventListener("click", () => openLessonModal(btn.dataset.chapId, null));
        });
        document.querySelectorAll(".btn-edit-lesson").forEach(btn => {
            btn.addEventListener("click", () => openLessonModal(null, btn.dataset.id));
        });
        document.querySelectorAll(".btn-delete-lesson").forEach(btn => {
            btn.addEventListener("click", () => deleteLesson(btn.dataset.id));
        });
        document.querySelectorAll(".btn-delete-chapter").forEach(btn => {
            btn.addEventListener("click", () => deleteChapter(btn.dataset.chapId));
        });
    }

    // === 6. XỬ LÝ MODAL BÀI HỌC ===
    async function openLessonModal(chapterId, lessonId) {
        lessonForm.reset();
        lessonMsg.textContent = "";
        lessonMsg.className = "message";

        if (lessonId) {
            // == UPDATE ==
            currentLessonId = lessonId;
            currentChapterId = null; 
            document.querySelector("#lessonEditModal h3").textContent = "Cập nhật Bài học";

            try {
                const res = await fetch(API_ENDPOINT.LESSON.GET_DETAIL(lessonId), {
                    headers: { "Authorization": "Bearer " + token },
                    cache: "no-store"
                });
                if(!res.ok) throw new Error("Lỗi lấy thông tin bài học");
                
                const data = await res.json();
                
                // [FIX] Lấy chapterId từ data để khi save có dữ liệu
                currentChapterId = data.chapterId; 

                document.getElementById("lesson-edit-title").value = data.title;
                document.getElementById("lesson-edit-video").value = data.videoUrl || "";
                document.getElementById("lesson-edit-content").value = data.content || "";
                document.getElementById("lesson-edit-duration").value = data.durationSeconds || 0;
                document.getElementById("lesson-edit-preview").checked = data.isPreviewable;

                if(lessonModal) lessonModal.style.display = "flex";
            } catch(e) { alert(e.message); }

        } else {
            // == CREATE ==
            currentChapterId = chapterId;
            currentLessonId = null;
            document.querySelector("#lessonEditModal h3").textContent = "Thêm Bài học mới";
            if(lessonModal) lessonModal.style.display = "flex";
        }
    }

    if(closeModalBtn) closeModalBtn.onclick = () => lessonModal.style.display = "none";

    // Submit Lesson Form
    lessonForm.addEventListener("submit", async (e) => {
        e.preventDefault();
        lessonMsg.textContent = "Đang xử lý...";
        lessonMsg.className = "message loading";
        lessonMsg.style.display = "block";

        const payload = {
            chapterId: parseInt(currentChapterId),
            title: document.getElementById("lesson-edit-title").value,
            videoUrl: document.getElementById("lesson-edit-video").value,
            content: document.getElementById("lesson-edit-content").value,
            duration: parseInt(document.getElementById("lesson-edit-duration").value || 0),
            isPreviewable: document.getElementById("lesson-edit-preview").checked,
            status: "PUBLISHED"
        };

        if (!currentChapterId) {
            lessonMsg.textContent = "Lỗi: Không xác định được ID chương!";
            lessonMsg.className = "message error";
            return;
        }

        try {
            let res;
            if (currentLessonId) {
                // UPDATE
                res = await fetch(API_ENDPOINT.LESSON.UPDATE(currentLessonId), {
                    method: "PUT",
                    headers: { "Content-Type": "application/json", "Authorization": "Bearer " + token },
                    body: JSON.stringify(payload)
                });
            } else {
                // CREATE
                payload.sortOrder = 1; 
                res = await fetch(API_ENDPOINT.LESSON.CREATE, {
                    method: "POST",
                    headers: { "Content-Type": "application/json", "Authorization": "Bearer " + token },
                    body: JSON.stringify(payload)
                });
            }

            if (!res.ok) throw new Error(await res.text());

            lessonModal.style.display = "none";
            alert(currentLessonId ? "Cập nhật thành công!" : "Thêm bài học thành công!");
            
            await reloadCurriculum(); 

        } catch (err) {
            lessonMsg.textContent = "Lỗi: " + err.message;
            lessonMsg.className = "message error";
        }
    });

    // === 7. CÁC HÀM XỬ LÝ API KHÁC ===

    // Tạo Chương
    addChapterBtn.addEventListener("click", async () => {
        const title = prompt("Nhập tên chương:");
        if (!title) return;

        try {
            const payload = {
                courseId: parseInt(courseId),
                title: title,
                sortOrder: document.querySelectorAll('.chapter-card').length + 1
            };

            const res = await fetch(API_ENDPOINT.CHAPTER.CREATE, {
                method: "POST",
                headers: { "Content-Type": "application/json", "Authorization": "Bearer " + token },
                body: JSON.stringify(payload)
            });

            if (res.ok) {
                reloadCurriculum();
            } else {
                alert("Lỗi: " + await res.text());
            }

        } catch (e) { alert("Lỗi: " + e.message); }
    });

    // Xóa Bài học
    async function deleteLesson(id) {
        if(!confirm("Xóa bài học này?")) return;
        try {
            const res = await fetch(API_ENDPOINT.LESSON.DELETE(id), {
                method: "DELETE",
                headers: { "Authorization": "Bearer " + token }
            });
            if(res.ok) {
                reloadCurriculum();
            } else {
                alert("Lỗi xóa bài học");
            }
        } catch(e) { console.error(e); }
    }

    // Xóa Chương
    async function deleteChapter(id) {
        if(!confirm("Xóa chương sẽ mất hết bài học bên trong. Chắc chắn xóa?")) return;
        try {
            const res = await fetch(API_ENDPOINT.CHAPTER.DELETE(id), {
                method: "DELETE",
                headers: { "Authorization": "Bearer " + token }
            });
            if(res.ok) {
                reloadCurriculum();
            } else {
                alert("Lỗi xóa chương: " + await res.text());
            }
        } catch(e) { console.error(e); }
    }

    // Update Khóa học (Thông tin chung)
    form.addEventListener("submit", async (e) => {
        e.preventDefault();
        msgDiv.textContent = "Đang lưu...";
        msgDiv.className = "message loading";
        msgDiv.style.display = "block";

        const selectedCatIds = Array.from(document.querySelectorAll('input[name="categories"]:checked'))
                                    .map(cb => parseInt(cb.value));

        if (selectedCatIds.length === 0) {
            msgDiv.textContent = "Chọn ít nhất 1 danh mục!";
            msgDiv.className = "message error";
            return;
        }

        const data = {
            title: document.getElementById("course-title").value,
            description: document.getElementById("course-description").value,
            price: Number(document.getElementById("course-price").value),
            discountPrice: Number(document.getElementById("course-discount-price").value || 0),
            status: document.getElementById("course-status").value,
            categoryIds: selectedCatIds
        };

        const formData = new FormData();
        formData.append("data", new Blob([JSON.stringify(data)], {type: "application/json"}));
        
        const file = document.getElementById("course-thumbnail").files[0];
        if(file) formData.append("thumbnail", file);

        try {
            const res = await fetch(API_ENDPOINT.COURSE.UPDATE(courseId), {
                method: "PUT",
                headers: { "Authorization": "Bearer " + token },
                body: formData
            });

            if (!res.ok) throw new Error(await res.text());

            await fetch(`${API_ENDPOINT.COURSE.CHANGE_STATUS(courseId)}?status=${data.status}`, {
                method: "PUT",
                headers: { "Authorization": "Bearer " + token }
            });

            msgDiv.textContent = "Cập nhật khóa học thành công!";
            msgDiv.className = "message success";
            
            loadData();

        } catch (err) {
            msgDiv.textContent = "Lỗi: " + err.message;
            msgDiv.className = "message error";
        }
    });

    deleteBtn.addEventListener("click", async () => {
        if (!confirm("CẢNH BÁO: Hành động này sẽ xóa vĩnh viễn khóa học và toàn bộ bài học.")) return;
        try {
            const res = await fetch(API_ENDPOINT.COURSE.DELETE(courseId), {
                method: "DELETE",
                headers: { "Authorization": "Bearer " + token }
            });
            if (res.ok) window.location.href = "index.html";
            else throw new Error(await res.text());
        } catch (e) { alert("Lỗi: " + e.message); }
    });

    if(backBtn) backBtn.onclick = () => window.location.href = "index.html";

    function formatDuration(seconds) {
        if (!seconds || isNaN(seconds)) return "00:00";
        const m = Math.floor(seconds / 60).toString().padStart(2, '0');
        const s = (seconds % 60).toString().padStart(2, '0');
        return `${m}:${s}`;
    }

    loadData();
});