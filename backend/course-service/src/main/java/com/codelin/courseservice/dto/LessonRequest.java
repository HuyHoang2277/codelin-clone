package com.codelin.courseservice.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import lombok.Data;

@Data
public class LessonRequest {
    @NotNull(message = "Chapter ID không được để trống")
    private Long chapterId;

    @NotBlank(message = "Tên bài học không được để trống")
    private String title;

    private String content;

    @NotBlank(message = "Video URL không được để trống")
    private String videoUrl;

    private Integer sortOrder;

    private Boolean isPreviewable;
}