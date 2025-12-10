package com.codelin.paymentservice.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.math.BigDecimal;
import java.time.LocalDateTime;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class PaymentResponse {
    private Long id;
    private Long userId;
    private Long courseId;
    private BigDecimal amount;
    private String transactionNo;
    private String bankCode;
    private String status;
    private LocalDateTime createdAt;
}