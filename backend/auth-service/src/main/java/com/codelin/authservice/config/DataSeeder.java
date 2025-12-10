package com.codelin.authservice.config;

import com.codelin.authservice.entity.Account;
import com.codelin.authservice.entity.Role;
import com.codelin.authservice.entity.UserProfile;
import com.codelin.authservice.enums.Gender;
import com.codelin.authservice.enums.UserRole;
import com.codelin.authservice.repository.AccountRepository;
import com.codelin.authservice.repository.RoleRepository;
import com.codelin.authservice.repository.UserProfileRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.boot.CommandLineRunner;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.util.HashSet;
import java.util.Set;

@Component
@RequiredArgsConstructor
public class DataSeeder implements CommandLineRunner {

    private final AccountRepository accountRepository;
    private final RoleRepository roleRepository;
    private final UserProfileRepository userProfileRepository;
    private final PasswordEncoder passwordEncoder;

    @Override
    @Transactional
    public void run(String... args) throws Exception {
        System.out.println(">>> DATA SEEDING: Đang kiểm tra dữ liệu...");

        Role roleUser = createRoleIfNotFound(UserRole.ROLE_USER);
        Role roleAdmin = createRoleIfNotFound(UserRole.ROLE_ADMIN);
        Role roleSuperAdmin = createRoleIfNotFound(UserRole.ROLE_SUPER_ADMIN);

        if (accountRepository.count() > 0) {
            System.out.println(">>> DATA SEEDING: Account đã tồn tại. Bỏ qua bước tạo User.");
            return;
        }

        System.out.println(">>> DATA SEEDING: Bắt đầu tạo User mẫu...");

        // 3. Tạo 1 SUPER ADMIN
        createAccount("admin@gmail.com", "123456", "Super Admin", roleSuperAdmin);

        // 4. Tạo 1 ADMIN THƯỜNG
        createAccount("manager@gmail.com", "123456", "Quản Lý Viên", roleAdmin);

        // 5. Tạo 15 USER MẪU
        for (int i = 1; i <= 15; i++) {
            String email = "user" + i + "@gmail.com";
            String name = "Học Viên " + i;
            createAccount(email, "123456", name, roleUser);
        }

        System.out.println(">>> DATA SEEDING: Hoàn tất!");
    }

    // Hàm phụ để check và tạo Role an toàn
    private Role createRoleIfNotFound(UserRole roleName) {
        return roleRepository.findByName(roleName)
                .orElseGet(() -> {
                    Role r = new Role();
                    r.setName(roleName);
                    return roleRepository.save(r);
                });
    }

    private void createAccount(String email, String password, String fullName, Role role) {
        // Check trùng email lần cuối cho chắc
        if (accountRepository.existsByEmail(email)) {
            return;
        }

        Account account = Account.builder()
                .email(email)
                .password(passwordEncoder.encode(password))
                .status(1) // Active
                .roles(new HashSet<>(Set.of(role)))
                .build();

        Account savedAccount = accountRepository.save(account);

        UserProfile profile = UserProfile.builder()
                .account(savedAccount)
                .email(email)
                .fullName(fullName)
                .username(email.split("@")[0])
                .avatarUrl("https://ui-avatars.com/api/?name=" + fullName.replace(" ", "+") + "&background=random")
                .bio("Tài khoản mẫu.")
                .dateOfBirth(LocalDate.of(1990 + (int)(Math.random() * 10), 1, 1))
                .gender(Gender.MALE)
                .build();

        userProfileRepository.save(profile);
    }
}