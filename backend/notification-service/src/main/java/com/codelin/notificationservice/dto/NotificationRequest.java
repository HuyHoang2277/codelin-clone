package com.codelin.notificationservice.dto;

import lombok.Data;

@Data
public class NotificationRequest {
    private Long userId;
    private String title;
    private String message;
    private String type;
    private String targetUrl;
}