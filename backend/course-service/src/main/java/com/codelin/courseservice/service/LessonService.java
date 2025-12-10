package com.codelin.courseservice.service;

import com.codelin.courseservice.dto.LessonRequest;
import com.codelin.courseservice.dto.LessonResponse;

public interface LessonService {
    LessonResponse createLesson(LessonRequest request);

    LessonResponse getLessonById(Long id);

    LessonResponse updateLesson(Long id, LessonRequest request);

    void deleteLesson(Long id);

    LessonResponse getLessonDetail(Long lessonId, Long userId);
}