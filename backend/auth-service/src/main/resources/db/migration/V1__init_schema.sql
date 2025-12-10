-- 1. Bảng Account
CREATE TABLE IF NOT EXISTS auth_accounts (
                                             id BIGINT PRIMARY KEY AUTO_INCREMENT,
                                             email VARCHAR(255) UNIQUE NOT NULL,
    password_hash VARCHAR(255),
    provider VARCHAR(50) NOT NULL DEFAULT 'credentials',
    provider_id VARCHAR(255),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    status INT DEFAULT 1,
    UNIQUE KEY unique_provider (provider, provider_id),
    INDEX idx_email (email)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 2. Bảng Role
CREATE TABLE IF NOT EXISTS auth_roles (
                                          id BIGINT PRIMARY KEY AUTO_INCREMENT,
                                          name VARCHAR(50) UNIQUE NOT NULL
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

INSERT IGNORE INTO auth_roles (name) VALUES ('ROLE_USER'), ('ROLE_ADMIN'), ('ROLE_SUPER_ADMIN');

-- 3. Bảng Account - Role
CREATE TABLE IF NOT EXISTS auth_account_roles (
                                                  account_id BIGINT NOT NULL,
                                                  role_id BIGINT NOT NULL,
                                                  PRIMARY KEY (account_id, role_id),
    CONSTRAINT fk_account_role_acc FOREIGN KEY (account_id) REFERENCES auth_accounts(id) ON DELETE CASCADE,
    CONSTRAINT fk_account_role_role FOREIGN KEY (role_id) REFERENCES auth_roles(id) ON DELETE CASCADE
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 4. Refresh Token
CREATE TABLE IF NOT EXISTS auth_refresh_tokens (
                                                   id BIGINT PRIMARY KEY AUTO_INCREMENT,
                                                   account_id BIGINT NOT NULL,
                                                   token VARCHAR(500) UNIQUE NOT NULL,
    expiry_date TIMESTAMP NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_refresh_token_acc FOREIGN KEY (account_id) REFERENCES auth_accounts(id) ON DELETE CASCADE,
    INDEX idx_token (token)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 5. Reset Password OTP
CREATE TABLE IF NOT EXISTS auth_password_reset_tokens (
                                                          id BIGINT PRIMARY KEY AUTO_INCREMENT,
                                                          email VARCHAR(255) NOT NULL,
    otp VARCHAR(10) NOT NULL,
    expiry_date TIMESTAMP NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_email_otp (email, otp)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 6. Bảng Profile
CREATE TABLE IF NOT EXISTS user_profiles (
                                             id_user BIGINT PRIMARY KEY,
                                             email VARCHAR(255) UNIQUE NOT NULL,
    full_name VARCHAR(100) NULL,
    username VARCHAR(50) UNIQUE NULL,
    date_of_birth DATE NULL,
    gender VARCHAR(10) DEFAULT 'OTHER',
    avatar_url VARCHAR(255) NULL,
    phone VARCHAR(20) NULL,
    hometown VARCHAR(150) NULL,
    bio TEXT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    CONSTRAINT fk_profile_user FOREIGN KEY (id_user) REFERENCES auth_accounts(id) ON DELETE CASCADE
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 7. Mạng xã hội
CREATE TABLE IF NOT EXISTS user_social_links (
                                                 id BIGINT PRIMARY KEY AUTO_INCREMENT,
                                                 profile_id BIGINT NOT NULL,
                                                 platform VARCHAR(100) NOT NULL,
    url VARCHAR(255) NOT NULL,
    description VARCHAR(255) NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    CONSTRAINT fk_profile_social FOREIGN KEY (profile_id) REFERENCES user_profiles(id_user) ON DELETE CASCADE
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 8. Activity log
CREATE TABLE IF NOT EXISTS user_activity_log (
                                                 id BIGINT PRIMARY KEY AUTO_INCREMENT,
                                                 user_id BIGINT NOT NULL,
                                                 action VARCHAR(255) NOT NULL,
    metadata JSON NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_user_log FOREIGN KEY (user_id) REFERENCES user_profiles(id_user) ON DELETE CASCADE
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 9. Notifications
CREATE TABLE IF NOT EXISTS user_notifications (
                                                  id BIGINT PRIMARY KEY AUTO_INCREMENT,
                                                  user_id BIGINT NOT NULL,
                                                  title VARCHAR(255) NOT NULL,
    message TEXT NOT NULL,
    link VARCHAR(255) NULL,
    is_read BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_user_notif FOREIGN KEY (user_id) REFERENCES user_profiles(id_user) ON DELETE CASCADE
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;