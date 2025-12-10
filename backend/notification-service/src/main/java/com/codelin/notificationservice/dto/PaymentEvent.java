package com.codelin.notificationservice.dto;

import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@NoArgsConstructor
@AllArgsConstructor
public class PaymentEvent {
    private String orderId;
    private Long userId;
    private Long courseId;
    private Double amount;
    private String couponCode;
    private String status;
}