package com.codelin.courseservice.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.io.Serializable;
import java.util.List;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class ChapterResponse implements Serializable {
    private Long id;
    private String title;
    private String description;
    private Integer sortOrder;
    private Long courseId;

    private List<LessonResponse> lessons;
}