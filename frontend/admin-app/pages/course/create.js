document.addEventListener("DOMContentLoaded", async () => {

    // === 1. SETUP LAYOUT ===
    if (typeof loadComponent === "function") {
        await loadComponent("sidebar-placeholder", "../../components/sidebar.html");
        await loadComponent("header-placeholder", "../../components/header.html");
    }
    if (typeof setupHeaderActions === "function") setupHeaderActions();
    
    document.getElementById("nav-courses")?.classList.add("active");

    // === 2. DOM ELEMENTS ===
    const token = getToken();
    if (!token) { window.location.href = "../login/index.html"; return; }

    const form = document.getElementById("courseCreateForm");
    const messageDiv = document.getElementById("course-create-message");
    const backBtn = document.getElementById("backToCoursesBtn");
    
    const categoryListDiv = document.getElementById("category-checkbox-list");
    const categorySearchInput = document.getElementById("categorySearchInput");

    // === 3. LOAD & RENDER CATEGORIES (DANH MỤC) ===
    async function loadCategories() {
        categoryListDiv.innerHTML = "<p style='padding:10px; text-align:center; color:#666'><i class='fas fa-spinner fa-spin'></i> Đang tải danh mục...</p>";

        try {
            const res = await fetch(API_ENDPOINT.CATEGORY.GET_ALL, {
                // Nếu API public thì không cần header này, nhưng gửi thừa còn hơn thiếu
                headers: { "Authorization": "Bearer " + token } 
            });
            
            if (!res.ok) {
                throw new Error(`Lỗi tải danh mục (${res.status})`);
            }
            
            const categories = await res.json();

            categoryListDiv.innerHTML = ""; 

            if (!categories || categories.length === 0) {
                categoryListDiv.innerHTML = "<p style='padding:10px; text-align:center'>Chưa có danh mục nào.</p>";
                return;
            }

            // Sắp xếp: Cha lên trước, con theo sau (dựa vào parentId và sortOrder)
            categories.sort((a, b) => {
                // Nếu cùng cha (hoặc cùng là gốc) -> xếp theo thứ tự
                const pA = a.parentId || 0;
                const pB = b.parentId || 0;
                if (pA === pB) {
                    return (a.sortOrder || 0) - (b.sortOrder || 0);
                }
                // Nếu khác cha -> xếp theo ID cha để gom nhóm
                return pA - pB;
            });

            // Render List Checkbox
            categories.forEach(cat => {
                const div = document.createElement("div");
                div.className = "cat-item";
                div.setAttribute("data-name", cat.name.toLowerCase());
                
                // Style phân cấp: Nếu có parentId (là con) thì thụt vào
                const isChild = cat.parentId != null;
                
                let style = "display: flex; align-items: center; padding: 6px 10px; border-radius: 4px; cursor: pointer; transition: 0.2s;";
                
                if (isChild) {
                    style += "margin-left: 20px; border-left: 2px solid #eee; font-size: 0.9rem;";
                } else {
                    style += "font-weight: 600; background-color: #f8f9fa; margin-top: 5px;";
                }

                div.style.cssText = style;

                // Badge tên cha (để dễ nhìn nếu danh sách dài)
                const parentBadge = isChild && cat.parentName 
                    ? `<span style="font-size: 10px; background: #e9ecef; padding: 1px 5px; border-radius: 3px; margin-left: auto; color: #888;">${cat.parentName}</span>` 
                    : "";

                div.innerHTML = `
                    <input type="checkbox" id="cat-${cat.id}" value="${cat.id}" name="categories" style="margin-right: 10px; transform: scale(1.1);">
                    <label for="cat-${cat.id}" style="cursor:pointer; flex:1; margin:0;">${cat.name}</label>
                    ${parentBadge}
                `;
                
                // Click div thì tick vào checkbox
                div.addEventListener("click", (e) => {
                    if (e.target.tagName !== 'INPUT' && e.target.tagName !== 'LABEL') {
                        const checkbox = div.querySelector('input');
                        checkbox.checked = !checkbox.checked;
                    }
                });

                // Hiệu ứng hover
                div.onmouseover = () => { if(!isChild) div.style.backgroundColor = "#e2e6ea"; };
                div.onmouseout = () => { if(!isChild) div.style.backgroundColor = "#f8f9fa"; };

                categoryListDiv.appendChild(div);
            });

        } catch (e) {
            console.error(e);
            categoryListDiv.innerHTML = `<p style="color:red; padding:10px;">Lỗi: ${e.message}</p>`;
        }
    }

    // === 4. FILTER CATEGORIES (Tìm kiếm nhanh) ===
    if (categorySearchInput) {
        categorySearchInput.addEventListener("input", (e) => {
            const keyword = e.target.value.toLowerCase();
            const items = document.querySelectorAll(".cat-item");
            
            items.forEach(item => {
                const name = item.getAttribute("data-name");
                if (name.includes(keyword)) {
                    item.style.display = "flex";
                } else {
                    item.style.display = "none";
                }
            });
        });
    }

    // === 5. EVENT HANDLERS ===
    
    if (backBtn) {
        backBtn.addEventListener("click", () => {
            window.location.href = "index.html"; 
        });
    }

    if (form) {
        form.addEventListener("submit", async (e) => {
            e.preventDefault(); 
            
            // Reset thông báo
            messageDiv.textContent = "Đang xử lý...";
            messageDiv.className = "message loading"; // Bạn cần CSS class này
            messageDiv.style.display = "block";

            // Lấy value từ form
            const titleVal = document.getElementById("course-title").value.trim();
            const descVal = document.getElementById("course-description").value.trim();
            const priceVal = document.getElementById("course-price").value;
            const discPriceVal = document.getElementById("course-discount-price")?.value || 0; 

            // Lấy danh sách ID danh mục đã chọn
            const selectedCatIds = Array.from(document.querySelectorAll('input[name="categories"]:checked'))
                                        .map(cb => parseInt(cb.value));

            if (selectedCatIds.length === 0) {
                messageDiv.textContent = "Lỗi: Vui lòng chọn ít nhất một danh mục!";
                messageDiv.className = "message error";
                return;
            }

            // 1. Chuẩn bị Object Course
            const courseData = {
                title: titleVal,
                description: descVal,
                price: Number(priceVal),
                discountPrice: Number(discPriceVal),
                categoryIds: selectedCatIds // Backend cần List<Long>
            };

            // 2. Đóng gói vào FormData (Multipart)
            const formData = new FormData();
            
            // Backend nhận @RequestPart("data") là JSON
            // Quan trọng: Phải set type application/json cho blob này
            const jsonBlob = new Blob([JSON.stringify(courseData)], { type: "application/json" });
            formData.append("data", jsonBlob);

            // Backend nhận @RequestPart("thumbnail") là File
            const thumbnailInput = document.getElementById("course-thumbnail");
            if (thumbnailInput.files.length > 0) {
                formData.append("thumbnail", thumbnailInput.files[0]);
            }

            try {
                const response = await fetch(API_ENDPOINT.COURSE.CREATE, {
                    method: "POST",
                    // LƯU Ý: Không set Content-Type thủ công khi dùng FormData
                    headers: { 
                        "Authorization": "Bearer " + token 
                    },
                    body: formData 
                });

                if (!response.ok) {
                    const errText = await response.text();
                    try {
                        const errJson = JSON.parse(errText);
                        throw new Error(errJson.message || "Lỗi tạo khóa học");
                    } catch {
                        throw new Error(errText || "Lỗi tạo khóa học (" + response.status + ")");
                    }
                }

                const newCourse = await response.json();

                messageDiv.textContent = "Tạo thành công! Đang chuyển hướng...";
                messageDiv.className = "message success";
                
                // Lưu ID khóa học mới để trang edit biết mà load
                sessionStorage.setItem("adminEditCourseId", newCourse.id);
                
                // Chuyển hướng sang trang Edit để thêm chương/bài học
                setTimeout(() => {
                    window.location.href = "edit.html"; 
                }, 1000);

            } catch (error) {
                console.error(error);
                messageDiv.textContent = "Lỗi: " + error.message;
                messageDiv.className = "message error";
            }
        });
    }

    // INIT
    loadCategories();
});