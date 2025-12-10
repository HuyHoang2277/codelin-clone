package com.codelin.authservice.dto;

import com.codelin.authservice.enums.Gender;
import lombok.Data;
import java.time.LocalDate;

@Data
public class ProfileUpdateRequest {
    private String fullName;
    private String username;
    private String bio;
    private String phone;
    private String hometown;
    private LocalDate dateOfBirth;
    private Gender gender;
}