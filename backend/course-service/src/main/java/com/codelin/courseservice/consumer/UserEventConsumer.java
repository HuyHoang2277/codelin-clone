package com.codelin.courseservice.consumer;

import com.codelin.courseservice.dto.event.UserEvent;
import com.codelin.courseservice.entity.UserSummary;
import com.codelin.courseservice.repository.UserSummaryRepository;
import com.fasterxml.jackson.databind.ObjectMapper; // Nên dùng Jackson để parse JSON
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.kafka.annotation.KafkaListener;
import org.springframework.stereotype.Component;

@Component
@RequiredArgsConstructor
@Slf4j
public class UserEventConsumer {

    private final UserSummaryRepository userSummaryRepository;
    private final ObjectMapper objectMapper; // Inject ObjectMapper

    @KafkaListener(topics = "user-events", groupId = "course-service-group")
    public void handleUserEvent(Object message) {
        try {
            UserEvent event;
            if (message instanceof String) {
                event = objectMapper.readValue((String) message, UserEvent.class);
            } else {
                event = objectMapper.convertValue(message, UserEvent.class);
            }

            log.info(">>> COURSE KAFKA: Received User Event: {} - Action: {}", event.getUsername(), event.getAction());

            UserSummary user = userSummaryRepository.findById(event.getUserId())
                    .orElse(UserSummary.builder().id(event.getUserId()).build());

            user.setUsername(event.getUsername());
            user.setFullName(event.getFullName());
            user.setAvatarUrl(event.getAvatarUrl());

            userSummaryRepository.save(user);

        } catch (Exception e) {
            log.error("Lỗi xử lý User Event từ Kafka: ", e);
        }
    }
}