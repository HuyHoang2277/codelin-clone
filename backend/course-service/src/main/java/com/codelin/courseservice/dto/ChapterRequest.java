package com.codelin.courseservice.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import lombok.Data;

@Data
public class ChapterRequest {
    @NotNull(message = "Phải chọn khóa học")
    private Long courseId;

    @NotBlank(message = "Tên chương không được để trống")
    private String title;

    private String description;
    private Integer sortOrder;
}