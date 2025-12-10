package com.codelin.notificationservice.consumer;

import com.codelin.notificationservice.dto.NotificationEvent;
import com.codelin.notificationservice.service.NotificationService;
import com.fasterxml.jackson.databind.ObjectMapper;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j; // [Thêm]
import org.springframework.kafka.annotation.KafkaListener;
import org.springframework.stereotype.Service;

@Service
@RequiredArgsConstructor
@Slf4j // [Thêm]
public class GeneralNotificationConsumer {

    private final NotificationService notificationService;
    private final ObjectMapper objectMapper;

    @KafkaListener(topics = "general-notifications", groupId = "notification-group")
    public void handleNotification(String message) {
        try {
            log.info(">>> GeneralConsumer nhận message: {}", message);

            NotificationEvent event = objectMapper.readValue(message, NotificationEvent.class);

            notificationService.sendNotification(event);

        } catch (Exception e) {
            log.error("Lỗi parse notification: ", e);
        }
    }
}