package com.codelin.authservice.event;

import com.codelin.authservice.service.EmailService;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import lombok.RequiredArgsConstructor;
import org.springframework.kafka.annotation.KafkaListener;
import org.springframework.stereotype.Component;

@Component
@RequiredArgsConstructor
public class NotificationListener {

    private final EmailService emailService;
    private final ObjectMapper objectMapper; // Để parse JSON

    @KafkaListener(topics = "notification-topic", groupId = "auth-group")
    public void handleNotification(String message) {
        System.out.println(">>> KAFKA RECEIVER: Nhận được tin nhắn: " + message);

        try {
            JsonNode json = objectMapper.readTree(message);
            String email = json.get("email").asText();
            String type = json.get("type").asText();

            if ("FORGOT_PASSWORD".equals(type)) {
                String otp = json.get("otp").asText();
                emailService.sendOtpEmail(email, otp);
            } else if ("WELCOME".equals(type)) {
                System.out.println("Simulation: Sending welcome email to " + email);
            }

        } catch (Exception e) {
            System.err.println("Lỗi xử lý message Kafka: " + e.getMessage());
        }
    }
}