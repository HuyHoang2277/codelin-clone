package com.codelin.authservice.service;

import com.codelin.authservice.dto.ProfileUpdateRequest;
import com.codelin.authservice.dto.UserProfileResponse;
import org.springframework.web.multipart.MultipartFile;

import java.util.List;

public interface UserService {

    List<UserProfileResponse> getAllUserProfiles();

    UserProfileResponse getMyProfile(Long userId, String email);

    UserProfileResponse updateProfile(Long userId, ProfileUpdateRequest request, MultipartFile avatarFile);

    UserProfileResponse getUserProfileById(Long userId);
}