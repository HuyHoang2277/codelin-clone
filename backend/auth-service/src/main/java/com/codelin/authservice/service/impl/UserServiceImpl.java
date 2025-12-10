package com.codelin.authservice.service.impl;

import com.cloudinary.Cloudinary;
import com.cloudinary.utils.ObjectUtils;
import com.codelin.authservice.dto.ProfileUpdateRequest;
import com.codelin.authservice.dto.SocialLinkResponse;
import com.codelin.authservice.dto.UserProfileResponse;
import com.codelin.authservice.dto.event.UserEvent; // Import DTO UserEvent
import com.codelin.authservice.entity.UserProfile;
import com.codelin.authservice.repository.UserProfileRepository;
import com.codelin.authservice.service.UserService;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.kafka.core.KafkaTemplate; // Import Kafka
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
@Slf4j
public class UserServiceImpl implements UserService {

    private final UserProfileRepository userProfileRepository;
    private final Cloudinary cloudinary;

    // [THÊM MỚI] Inject KafkaTemplate
    private final KafkaTemplate<String, Object> kafkaTemplate;

    @Override
    public List<UserProfileResponse> getAllUserProfiles() {
        return userProfileRepository.findAll().stream()
                .map(this::mapToResponse)
                .collect(Collectors.toList());
    }

    @Override
    public UserProfileResponse getMyProfile(Long accountId, String email) {
        UserProfile profile = userProfileRepository.findByAccountId(accountId)
                .or(() -> userProfileRepository.findByEmail(email))
                .orElseThrow(() -> new RuntimeException("Hồ sơ người dùng không tồn tại"));

        return mapToResponse(profile);
    }

    @Override
    @Transactional
    public UserProfileResponse updateProfile(Long accountId, ProfileUpdateRequest request, MultipartFile avatarFile) {
        UserProfile profile = userProfileRepository.findByAccountId(accountId)
                .orElseThrow(() -> new RuntimeException("Hồ sơ người dùng không tồn tại"));

        // 1. Xử lý upload ảnh
        if (avatarFile != null && !avatarFile.isEmpty()) {
            try {
                Map uploadResult = cloudinary.uploader().upload(avatarFile.getBytes(), ObjectUtils.emptyMap());
                String url = uploadResult.get("url").toString();
                profile.setAvatarUrl(url);
            } catch (IOException e) {
                throw new RuntimeException("Lỗi upload ảnh đại diện: " + e.getMessage());
            }
        }

        // 2. Cập nhật các trường thông tin khác
        if (request.getFullName() != null) profile.setFullName(request.getFullName());

        if (request.getUsername() != null && !request.getUsername().equals(profile.getUsername())) {
            if (userProfileRepository.existsByUsername(request.getUsername())) {
                throw new RuntimeException("Username đã tồn tại, vui lòng chọn tên khác");
            }
            profile.setUsername(request.getUsername());
        }

        if (request.getBio() != null) profile.setBio(request.getBio());
        if (request.getPhone() != null) profile.setPhone(request.getPhone());
        if (request.getHometown() != null) profile.setHometown(request.getHometown());
        if (request.getDateOfBirth() != null) profile.setDateOfBirth(request.getDateOfBirth());
        if (request.getGender() != null) profile.setGender(request.getGender());

        UserProfile savedProfile = userProfileRepository.save(profile);

        // =========================================================================
        // 3. [QUAN TRỌNG] Bắn sự kiện Kafka sang Course Service để đồng bộ UserSummary
        // =========================================================================
        try {
            UserEvent event = UserEvent.builder()
                    .userId(profile.getAccount().getId()) // Lấy ID của Account
                    .username(savedProfile.getUsername())
                    .fullName(savedProfile.getFullName())
                    .avatarUrl(savedProfile.getAvatarUrl())
                    .action("UPDATE")
                    .build();

            // Gửi vào topic 'user-events'
            kafkaTemplate.send("user-events", event);
            log.info(">>> KAFKA: Sent User Update Event for user: {}", savedProfile.getUsername());

        } catch (Exception e) {
            log.error("Lỗi gửi Kafka User Update: ", e);
        }
        // =========================================================================

        return mapToResponse(savedProfile);
    }

    @Override
    public UserProfileResponse getUserProfileById(Long accountId) {
        UserProfile profile = userProfileRepository.findByAccountId(accountId)
                .orElseThrow(() -> new RuntimeException("Hồ sơ người dùng không tồn tại"));
        return mapToResponse(profile);
    }

    private UserProfileResponse mapToResponse(UserProfile profile) {
        return UserProfileResponse.builder()
                .id(profile.getId())
                .accountId(profile.getAccount().getId())
                .email(profile.getEmail())
                .fullName(profile.getFullName())
                .username(profile.getUsername())
                .avatarUrl(profile.getAvatarUrl())
                .bio(profile.getBio())
                .phone(profile.getPhone())
                .hometown(profile.getHometown())
                .dateOfBirth(profile.getDateOfBirth())
                .gender(profile.getGender())
                .socialLinks(profile.getSocialLinks() == null ? null :
                        profile.getSocialLinks().stream().map(s -> SocialLinkResponse.builder()
                                .id(s.getId())
                                .platform(s.getPlatform())
                                .url(s.getUrl())
                                .build()).collect(Collectors.toList()))
                .build();
    }
}