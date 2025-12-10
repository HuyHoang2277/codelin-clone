-- ==========================================
-- DATABASE: codelin_user
-- Mô tả: Lưu toàn bộ dữ liệu liên quan tới người dùng
-- (profile, social links, settings, activity log, notifications)
-- ==========================================

CREATE DATABASE IF NOT EXISTS codelin_user
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE codelin_user;

-- ==========================================
-- BẢNG THÔNG TIN NGƯỜI DÙNG (PROFILE)
-- ==========================================

CREATE TABLE IF NOT EXISTS user_profiles (
                                             id_user INT PRIMARY KEY,                           -- Liên kết logic với auth_accounts.id (DB codelin_auth)

                                             full_name VARCHAR(100) NULL,                       -- Tên đầy đủ
    username VARCHAR(50) UNIQUE NULL,                  -- /@username duy nhất

    date_of_birth DATE NULL,
    gender ENUM('male', 'female', 'other') DEFAULT 'other',

    avatar_url VARCHAR(255) NULL,                      -- Ảnh đại diện
    cover_url VARCHAR(255) NULL,                       -- Ảnh bìa

    phone VARCHAR(20) NULL,
    hometown VARCHAR(150) NULL,                        -- Quê quán

    bio TEXT NULL,                                     -- Giới thiệu bản thân

    is_completed BOOLEAN DEFAULT FALSE,                -- Hồ sơ đã hoàn thiện chưa?

    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;


-- ==========================================
-- BẢNG MẠNG XÃ HỘI NGƯỜI DÙNG
-- 1 user_profiles -> N user_social_links
-- ==========================================

CREATE TABLE IF NOT EXISTS user_social_links (
                                                 id INT PRIMARY KEY AUTO_INCREMENT,

                                                 profile_id INT NOT NULL,                           -- Tham chiếu user_profiles.id_user
                                                 platform VARCHAR(100) NOT NULL,                    -- facebook, github, instagram, ...

    url VARCHAR(255) NOT NULL,                         -- Link tới social
    description VARCHAR(255) NULL,                     -- Mô tả ngắn (VD: "Trang cá nhân", "Portfolio")

    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,

    INDEX idx_profile (profile_id),
    FOREIGN KEY (profile_id) REFERENCES user_profiles(id_user) ON DELETE CASCADE
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;


-- ==========================================
-- BẢNG CÀI ĐẶT NGƯỜI DÙNG (SETTINGS)
-- 1 user_profiles -> 1 user_settings
-- ==========================================

CREATE TABLE IF NOT EXISTS user_settings (
                                             id_user INT PRIMARY KEY,                            -- 1-1 với user_profiles.id_user

                                             is_profile_public BOOLEAN DEFAULT TRUE,             -- Hồ sơ công khai hay không
                                             notify_email BOOLEAN DEFAULT TRUE,                  -- Nhận email thông báo
                                             notify_system BOOLEAN DEFAULT TRUE,                 -- Nhận thông báo trong hệ thống
                                             theme ENUM('light', 'dark') DEFAULT 'light',        -- Giao diện sáng/tối
    language VARCHAR(10) DEFAULT 'vi',                  -- Ngôn ngữ (vi, en,...)

    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,

    FOREIGN KEY (id_user) REFERENCES user_profiles(id_user) ON DELETE CASCADE
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;


-- ==========================================
-- BẢNG LỊCH SỬ HOẠT ĐỘNG NGƯỜI DÙNG
-- Dùng cho audit/log: login, update profile, mua khóa,...
-- ==========================================

CREATE TABLE IF NOT EXISTS user_activity_log (
                                                 id INT PRIMARY KEY AUTO_INCREMENT,

                                                 user_id INT NOT NULL,                               -- Ai thực hiện hành động
                                                 action VARCHAR(255) NOT NULL,                       -- Ví dụ: LOGIN, UPDATE_PROFILE, PURCHASE_COURSE
    metadata JSON NULL,                                 -- Thông tin bổ sung: IP, device, course_id,...

    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,

    INDEX idx_user_action (user_id),
    FOREIGN KEY (user_id) REFERENCES user_profiles(id_user) ON DELETE CASCADE
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;


-- ==========================================
-- BẢNG THÔNG BÁO NGƯỜI DÙNG
-- ==========================================

CREATE TABLE IF NOT EXISTS user_notifications (
                                                  id INT PRIMARY KEY AUTO_INCREMENT,

                                                  user_id INT NOT NULL,                               -- Gửi cho user nào
                                                  title VARCHAR(255) NOT NULL,                        -- Tiêu đề thông báo
    message TEXT NOT NULL,                              -- Nội dung chi tiết
    link VARCHAR(255) NULL,                             -- Link để user click tới (VD: /courses/123)

    is_read BOOLEAN DEFAULT FALSE,                      -- Đã đọc hay chưa

    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,

    INDEX idx_user (user_id),
    FOREIGN KEY (user_id) REFERENCES user_profiles(id_user) ON DELETE CASCADE
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
