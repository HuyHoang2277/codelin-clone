package com.codelin.authservice.service.impl;

import com.codelin.authservice.dto.*;
import com.codelin.authservice.dto.event.NotificationEvent;
import com.codelin.authservice.dto.event.UserEvent; // Import DTO UserEvent
import com.codelin.authservice.entity.*;
import com.codelin.authservice.enums.UserRole;
import com.codelin.authservice.repository.*;
import com.codelin.authservice.service.AuthService;
import com.codelin.authservice.utils.JwtService;
import jakarta.transaction.Transactional;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.kafka.core.KafkaTemplate;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;
import java.util.Random;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
@Slf4j
public class AuthServiceImpl implements AuthService {

    private final AccountRepository accountRepository;
    private final RoleRepository roleRepository;
    private final UserProfileRepository userProfileRepository;
    private final PasswordResetTokenRepository passwordResetTokenRepository;

    private final PasswordEncoder passwordEncoder;
    private final AuthenticationManager authenticationManager;
    private final JwtService jwtService;

    // Inject KafkaTemplate <String, Object> để gửi được mọi loại object
    private final KafkaTemplate<String, Object> kafkaTemplate;

    @Override
    @Transactional
    public void register(RegisterRequest request) {
        if (accountRepository.existsByEmail(request.getEmail())) {
            throw new RuntimeException("Email đã tồn tại trong hệ thống!");
        }

        // 1. Tạo Account
        Account account = Account.builder()
                .email(request.getEmail())
                .password(passwordEncoder.encode(request.getPassword()))
                .status(1) // 1: Active
                .build();

        Role userRole = roleRepository.findByName(UserRole.ROLE_USER)
                .orElseThrow(() -> new RuntimeException("Lỗi hệ thống: Không tìm thấy Role USER"));
        account.setRoles(Set.of(userRole));

        Account savedAccount = accountRepository.save(account);

        // 2. Tạo UserProfile mặc định
        UserProfile profile = UserProfile.builder()
                .account(savedAccount)
                .email(request.getEmail())
                .fullName("New User")
                .username("user_" + UUID.randomUUID().toString().substring(0, 8))
                .build();

        userProfileRepository.save(profile);

        // =========================================================================
        // 3. [MỚI] BẮN KAFKA USER EVENT (Để Course Service tạo UserSummary)
        // =========================================================================
        try {
            UserEvent userEvent = UserEvent.builder()
                    .userId(savedAccount.getId())
                    .username(profile.getUsername())
                    .fullName(profile.getFullName())
                    .avatarUrl(profile.getAvatarUrl()) // Có thể null lúc đầu
                    .action("CREATE")
                    .build();

            kafkaTemplate.send("user-events", userEvent);
            log.info(">>> KAFKA: Sent User Create Event: {}", savedAccount.getEmail());

        } catch (Exception e) {
            log.error("Lỗi gửi Kafka User Create: ", e);
        }

        // 4. Bắn Kafka Notification (Welcome Email)
        try {
            Map<String, Object> message = Map.of(
                    "email", request.getEmail(),
                    "type", "WELCOME"
            );
            kafkaTemplate.send("notification-topic", message);
            log.info(">>> KAFKA: Sent Welcome Notification");
        } catch (Exception e) {
            log.error("Lỗi gửi Kafka Welcome: ", e);
        }
    }

    @Override
    public AuthResponse login(LoginRequest request) {
        try {
            authenticationManager.authenticate(
                    new UsernamePasswordAuthenticationToken(request.getEmail(), request.getPassword())
            );
        } catch (Exception e) {
            throw new RuntimeException("Email hoặc mật khẩu không chính xác");
        }

        Account account = accountRepository.findByEmail(request.getEmail())
                .orElseThrow(() -> new RuntimeException("Không tìm thấy tài khoản"));

        String token = jwtService.generateToken(account);

        List<String> roles = account.getRoles().stream()
                .map(r -> r.getName().name())
                .collect(Collectors.toList());

        return new AuthResponse(token, account.getEmail(), roles);
    }

