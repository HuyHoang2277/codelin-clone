package com.codelin.authservice.dto;

import com.codelin.authservice.enums.Gender;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.LocalDate;
import java.util.List;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class UserProfileResponse {
    private Long id;

    private Long accountId;

    private String email;
    private String fullName;
    private String username;
    private String avatarUrl;
    private String bio;
    private String phone;
    private String hometown;
    private LocalDate dateOfBirth;
    private Gender gender;

    private List<SocialLinkResponse> socialLinks;
}