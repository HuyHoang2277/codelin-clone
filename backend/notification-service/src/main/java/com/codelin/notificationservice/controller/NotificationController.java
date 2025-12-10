package com.codelin.notificationservice.controller;

import com.codelin.notificationservice.dto.NotificationRequest;
import com.codelin.notificationservice.dto.NotificationResponse;
import com.codelin.notificationservice.service.NotificationService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/notifications")
@RequiredArgsConstructor
// [QUAN TRỌNG] Đã bỏ @CrossOrigin để tránh lỗi "Duplicate Headers" với Gateway
public class NotificationController {

    private final NotificationService notificationService;

    // 1. Lấy danh sách thông báo
    @GetMapping("/user/{userId}")
    public ResponseEntity<List<NotificationResponse>> getUserNotifications(@PathVariable Long userId) {
        return ResponseEntity.ok(notificationService.getNotificationsByUserId(userId));
    }

    // 2. Admin gửi thông báo
    @PostMapping("/send")
    public ResponseEntity<String> sendNotification(@RequestBody NotificationRequest request) {
        notificationService.sendManualNotification(request);
        return ResponseEntity.ok("Đã gửi thông báo thành công!");
    }

    // 3. Đánh dấu đã đọc
    @PutMapping("/read-all/{userId}")
    public ResponseEntity<String> markAllRead(@PathVariable Long userId) {
        notificationService.markAllAsRead(userId);
        return ResponseEntity.ok("Đã đánh dấu tất cả là đã đọc");
    }
}