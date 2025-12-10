package com.codelin.authservice.service;

import com.codelin.authservice.dto.AccountResponse;
import com.codelin.authservice.dto.AuthResponse;
import com.codelin.authservice.dto.LoginRequest;
import com.codelin.authservice.dto.RegisterRequest;

import java.util.List;

public interface AuthService {

    void register(RegisterRequest request);
    AuthResponse login(LoginRequest request);

    void forgotPassword(String email);
    void resetPassword(String email, String otp, String newPassword);
    void changePassword(String email, String oldPassword, String newPassword);

    List<AccountResponse> getAllAccounts();
    void updateAccountStatus(Long id, Integer status); // Khóa/Mở khóa tài khoản

    void upgradeToAdmin(Long id);
    void downgradeToUser(Long id);
}