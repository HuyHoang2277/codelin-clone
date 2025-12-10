// ================== HIỆU ỨNG SLIDING (GIỮ NGUYÊN) ==================
const registerButton = document.getElementById("register");
const loginButton = document.getElementById("login");
const container = document.getElementById("container");

if (registerButton && loginButton && container) {
  registerButton.onclick = () => (container.className = "active"); // Hiện form đăng ký
  loginButton.onclick = () => (container.className = "close"); // Hiện form đăng nhập
}

// ================== XỬ LÝ API ==================

document.addEventListener("DOMContentLoaded", function () {
  // --- 1. ĐĂNG NHẬP ---
  const loginForm = document.getElementById("loginForm");
  const btnLoginSubmit = document.getElementById("btnLoginSubmit");

  if (loginForm) {
    loginForm.addEventListener("submit", async function (e) {
      e.preventDefault();
      setLoading(btnLoginSubmit, true, "Đang xử lý...");

      const email = document.getElementById("loginEmail").value.trim();
      const password = document.getElementById("loginPassword").value.trim();

      try {
        // Gọi API từ config.js
        const res = await fetch(API_ENDPOINT.AUTH.LOGIN, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ email, password }),
        });

        if (!res.ok) {
          const err = await res.text(); // Hoặc res.json() tùy backend
          throw new Error(err || "Đăng nhập thất bại");
        }

        const data = await res.json();

        // Lưu Token
        localStorage.setItem("accessToken", data.token || data.accessToken);

        alert("Đăng nhập thành công!");
        window.location.href = "TrangChu.html";
      } catch (error) {
        console.error(error);
        alert("Lỗi: " + error.message); // Parse JSON error nếu cần
      } finally {
        setLoading(btnLoginSubmit, false, "Đăng nhập");
      }
    });
  }

  // --- 2. ĐĂNG KÝ ---
  const registerForm = document.getElementById("registerForm");
  const btnRegSubmit = document.getElementById("btnRegSubmit");

  if (registerForm) {
    registerForm.addEventListener("submit", async function (e) {
      e.preventDefault();

      const name = document.getElementById("regName").value.trim();
      const email = document.getElementById("regEmail").value.trim();
      const password = document.getElementById("regPassword").value.trim();
      const rePassword = document.getElementById("regRePassword").value.trim();

      if (password !== rePassword) {
        alert("Mật khẩu nhập lại không khớp!");
        return;
      }

      setLoading(btnRegSubmit, true, "Đang đăng ký...");

      try {
        // Gọi API
        const res = await fetch(API_ENDPOINT.AUTH.REGISTER, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            fullName: name,
            email: email,
            password: password,
            role: "USER", // Mặc định là User
          }),
        });

        if (!res.ok) {
          const err = await res.text();
          throw new Error(err || "Đăng ký thất bại");
        }

        alert("Đăng ký thành công! Vui lòng đăng nhập.");
        // Chuyển sang tab đăng nhập
        if (loginButton) loginButton.click();

        // Reset form
        registerForm.reset();
      } catch (error) {
        alert("Lỗi: " + error.message);
      } finally {
        setLoading(btnRegSubmit, false, "Đăng ký");
      }
    });
  }

  // --- 3. QUÊN MẬT KHẨU (MODAL) ---
  const forgotLink = document.getElementById("forgotPasswordLink");
  const modal = document.getElementById("forgotModal");
  const closeModal = document.querySelector(".close-modal");
  const forgotForm = document.getElementById("forgotForm");
  const btnForgot = document.getElementById("btnForgotSubmit");

  if (forgotLink && modal) {
    // Mở modal
    forgotLink.addEventListener("click", (e) => {
      e.preventDefault();
      modal.style.display = "flex";
    });

    // Đóng modal
    closeModal.addEventListener("click", () => (modal.style.display = "none"));
    window.addEventListener("click", (e) => {
      if (e.target === modal) modal.style.display = "none";
    });

    // Submit form quên mật khẩu
    forgotForm.addEventListener("submit", async (e) => {
      e.preventDefault();
      const email = document.getElementById("forgotEmail").value.trim();
      setLoading(btnForgot, true, "Đang gửi...");

      try {
        const res = await fetch(
          API_ENDPOINT.AUTH.FORGOT_PASSWORD + `?email=${email}`,
          {
            method: "POST",
          }
        );

        if (!res.ok) throw new Error("Không tìm thấy email hoặc lỗi hệ thống");

        alert(
          "Yêu cầu thành công! Vui lòng kiểm tra email để đặt lại mật khẩu."
        );
        modal.style.display = "none";
      } catch (error) {
        alert("Lỗi: " + error.message);
      } finally {
        setLoading(btnForgot, false, "Gửi yêu cầu");
      }
    });
  }
});

function setLoading(btn, isLoading, text) {
  if (isLoading) {
    btn.disabled = true;
    btn.innerHTML = `<i class="fas fa-spinner fa-spin"></i> ${text}`;
    btn.style.opacity = "0.7";
  } else {
    btn.disabled = false;
    btn.textContent = text;
    btn.style.opacity = "1";
  }
}
  const wrapper = document.querySelector(".wrapper");
  const signUpLink = document.querySelector(".signUp-link");
  const signInLink = document.querySelector(".signIn-link");

  if (signUpLink && signInLink && wrapper) {
    signUpLink.addEventListener("click", (e) => {
      e.preventDefault();
      wrapper.classList.add("animate-signUp");
      wrapper.classList.remove("animate-signIn");
    });

    signInLink.addEventListener("click", (e) => {
      e.preventDefault();
      wrapper.classList.add("animate-signIn");
      wrapper.classList.remove("animate-signUp");
    });
  }
