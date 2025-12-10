package com.codelin.notificationservice.consumer;

import com.codelin.notificationservice.dto.NotificationEvent;
import com.codelin.notificationservice.dto.PaymentEvent;
import com.codelin.notificationservice.service.NotificationService;
import com.fasterxml.jackson.databind.ObjectMapper;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j; // [Thêm]
import org.springframework.kafka.annotation.KafkaListener;
import org.springframework.stereotype.Service;

@Service
@RequiredArgsConstructor
@Slf4j
public class PaymentConsumer {

    private final NotificationService notificationService;
    private final ObjectMapper objectMapper;

    @KafkaListener(topics = "payment-success-events", groupId = "notification-group")
    public void handlePaymentSuccess(String message) {
        try {
            log.info(">>> PaymentConsumer nhận message: {}", message);

            PaymentEvent event = objectMapper.readValue(message, PaymentEvent.class);

            NotificationEvent notiEvent = NotificationEvent.builder()
                    .userId(event.getUserId())
                    .type("SUCCESS")
                    .title("Thanh toán thành công")
                    .message(String.format("Bạn đã mua khóa học thành công. Số tiền: %.0f VNĐ", event.getAmount()))
                    .targetUrl("/CourseDetail.html?id=" + event.getCourseId())
                    .timestamp(System.currentTimeMillis())
                    .build();

            notificationService.sendNotification(notiEvent);

        } catch (Exception e) {
            log.error("Lỗi xử lý Payment Event: ", e);
        }
    }
}