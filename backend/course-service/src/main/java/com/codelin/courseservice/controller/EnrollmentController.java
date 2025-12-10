package com.codelin.courseservice.controller;

import com.codelin.courseservice.dto.UpdateProgressRequest;
import com.codelin.courseservice.service.EnrollmentService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.math.BigDecimal;
import java.util.Map;

@RestController
@RequestMapping("/api/v1/courses") // Vẫn dùng prefix này để FE không phải sửa nhiều
@RequiredArgsConstructor
public class EnrollmentController {

    private final EnrollmentService enrollmentService;

    // 1. Kiểm tra xem User đã đăng ký khóa học này chưa
    @GetMapping("/{courseId}/check-enrollment")
    public ResponseEntity<?> checkEnrollment(
            @PathVariable Long courseId,
            @RequestHeader(value = "X-auth-user-id", required = false) String userIdStr
    ) {
        if (userIdStr == null) {
            // Nếu chưa login thì trả về false (chưa mua)
            return ResponseEntity.ok(Map.of("enrolled", false));
        }
        try {
            Long userId = Long.parseLong(userIdStr);
            boolean isEnrolled = enrollmentService.isEnrolled(userId, courseId);
            return ResponseEntity.ok(Map.of("enrolled", isEnrolled));
        } catch (Exception e) {
            return ResponseEntity.ok(Map.of("enrolled", false));
        }
    }

    // 2. Đăng ký khóa học (Dành cho khóa Miễn phí)
    @PostMapping("/{courseId}/enroll")
    public ResponseEntity<?> enrollFreeCourse(
            @PathVariable Long courseId,
            @RequestHeader(value = "X-auth-user-id") String userIdStr
    ) {
        if (userIdStr == null) return ResponseEntity.status(401).body("Unauthorized");
        try {
            Long userId = Long.parseLong(userIdStr);
            // Khóa miễn phí: Price = 0, Coupon = null
            enrollmentService.enrollUser(userId, courseId, BigDecimal.ZERO, null);
            return ResponseEntity.ok("Đăng ký thành công");
        } catch (RuntimeException e) {
            return ResponseEntity.badRequest().body(e.getMessage());
        }
    }

    // 3. Cập nhật tiến độ học (Khi xem video)
    @PostMapping("/progress")
    public ResponseEntity<?> updateProgress(
            @RequestHeader(value = "X-auth-user-id") String userIdStr,
            @RequestBody @Valid UpdateProgressRequest request
    ) {
        if (userIdStr == null) return ResponseEntity.status(401).body("Unauthorized");
        try {
            Long userId = Long.parseLong(userIdStr);
            enrollmentService.updateLessonProgress(userId, request);
            return ResponseEntity.ok("Cập nhật tiến độ thành công");
        } catch (RuntimeException e) {
            return ResponseEntity.badRequest().body(e.getMessage());
        }
    }

    @GetMapping("/lessons/{lessonId}/access")
    public ResponseEntity<?> checkLessonAccess(
            @PathVariable Long lessonId,
            @RequestHeader(value = "X-auth-user-id") String userIdStr
    ) {
        if (userIdStr == null) return ResponseEntity.status(401).body(false);
        try {
            Long userId = Long.parseLong(userIdStr);
            boolean canAccess = enrollmentService.checkLessonAccess(userId, lessonId);
            return ResponseEntity.ok(Map.of("canAccess", canAccess));
        } catch (Exception e) {
            return ResponseEntity.status(403).body(e.getMessage());
        }
    }
}