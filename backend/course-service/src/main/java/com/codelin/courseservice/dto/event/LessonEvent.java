package com.codelin.courseservice.dto.event;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class LessonEvent {
    private Long lessonId;
    private String action;
    private String title;
    private Long chapterId;
}