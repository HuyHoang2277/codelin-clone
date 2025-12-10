CREATE TABLE IF NOT EXISTS payment_transactions (
                                                    id BIGINT PRIMARY KEY AUTO_INCREMENT,

                                                    user_id BIGINT NOT NULL,
                                                    course_id BIGINT NOT NULL,

                                                    amount DECIMAL(10, 2) NOT NULL, -- Số tiền thanh toán
    coupon_code VARCHAR(50),        -- Mã giảm giá (nếu có)

-- Thông tin từ VNPay trả về
    bank_code VARCHAR(50),
    transaction_no VARCHAR(50),     -- Mã giao dịch phía VNPay
    response_code VARCHAR(10),      -- 00 là thành công

    status VARCHAR(20) DEFAULT 'PENDING', -- PENDING, SUCCESS, FAILED

    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;