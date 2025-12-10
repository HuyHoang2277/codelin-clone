package com.codelin.notificationservice.service;

import com.codelin.notificationservice.dto.NotificationEvent;
import com.codelin.notificationservice.dto.NotificationRequest;
import com.codelin.notificationservice.dto.NotificationResponse;
import com.codelin.notificationservice.entity.Notification;
import com.codelin.notificationservice.entity.NotificationStatus; // Import Entity mới
import com.codelin.notificationservice.repository.NotificationRepository;
import com.codelin.notificationservice.repository.NotificationStatusRepository; // Import Repository mới
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.stereotype.Service;

import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.util.List;
import java.util.Optional;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
@Slf4j
public class NotificationService {

    private final SimpMessagingTemplate messagingTemplate;
    private final NotificationRepository notificationRepository;
    private final NotificationStatusRepository notificationStatusRepository;

    private static final DateTimeFormatter FORMATTER = DateTimeFormatter.ofPattern("yyyy-MM-dd HH:mm:ss");

    public void sendNotification(NotificationEvent event) {
        Notification entity = Notification.builder()
                .userId(event.getUserId()) // Null nếu là broadcast
                .title(event.getTitle())
                .message(event.getMessage())
                .type(event.getType())
                .targetUrl(event.getTargetUrl())
                .createdAt(LocalDateTime.now())
                .build();

        Notification saved = notificationRepository.save(entity);

        if (event.getUserId() != null) {
            NotificationStatus status = NotificationStatus.builder()
                    .notification(saved)
                    .userId(event.getUserId())
                    .isRead(false)
                    .build();
            notificationStatusRepository.save(status);
        }

        NotificationResponse response = mapToResponse(saved, false); // Mặc định tin mới là chưa đọc
        try {
            if (event.getUserId() != null) {
                messagingTemplate.convertAndSendToUser(
                        String.valueOf(event.getUserId()),
                        "/queue/notifications",
                        response
                );
            } else {
                messagingTemplate.convertAndSend("/topic/public", response);
            }
        } catch (Exception e) {
            log.error("Lỗi gửi WebSocket: ", e);
        }
    }

    public List<NotificationResponse> getNotificationsByUserId(Long userId) {
        List<Notification> notifications = notificationRepository.findByUserIdOrBroadcast(userId);

        return notifications.stream().map(n -> {
            boolean isRead = false;

            Optional<NotificationStatus> statusOpt = notificationStatusRepository.findByUserIdAndNotificationId(userId, n.getId());

            if (statusOpt.isPresent()) {
                isRead = statusOpt.get().isRead();
            }

            return mapToResponse(n, isRead);
        }).collect(Collectors.toList());
    }

    public void markAllAsRead(Long userId) {
        List<Notification> notifications = notificationRepository.findByUserIdOrBroadcast(userId);

        for (Notification n : notifications) {
            NotificationStatus status = notificationStatusRepository.findByUserIdAndNotificationId(userId, n.getId())
                    .orElse(NotificationStatus.builder()
                            .notification(n)
                            .userId(userId)
                            .isRead(false)
                            .build());

            if (!status.isRead()) {
                status.setRead(true);
                status.setReadAt(LocalDateTime.now());
                notificationStatusRepository.save(status);
            }
        }
    }

    private NotificationResponse mapToResponse(Notification n, boolean isRead) {
        String timeStr = (n.getCreatedAt() != null) ? n.getCreatedAt().format(FORMATTER) : "";
        return NotificationResponse.builder()
                .id(n.getId())
                .title(n.getTitle())
                .message(n.getMessage())
                .type(n.getType())
                .targetUrl(n.getTargetUrl())
                .isRead(isRead)
                .createdAt(timeStr)
                .build();
    }

    public void sendManualNotification(NotificationRequest request) {
        NotificationEvent event = NotificationEvent.builder()
                .userId(request.getUserId())
                .title(request.getTitle())
                .message(request.getMessage())
                .type(request.getType() != null ? request.getType() : "INFO")
                .targetUrl(request.getTargetUrl())
                .timestamp(System.currentTimeMillis())
                .build();
        sendNotification(event);
    }
}