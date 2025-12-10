package com.codelin.courseservice.dto;

import lombok.Builder;
import lombok.Data;
import java.time.LocalDateTime;

@Data
@Builder
public class ReviewResponse {
    private Long id;
    private String content;
    private Integer rating;
    private Long userId;

    private String username;
    private String avatar;

    private String createdAt;
}