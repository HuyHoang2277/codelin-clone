package com.codelin.paymentservice.dto.event;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@Builder
@AllArgsConstructor
@NoArgsConstructor
public class PaymentEvent {
    private String orderId;
    private Long userId;
    private Long courseId;
    private Double amount;
    private String couponCode;
    private String status;
}