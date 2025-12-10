package com.codelin.authservice.controller;

import com.codelin.authservice.dto.ProfileUpdateRequest;
import com.codelin.authservice.service.UserService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

@RestController
@RequestMapping("/api/v1/users")
@RequiredArgsConstructor
public class UserController {

    private final UserService userService;

    // [MỚI] API Lấy danh sách User (Dành cho Admin)
    @GetMapping
    @PreAuthorize("hasAnyRole('ADMIN', 'SUPER_ADMIN')")
    public ResponseEntity<?> getAllUserProfiles() {
        return ResponseEntity.ok(userService.getAllUserProfiles());
    }

    @GetMapping("/my-profile")
    @PreAuthorize("isAuthenticated()")
    public ResponseEntity<?> getMyProfile(
            @RequestHeader("X-auth-user-id") String userIdStr,
            // [FIX LỖI 403] Thêm required = false để không bắt buộc phải có email từ Gateway
            @RequestHeader(value = "X-auth-user-email", required = false) String email
    ) {
        if (userIdStr == null) {
            return ResponseEntity.status(401).body("Unauthorized");
        }
        try {
            Long accountId = Long.parseLong(userIdStr);
            return ResponseEntity.ok(userService.getMyProfile(accountId, email));
        } catch (Exception e) {
            return ResponseEntity.badRequest().body("Lỗi: " + e.getMessage());
        }
    }

    // [LƯU Ý] Hàm này ĐÃ CÓ chức năng upload ảnh (biến avatar)
    @PutMapping(value = "/my-profile", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @PreAuthorize("isAuthenticated()")
    public ResponseEntity<?> updateProfile(
            @RequestHeader("X-auth-user-id") String userIdStr,
            @RequestPart("data") ProfileUpdateRequest request,
            @RequestPart(value = "avatar", required = false) MultipartFile avatar
    ) {
        if (userIdStr == null) return ResponseEntity.status(401).body("Unauthorized");
        try {
            Long accountId = Long.parseLong(userIdStr);
            return ResponseEntity.ok(userService.updateProfile(accountId, request, avatar));
        } catch (RuntimeException e) {
            return ResponseEntity.badRequest().body(e.getMessage());
        }
    }

    @GetMapping("/{id}")
    @PreAuthorize("hasAnyRole('ADMIN', 'SUPER_ADMIN')")
    public ResponseEntity<?> getUserProfileById(@PathVariable Long id) {
        try {
            return ResponseEntity.ok(userService.getUserProfileById(id));
        } catch (RuntimeException e) {
            return ResponseEntity.status(404).body(e.getMessage());
        }
    }
}