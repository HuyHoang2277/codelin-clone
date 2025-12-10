package com.codelin.courseservice.dto.event;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@AllArgsConstructor
@NoArgsConstructor
@Builder
public class NotificationEvent {
    private Long userId;
    private String title;
    private String message;
    private String type;
    private String targetUrl;
    private Long timestamp;
}