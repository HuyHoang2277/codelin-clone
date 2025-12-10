package com.codelin.courseservice.dto;

import lombok.Builder;
import lombok.Data;
import java.math.BigDecimal;
import java.time.LocalDateTime;

@Data
@Builder
public class UserCourseResponse {
    private Long courseId;
    private String title;
    private String slug;
    private String thumbnailUrl;
    private String instructorName;

    private Double progressPercent;
    private Boolean isCompleted;
    private LocalDateTime enrolledAt;
    private LocalDateTime lastAccessedAt;
}