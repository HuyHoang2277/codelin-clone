package com.codelin.courseservice.controller;

import com.codelin.courseservice.dto.*;
import com.codelin.courseservice.service.CourseService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.util.List;

@RestController
@RequestMapping("/api/v1/courses")
@RequiredArgsConstructor
public class CourseController {

    private final CourseService courseService;

    // ==================================================================
    // 1. QUẢN TRỊ (ADMIN/SUPER_ADMIN)
    // ==================================================================

    @PostMapping(consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @PreAuthorize("hasAnyRole('ADMIN', 'SUPER_ADMIN')")
    public ResponseEntity<?> createCourse(
            @RequestPart("data") @Valid CourseRequest request,
            @RequestPart(value = "thumbnail", required = false) MultipartFile thumbnail,
            @RequestHeader(value = "X-auth-user-id") String userIdStr
    ) {
        if (userIdStr == null) return ResponseEntity.status(HttpStatus.UNAUTHORIZED).body("Unauthorized");
        try {
            Long userId = Long.parseLong(userIdStr);
            CourseResponse response = courseService.createCourse(request, thumbnail, userId);
            return ResponseEntity.status(HttpStatus.CREATED).body(response);
        } catch (RuntimeException e) {
            return ResponseEntity.badRequest().body(e.getMessage());
        }
    }

    @PutMapping(value = "/{id}", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @PreAuthorize("hasAnyRole('ADMIN', 'SUPER_ADMIN')")
    public ResponseEntity<?> updateCourse(
            @PathVariable("id") Long id,
            @RequestPart(value = "data", required = false) CourseUpdateRequest request,
            @RequestPart(value = "thumbnail", required = false) MultipartFile thumbnail
    ) {
        CourseUpdateRequest dataParam = (request != null) ? request : new CourseUpdateRequest();
        try {
            return ResponseEntity.ok(courseService.updateCourse(id, dataParam, thumbnail));
        } catch (RuntimeException e) {
            return ResponseEntity.badRequest().body(e.getMessage());
        }
    }

    @DeleteMapping("/{id}")
    @PreAuthorize("hasAnyRole('ADMIN', 'SUPER_ADMIN')")
    public ResponseEntity<?> deleteCourse(@PathVariable("id") Long id) {
        try {
            courseService.deleteCourse(id);
            return ResponseEntity.ok("Xóa khóa học thành công");
        } catch (RuntimeException e) {
            return ResponseEntity.badRequest().body(e.getMessage());
        }
    }

    @PutMapping("/{id}/status")
    @PreAuthorize("hasAnyRole('ADMIN', 'SUPER_ADMIN')")
    public ResponseEntity<?> changeStatus(
            @PathVariable("id") Long id,
            @RequestParam("status") String status
    ) {
        try {
            courseService.changeCourseStatus(id, status);
            return ResponseEntity.ok("Cập nhật trạng thái thành công: " + status);
        } catch (RuntimeException e) {
            return ResponseEntity.badRequest().body(e.getMessage());
        }
    }

    @GetMapping("/admin")
    @PreAuthorize("hasAnyRole('ADMIN', 'SUPER_ADMIN')")
    public ResponseEntity<?> getAllCoursesAdmin() {
        return ResponseEntity.ok(courseService.getAllCoursesAdmin());
    }

    // ==================================================================
    // 2. PUBLIC APIs (Trang chủ, Chi tiết)
    // ==================================================================

    @GetMapping
    public ResponseEntity<Page<CourseResponse>> getPublishedCourses(
            @RequestParam(name = "page", defaultValue = "0") int page,
            @RequestParam(name = "size", defaultValue = "12") int size
    ) {
        return ResponseEntity.ok(courseService.getPublishedCourses(page, size));
    }

    @GetMapping("/{slug}")
    public ResponseEntity<?> getCourseBySlug(@PathVariable("slug") String slug) {
        try {
            return ResponseEntity.ok(courseService.getCourseBySlug(slug));
        } catch (RuntimeException e) {
            return ResponseEntity.status(HttpStatus.NOT_FOUND).body(e.getMessage());
        }
    }

    @GetMapping("/detail/{id}")
    public ResponseEntity<?> getCourseDetail(@PathVariable("id") Long id) {
        try {
            return ResponseEntity.ok(courseService.getCourseDetail(id));
        } catch (RuntimeException e) {
            return ResponseEntity.status(HttpStatus.NOT_FOUND).body(e.getMessage());
        }
    }

    // ==================================================================
    // 3. USER PROFILE APIs (Khóa học của tôi, Biểu đồ)
    // ==================================================================

    @GetMapping("/my-courses")
    public ResponseEntity<?> getMyCourses(
            @RequestHeader(value = "X-auth-user-id", required = false) String userIdStr
    ) {
        if (userIdStr == null) {
            return ResponseEntity.status(401).body("Unauthorized");
        }
        try {
            Long userId = Long.parseLong(userIdStr);
            // Đã sửa kiểu trả về đúng với Service
            List<UserCourseResponse> myCourses = courseService.getMyCourses(userId);
            return ResponseEntity.ok(myCourses);
        } catch (Exception e) {
            return ResponseEntity.badRequest().body("Lỗi: " + e.getMessage());
        }
    }

    @GetMapping("/activity-log")
    public ResponseEntity<?> getActivityLog(
            @RequestHeader(value = "X-auth-user-id", required = false) String userIdStr
    ) {
        if (userIdStr == null) return ResponseEntity.status(401).body("Unauthorized");
        try {
            return ResponseEntity.ok(courseService.getUserActivityLog(Long.parseLong(userIdStr)));
        } catch (Exception e) {
            return ResponseEntity.badRequest().body(e.getMessage());
        }
    }
}