package com.codelin.courseservice.consumer;

import com.codelin.courseservice.dto.event.PaymentEvent;
import com.codelin.courseservice.util.AppConstants;
import com.codelin.courseservice.service.EnrollmentService;
import com.fasterxml.jackson.databind.ObjectMapper;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.kafka.annotation.KafkaListener;
import org.springframework.stereotype.Component;

import java.math.BigDecimal;

@Component
@RequiredArgsConstructor
@Slf4j
public class EnrollmentConsumer {

    private final EnrollmentService enrollmentService;
    private final ObjectMapper objectMapper;

    @KafkaListener(topics = AppConstants.KAFKA_TOPIC_PAYMENT_SUCCESS, groupId = "course-service-group")
    public void handlePaymentSuccess(String message) {
        try {
            PaymentEvent event = objectMapper.readValue(message, PaymentEvent.class);

            if ("SUCCESS".equals(event.getStatus())) {
                try {
                    // Convert Double -> BigDecimal cho đúng chuẩn SQL
                    BigDecimal price = BigDecimal.valueOf(event.getAmount());

                    // Giả sử PaymentEvent chưa có coupon, ta để null hoặc update DTO sau
                    String couponCode = null;

                    enrollmentService.enrollUser(
                            event.getUserId(),
                            event.getCourseId(),
                            price,
                            couponCode
                    );
                } catch (Exception e) {
                    log.warn("Lỗi ghi danh (Enrollment): {}", e.getMessage());
                }
            }
        } catch (Exception e) {
            log.error("Lỗi Kafka Consumer: {}", e.getMessage());
        }
    }
}