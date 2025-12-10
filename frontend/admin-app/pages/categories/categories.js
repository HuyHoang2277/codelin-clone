document.addEventListener("DOMContentLoaded", async () => {
    
    // === 1. SETUP LAYOUT ===
    await loadComponent("sidebar-placeholder", "../../components/sidebar.html");
    await loadComponent("header-placeholder", "../../components/header.html");
    setupHeaderActions();

    document.getElementById("nav-categories")?.classList.add("active");

    // === 2. DOM ELEMENTS ===
    const tableBody = document.getElementById("category-table-body");
    const searchInput = document.getElementById("searchInput");
    
    const modal = document.getElementById("categoryModal");
    const modalTitle = document.getElementById("modalTitle");
    const openModalBtn = document.getElementById("openCreateModalBtn");
    const closeBtns = document.querySelectorAll(".close-btn, .close-btn-action");
    
    const form = document.getElementById("createCategoryForm");
    const catIdInput = document.getElementById("cat-id"); // Input ẩn lưu ID
    const nameInput = document.getElementById("cat-name");
    const parentSelect = document.getElementById("cat-parent");

    const token = getToken();
    if (!token) { window.location.href = "../login/index.html"; return; }

    let allCategories = []; // Cache local để search

    // === 3. FETCH DATA ===
    async function fetchCategories() {
        tableBody.innerHTML = '<tr><td colspan="5" style="text-align:center; padding: 20px;">Đang tải dữ liệu...</td></tr>';

        try {
            const response = await fetch(API_ENDPOINT.CATEGORY.GET_ALL, {
                headers: { "Authorization": "Bearer " + token }
            });

            if (!response.ok) throw new Error("Lỗi tải danh mục");

            const data = await response.json();
            allCategories = data;

            renderTable(data);
            renderParentOptions(data);

        } catch (error) {
            console.error(error);
            tableBody.innerHTML = `<tr><td colspan="5" style="color:red; text-align:center;">Lỗi: ${error.message}</td></tr>`;
        }
    }

    // === 4. RENDER TABLE ===
    function renderTable(list) {
        if (list.length === 0) {
            tableBody.innerHTML = '<tr><td colspan="5" style="text-align:center; padding: 20px;">Chưa có danh mục nào.</td></tr>';
            return;
        }

        // Sắp xếp: Cha trước con sau
        list.sort((a, b) => (a.parentId || 0) - (b.parentId || 0));

        tableBody.innerHTML = "";
        
        list.forEach(cat => {
            const row = document.createElement("tr");
            
            // Format tên (thụt đầu dòng nếu là con)
            let nameDisplay = `<strong>${cat.name}</strong>`;
            if (cat.parentId) {
                nameDisplay = `<span style="color: #666; margin-left: 20px;">↳ ${cat.name}</span>`;
            }

            // Badge Cha/Con
            const parentDisplay = cat.parentName 
                ? `<span class="badge-child">${cat.parentName}</span>` 
                : `<span class="badge-root">Danh mục Gốc</span>`;

            // Encode object để truyền vào hàm Edit
            const catString = encodeURIComponent(JSON.stringify(cat));

            row.innerHTML = `
                <td>#${cat.id}</td>
                <td>${nameDisplay}</td>
                <td><code>/${cat.slug}</code></td>
                <td>${parentDisplay}</td>
                <td class="text-center">
                    <div class="action-buttons">
                        <button class="btn-icon btn-edit" onclick="openEditModal('${catString}')" title="Sửa">
                            <i class="fas fa-edit"></i>
                        </button>
                        <button class="btn-icon btn-delete" onclick="deleteCategory(${cat.id})" title="Xóa">
                            <i class="fas fa-trash"></i>
                        </button>
                    </div>
                </td>
            `;
            tableBody.appendChild(row);
        });
    }

    // === 5. RENDER DROPDOWN OPTIONS ===
    function renderParentOptions(list) {
        parentSelect.innerHTML = `<option value="">-- Là Danh mục Gốc (Root) --</option>`;
        list.forEach(cat => {
            // Chỉ cho phép chọn danh mục cha (những cái không có parentId)
            // Hoặc tùy logic của bạn có cho phép đa cấp hay không
            if (!cat.parentId) {
                const option = document.createElement("option");
                option.value = cat.id;
                option.textContent = cat.name;
                parentSelect.appendChild(option);
            }
        });
    }

    // === 6. MODAL LOGIC ===
    
    // Mở Modal Thêm mới
    openModalBtn.onclick = () => {
        form.reset();
        catIdInput.value = ""; // Xóa ID => Chế độ Thêm mới
        modalTitle.textContent = "Thêm Danh mục Mới";
        modal.style.display = "block";
    }
    
    // Mở Modal Sửa (Global Function để HTML gọi được)
    window.openEditModal = (catString) => {
        const cat = JSON.parse(decodeURIComponent(catString));
        
        catIdInput.value = cat.id;
        nameInput.value = cat.name;
        parentSelect.value = cat.parentId || "";

        modalTitle.textContent = "Cập nhật Danh mục";
        modal.style.display = "block";
    };

    // Đóng Modal
    closeBtns.forEach(btn => {
        btn.onclick = () => {
            modal.style.display = "none";
            form.reset();
        }
    });

    window.onclick = (e) => { if (e.target == modal) modal.style.display = "none"; }

    // === 7. SUBMIT FORM (CREATE & UPDATE) ===
    form.addEventListener("submit", async (e) => {
        e.preventDefault();
        
        const id = catIdInput.value; // Lấy ID từ input ẩn
        const name = nameInput.value;
        const parentId = parentSelect.value ? parseInt(parentSelect.value) : null;

        // Validate chọn cha là chính mình
        if (id && parentId == id) {
            alert("Lỗi: Không thể chọn chính danh mục này làm cha!");
            return;
        }

        const payload = { name, parentId };
        
        // Quyết định API
        let url = API_ENDPOINT.CATEGORY.CREATE;
        let method = "POST";
        let msg = "Tạo mới thành công!";

        if (id) { // Chế độ Sửa
            url = API_ENDPOINT.CATEGORY.UPDATE(id);
            method = "PUT";
            msg = "Cập nhật thành công!";
        }

        try {
            const res = await fetch(url, {
                method: method,
                headers: {
                    "Content-Type": "application/json",
                    "Authorization": "Bearer " + token
                },
                body: JSON.stringify(payload)
            });

            if (!res.ok) throw new Error(await res.text());

            alert(msg);
            modal.style.display = "none";
            form.reset();
            fetchCategories(); // Reload data

        } catch (err) {
            alert("Lỗi: " + err.message);
        }
    });

    // === 8. DELETE CATEGORY (Global) ===
    window.deleteCategory = async (id) => {
        if (confirm("Bạn có chắc chắn muốn xóa danh mục này?")) {
            try {
                const res = await fetch(API_ENDPOINT.CATEGORY.DELETE(id), {
                    method: "DELETE",
                    headers: { "Authorization": "Bearer " + token }
                });

                if (res.ok) {
                    alert("Xóa thành công!");
                    fetchCategories();
                } else {
                    throw new Error(await res.text());
                }
            } catch (err) {
                alert("Lỗi khi xóa: " + err.message);
            }
        }
    };

    // === 9. SEARCH CLIENT-SIDE ===
    searchInput.addEventListener("input", (e) => {
        const keyword = e.target.value.toLowerCase();
        const filtered = allCategories.filter(c => c.name.toLowerCase().includes(keyword));
        renderTable(filtered);
    });

    // INIT
    fetchCategories();
});