-- ==========================================
-- 1. BẢNG DANH MỤC (CATEGORIES)
-- ==========================================
CREATE TABLE IF NOT EXISTS categories (
                                          id BIGINT PRIMARY KEY AUTO_INCREMENT,
                                          name VARCHAR(255) NOT NULL,
    slug VARCHAR(255) UNIQUE NOT NULL,
    parent_id BIGINT NULL,
    sort_order INT DEFAULT 0,
    CONSTRAINT fk_category_parent FOREIGN KEY (parent_id) REFERENCES categories(id) ON DELETE SET NULL,
    INDEX idx_parent (parent_id)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ==========================================
-- 2. BẢNG KHÓA HỌC (COURSES)
-- ==========================================
CREATE TABLE IF NOT EXISTS courses (
                                       id BIGINT PRIMARY KEY AUTO_INCREMENT,
                                       title VARCHAR(255) NOT NULL,
    slug VARCHAR(255) UNIQUE NOT NULL,
    description TEXT,
    thumbnail_url VARCHAR(255),
    price DECIMAL(10, 2) DEFAULT 0.00,
    discount_price DECIMAL(10, 2),
    status VARCHAR(50) DEFAULT 'DRAFT', -- DRAFT, PUBLISHED, ARCHIVED
    instructor_id BIGINT NOT NULL, -- ID của người tạo (User Service)
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    INDEX idx_instructor (instructor_id),
    INDEX idx_status (status)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ==========================================
-- 3. LIÊN KẾT COURSE - CATEGORY (N-N)
-- ==========================================
CREATE TABLE IF NOT EXISTS course_categories (
                                                 course_id BIGINT NOT NULL,
                                                 category_id BIGINT NOT NULL,
                                                 PRIMARY KEY (course_id, category_id),
    CONSTRAINT fk_cc_course FOREIGN KEY (course_id) REFERENCES courses(id) ON DELETE CASCADE,
    CONSTRAINT fk_cc_category FOREIGN KEY (category_id) REFERENCES categories(id) ON DELETE CASCADE
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ==========================================
-- 4. CHƯƠNG HỌC (CHAPTERS/SECTIONS)
-- ==========================================
CREATE TABLE IF NOT EXISTS chapters (
                                        id BIGINT PRIMARY KEY AUTO_INCREMENT,
                                        course_id BIGINT NOT NULL,
                                        title VARCHAR(255) NOT NULL,
    description TEXT,
    sort_order INT DEFAULT 0,
    CONSTRAINT fk_chapter_course FOREIGN KEY (course_id) REFERENCES courses(id) ON DELETE CASCADE,
    INDEX idx_chapter_course (course_id)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ==========================================
-- 5. BÀI GIẢNG (LESSONS)
-- ==========================================
CREATE TABLE IF NOT EXISTS lessons (
                                       id BIGINT PRIMARY KEY AUTO_INCREMENT,
                                       chapter_id BIGINT NOT NULL,
                                       title VARCHAR(255) NOT NULL,
    content TEXT,
    video_url VARCHAR(255),
    video_type VARCHAR(50), -- YOUTUBE, CLOUDINARY
    duration_seconds BIGINT DEFAULT 0, -- Lưu tổng giây
    sort_order INT DEFAULT 0,
    is_previewable BOOLEAN DEFAULT FALSE,
    status VARCHAR(20) DEFAULT 'DRAFT',
    CONSTRAINT fk_lesson_chapter FOREIGN KEY (chapter_id) REFERENCES chapters(id) ON DELETE CASCADE,
    INDEX idx_lesson_chapter (chapter_id)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ==========================================
-- 6. TIẾN ĐỘ HỌC (LESSON_PROGRESS)
-- ==========================================
CREATE TABLE IF NOT EXISTS lesson_progress (
                                               id BIGINT PRIMARY KEY AUTO_INCREMENT,
                                               user_id BIGINT NOT NULL,
                                               lesson_id BIGINT NOT NULL,
                                               is_completed BOOLEAN DEFAULT FALSE,
                                               watched_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                                               updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
                                               UNIQUE KEY uk_user_lesson (user_id, lesson_id),
    CONSTRAINT fk_progress_lesson FOREIGN KEY (lesson_id) REFERENCES lessons(id) ON DELETE CASCADE,
    INDEX idx_progress_user (user_id)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ==========================================
-- 7. ĐÁNH GIÁ (REVIEWS)
-- ==========================================
CREATE TABLE IF NOT EXISTS reviews (
                                       id BIGINT PRIMARY KEY AUTO_INCREMENT,
                                       user_id BIGINT NOT NULL,
                                       course_id BIGINT NOT NULL,
                                       rating INT CHECK (rating >= 1 AND rating <= 5),
    comment TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    UNIQUE KEY uk_review_user_course (user_id, course_id),
    CONSTRAINT fk_review_course FOREIGN KEY (course_id) REFERENCES courses(id) ON DELETE CASCADE,
    INDEX idx_review_course (course_id)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ==========================================
-- 8. MÃ GIẢM GIÁ (COUPONS)
-- ==========================================
CREATE TABLE IF NOT EXISTS coupons (
                                       id BIGINT PRIMARY KEY AUTO_INCREMENT,
                                       code VARCHAR(50) UNIQUE NOT NULL,
    discount_percent INT,
    discount_amount DECIMAL(10, 2),
    max_discount_amount DECIMAL(10, 2),
    min_order_value DECIMAL(10, 2) DEFAULT 0,
    valid_from TIMESTAMP,
    valid_to TIMESTAMP,
    max_usage INT,
    usage_count INT DEFAULT 0,
    status VARCHAR(20) DEFAULT 'ACTIVE',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ==========================================
-- 9. GHI DANH (ENROLLMENTS)
-- ==========================================
CREATE TABLE IF NOT EXISTS enrollments (
                                           id BIGINT PRIMARY KEY AUTO_INCREMENT,
                                           user_id BIGINT NOT NULL,
                                           course_id BIGINT NOT NULL,
                                           status VARCHAR(20) DEFAULT 'ACTIVE',
    price_paid DECIMAL(10, 2) DEFAULT 0.00,
    coupon_code VARCHAR(50) NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    UNIQUE KEY uk_user_course (user_id, course_id),
    CONSTRAINT fk_enrollment_course FOREIGN KEY (course_id) REFERENCES courses(id) ON DELETE CASCADE
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;