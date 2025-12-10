package com.codelin.courseservice.consumer;

import com.codelin.courseservice.dto.event.PaymentEvent;
import com.codelin.courseservice.service.CouponService;
import com.fasterxml.jackson.databind.ObjectMapper;
import lombok.RequiredArgsConstructor;
import org.springframework.kafka.annotation.KafkaListener;
import org.springframework.stereotype.Service;

@Service
@RequiredArgsConstructor
public class PaymentConsumer {

    private final CouponService couponService;
    private final ObjectMapper objectMapper;

    @KafkaListener(topics = "payment-success-events", groupId = "course-group")
    public void handlePaymentSuccess(String message) {
        try {
            PaymentEvent event = objectMapper.readValue(message, PaymentEvent.class);

            if (event.getCouponCode() != null && !event.getCouponCode().isEmpty()) {
                couponService.useCoupon(event.getCouponCode());
            }

        } catch (Exception e) {
            System.err.println("Lỗi xử lý Payment Event tại Course Service: " + e.getMessage());
        }
    }
}