    @Override
    public void forgotPassword(String email) {
        Account account = accountRepository.findByEmail(email)
                .orElseThrow(() -> new RuntimeException("Không tìm thấy tài khoản với email này"));

        String otp = String.valueOf(new Random().nextInt(900000) + 100000);

        PasswordResetToken resetToken = PasswordResetToken.builder()
                .email(email)
                .otp(otp)
                .expiryDate(LocalDateTime.now().plusMinutes(5))
                .build();
        passwordResetTokenRepository.save(resetToken);

        // Gửi OTP qua Kafka
        Map<String, Object> message = Map.of(
                "email", email,
                "otp", otp,
                "type", "FORGOT_PASSWORD"
        );
        kafkaTemplate.send("notification-topic", message);

        System.out.println(">>> AUTH SERVICE: Đã bắn event OTP cho email: " + email);
    }

    @Override
    @Transactional
    public void resetPassword(String email, String otp, String newPassword) {
        PasswordResetToken resetToken = passwordResetTokenRepository.findByEmailAndOtp(email, otp)
                .orElseThrow(() -> new RuntimeException("Mã OTP không đúng hoặc không tồn tại"));

        if (resetToken.getExpiryDate().isBefore(LocalDateTime.now())) {
            throw new RuntimeException("Mã OTP đã hết hạn. Vui lòng yêu cầu mã mới.");
        }

        Account account = accountRepository.findByEmail(email)
                .orElseThrow(() -> new RuntimeException("Lỗi hệ thống: Không tìm thấy user"));

        account.setPassword(passwordEncoder.encode(newPassword));
        accountRepository.save(account);

        passwordResetTokenRepository.delete(resetToken);
    }

    @Override
    public void changePassword(String email, String oldPassword, String newPassword) {
        Account account = accountRepository.findByEmail(email)
                .orElseThrow(() -> new RuntimeException("User không tồn tại"));

        if (!passwordEncoder.matches(oldPassword, account.getPassword())) {
            throw new RuntimeException("Mật khẩu cũ không chính xác");
        }

        account.setPassword(passwordEncoder.encode(newPassword));
        accountRepository.save(account);

        // Bắn thông báo đổi mật khẩu thành công (Realtime Notification)
        try {
            NotificationEvent event = NotificationEvent.builder()
                    .userId(account.getId())
                    .type("WARNING")
                    .title("Thay đổi mật khẩu")
                    .message("Mật khẩu tài khoản của bạn vừa được thay đổi.")
                    .targetUrl("/Settings.html")
                    .timestamp(System.currentTimeMillis())
                    .build();

            // Gửi trực tiếp object NotificationEvent
            kafkaTemplate.send("general-notifications", event);

        } catch (Exception e) {
            log.error("Lỗi gửi thông báo Change Pass: ", e);
        }
    }

    @Override
    public List<AccountResponse> getAllAccounts() {
        return accountRepository.findAll().stream().map(acc -> AccountResponse.builder()
                .id(acc.getId())
                .email(acc.getEmail())
                .status(acc.getStatus())
                .provider(acc.getProvider().name())
                .createdAt(acc.getCreatedAt())
                .roles(acc.getRoles().stream().map(r -> r.getName().name()).collect(Collectors.toSet()))
                .build()).collect(Collectors.toList());
    }

    @Override
    public void updateAccountStatus(Long id, Integer status) {
        Account account = accountRepository.findById(id)
                .orElseThrow(() -> new RuntimeException("Account not found"));
        account.setStatus(status);
        accountRepository.save(account);
    }

    @Override
    @Transactional
    public void upgradeToAdmin(Long id) {
        Account account = accountRepository.findById(id)
                .orElseThrow(() -> new RuntimeException("Account not found"));

        Role adminRole = roleRepository.findByName(UserRole.ROLE_ADMIN)
                .orElseThrow(() -> new RuntimeException("Role ADMIN not found"));

        account.getRoles().add(adminRole);
        accountRepository.save(account);
    }

    @Override
    @Transactional
    public void downgradeToUser(Long id) {
        Account account = accountRepository.findById(id)
                .orElseThrow(() -> new RuntimeException("Account not found"));

        Role userRole = roleRepository.findByName(UserRole.ROLE_USER)
                .orElseThrow(() -> new RuntimeException("Role USER not found"));

        account.setRoles(Set.of(userRole));
        accountRepository.save(account);
    }
}