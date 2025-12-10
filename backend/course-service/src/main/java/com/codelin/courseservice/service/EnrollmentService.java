package com.codelin.courseservice.service;

import com.codelin.courseservice.dto.UpdateProgressRequest;
import java.math.BigDecimal;
import java.util.Map;
public interface EnrollmentService {
    void enrollUser(Long userId, Long courseId, BigDecimal pricePaid, String couponCode);

    boolean checkLessonAccess(Long userId, Long lessonId);

    void updateLessonProgress(Long userId, UpdateProgressRequest request);

    boolean isEnrolled(Long userId, Long courseId);

    Map<String, Long> getUserActivityLog(Long userId);
}