package com.codelin.courseservice.producer;

import com.codelin.courseservice.dto.event.LessonEvent;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.kafka.core.KafkaTemplate;
import org.springframework.stereotype.Component;

@Component
@RequiredArgsConstructor
@Slf4j
public class LessonProducer {

    private final KafkaTemplate<String, Object> kafkaTemplate;
    private static final String TOPIC = "lesson-events";

    public void sendLessonEvent(LessonEvent event) {
        try {
            log.info("Gửi event Kafka: {}", event);
            kafkaTemplate.send(TOPIC, event.getLessonId().toString(), event);
        } catch (Exception e) {
            log.error("Lỗi khi gửi Kafka event: {}", e.getMessage());
        }
    }
}