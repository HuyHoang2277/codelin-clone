package com.codelin.authservice.controller;

import com.codelin.authservice.dto.*;
import com.codelin.authservice.service.AuthService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/v1/auth")
@RequiredArgsConstructor
public class AuthController {

    private final AuthService authService;


    @PostMapping("/register")
    public ResponseEntity<?> register(@RequestBody RegisterRequest registerRequest) {
        try {
            authService.register(registerRequest);
            return ResponseEntity.ok("Đăng ký thành công!");
        } catch (RuntimeException e) {
            return ResponseEntity.badRequest().body(e.getMessage());
        }
    }

    @PostMapping("/login")
    public ResponseEntity<?> login(@RequestBody LoginRequest loginRequest) {
        try {
            return ResponseEntity.ok(authService.login(loginRequest));
        } catch (Exception e) {
            return ResponseEntity.status(401).body("Đăng nhập thất bại: " + e.getMessage());
        }
    }

    @PostMapping("/forgot-password")
    public ResponseEntity<?> forgotPassword(@RequestBody ForgotPasswordRequest request) {
        authService.forgotPassword(request.getEmail());
        return ResponseEntity.ok("Mã OTP đã được gửi đến email.");
    }

    @PostMapping("/reset-password")
    public ResponseEntity<?> resetPassword(@RequestBody ResetPasswordRequest request) {
        try {
            authService.resetPassword(request.getEmail(), request.getOtp(), request.getNewPassword());
            return ResponseEntity.ok("Đặt lại mật khẩu thành công!");
        } catch (RuntimeException e) {
            return ResponseEntity.badRequest().body(e.getMessage());
        }
    }


    @PostMapping("/change-password")
    public ResponseEntity<?> changePassword(
            @RequestHeader("X-auth-user-email") String email,
            @RequestBody ChangePasswordRequest request) {
        try {
            if (email == null) return ResponseEntity.status(401).body("Unauthorized");
            authService.changePassword(email, request.getOldPassword(), request.getNewPassword());
            return ResponseEntity.ok("Đổi mật khẩu thành công!");
        } catch (RuntimeException e) {
            return ResponseEntity.badRequest().body(e.getMessage());
        }
    }

    @GetMapping("/admin/accounts")
    @PreAuthorize("hasAnyRole('ADMIN', 'SUPER_ADMIN')")
    public ResponseEntity<?> getAllAccounts() {
        return ResponseEntity.ok(authService.getAllAccounts());
    }

    @PutMapping("/admin/accounts/{id}/status")
    @PreAuthorize("hasAnyRole('ADMIN', 'SUPER_ADMIN')")
    public ResponseEntity<?> updateStatus(@PathVariable Long id, @RequestParam Integer status) {
        authService.updateAccountStatus(id, status);
        return ResponseEntity.ok("Cập nhật trạng thái tài khoản thành công");
    }

    @PutMapping("/admin/accounts/{id}/roles/admin")
    @PreAuthorize("hasRole('SUPER_ADMIN')")
    public ResponseEntity<?> upgradeToAdmin(@PathVariable Long id) {
        authService.upgradeToAdmin(id);
        return ResponseEntity.ok("Đã nâng cấp user thành Admin");
    }

    @PutMapping("/admin/accounts/{id}/roles/user")
    @PreAuthorize("hasRole('SUPER_ADMIN')")
    public ResponseEntity<?> downgradeToUser(@PathVariable("id") Long id) {
        authService.downgradeToUser(id);
        return ResponseEntity.ok("Đã hạ cấp về quyền User");
    }
}