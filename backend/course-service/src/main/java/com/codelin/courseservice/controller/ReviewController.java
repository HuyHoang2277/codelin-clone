package com.codelin.courseservice.controller;

import com.codelin.courseservice.dto.ReviewRequest;
import com.codelin.courseservice.dto.ReviewResponse; // [MỚI] Import DTO
import com.codelin.courseservice.service.impl.ReviewServiceImpl;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.data.web.PageableDefault;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/v1/reviews")
@RequiredArgsConstructor
public class ReviewController {

    private final ReviewServiceImpl reviewService;

    @PostMapping
    @PreAuthorize("hasRole('USER')")
    public ResponseEntity<?> createReview(
            @RequestHeader(value = "X-auth-user-id") String userIdStr, // Lấy ID từ Header (Gateway gửi)
            @RequestBody @Valid ReviewRequest request
    ) {
        if (userIdStr == null) return ResponseEntity.status(401).body("Unauthorized");
        try {
            Long userId = Long.parseLong(userIdStr);
            reviewService.createReview(userId, request);
            return ResponseEntity.ok("Đánh giá thành công!");
        } catch (RuntimeException e) {
            return ResponseEntity.badRequest().body(e.getMessage());
        }
    }

    @GetMapping("/course/{courseId}")
    public ResponseEntity<Page<ReviewResponse>> getCourseReviews(
            @PathVariable Long courseId,
            @PageableDefault(size = 10, sort = "createdAt", direction = Sort.Direction.DESC) Pageable pageable) {

        return ResponseEntity.ok(reviewService.getReviewsByCourse(courseId, pageable));
    }

    @DeleteMapping("/{reviewId}")
    @PreAuthorize("hasAnyRole('ADMIN', 'SUPER_ADMIN')")
    public ResponseEntity<?> deleteReview(@PathVariable Long reviewId) {
        reviewService.deleteReviewAdmin(reviewId);
        return ResponseEntity.ok("Xóa đánh giá thành công");
    }
}