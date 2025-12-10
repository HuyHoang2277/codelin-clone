package com.codelin.courseservice.service.impl;

import com.codelin.courseservice.dto.UpdateProgressRequest;
import com.codelin.courseservice.dto.event.NotificationEvent;
import com.codelin.courseservice.entity.Course;
import com.codelin.courseservice.entity.Enrollment;
import com.codelin.courseservice.entity.Lesson;
import com.codelin.courseservice.entity.LessonProgress;
import com.codelin.courseservice.exception.ResourceNotFoundException;
import com.codelin.courseservice.repository.CourseRepository;
import com.codelin.courseservice.repository.EnrollmentRepository;
import com.codelin.courseservice.repository.LessonProgressRepository;
import com.codelin.courseservice.repository.LessonRepository;
import com.codelin.courseservice.service.EnrollmentService;
import com.codelin.courseservice.util.AppConstants;
import com.fasterxml.jackson.databind.ObjectMapper; // Import quan trọng
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.kafka.core.KafkaTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

@Service
@RequiredArgsConstructor
@Slf4j
public class EnrollmentServiceImpl implements EnrollmentService {

    private final EnrollmentRepository enrollmentRepository;
    private final LessonProgressRepository progressRepository;
    private final CourseRepository courseRepository;
    private final LessonRepository lessonRepository;

    private final KafkaTemplate<String, String> kafkaTemplate;
    private final ObjectMapper objectMapper;

    @Override
    @Transactional
    public void enrollUser(Long userId, Long courseId, BigDecimal pricePaid, String couponCode) {
        if (enrollmentRepository.existsByUserIdAndCourseId(userId, courseId)) {
            throw new RuntimeException("Người dùng đã đăng ký khóa học này rồi.");
        }

        Course course = courseRepository.findById(courseId)
                .orElseThrow(() -> new ResourceNotFoundException("Khóa học không tồn tại"));

        if (!AppConstants.STATUS_PUBLISHED.equals(course.getStatus().name())) {
            throw new RuntimeException("Khóa học chưa được phát hành, không thể đăng ký.");
        }

        Enrollment enrollment = Enrollment.builder()
                .userId(userId)
                .course(course)
                .status(AppConstants.ENROLLMENT_STATUS_ACTIVE)
                .pricePaid(pricePaid != null ? pricePaid : BigDecimal.ZERO)
                .couponCode(couponCode)
                .build();

        enrollmentRepository.save(enrollment);

        try {
            NotificationEvent event = NotificationEvent.builder()
                    .userId(userId)
                    .type("SUCCESS")
                    .title("Đăng ký thành công!")
                    .message("Chào mừng bạn đến với khóa học: " + course.getTitle())
                    .targetUrl("/CourseDetail.html?id=" + course.getId()) // Link chuẩn User App
                    .timestamp(System.currentTimeMillis())
                    .build();

            String jsonMessage = objectMapper.writeValueAsString(event);

            kafkaTemplate.send("general-notifications", jsonMessage);

            log.info("Sent enrollment notification for user: {}", userId);

        } catch (Exception e) {
            log.error("Lỗi gửi thông báo Kafka (Enrollment): ", e);
        }
    }

    @Override
    public boolean checkLessonAccess(Long userId, Long lessonId) {
        Lesson currentLesson = lessonRepository.findById(lessonId)
                .orElseThrow(() -> new ResourceNotFoundException("Bài học không tồn tại"));

        Long courseId = currentLesson.getChapter().getCourse().getId();

        Enrollment enrollment = enrollmentRepository.findByUserIdAndCourseId(userId, courseId)
                .orElseThrow(() -> new ResourceNotFoundException("Bạn chưa ghi danh khóa học này"));

        if (AppConstants.ENROLLMENT_STATUS_CANCELLED.equals(enrollment.getStatus())) {
            return false;
        }

        Lesson prevLesson = lessonRepository.findTopByChapterIdAndSortOrderLessThanOrderBySortOrderDesc(
                currentLesson.getChapter().getId(),
                currentLesson.getSortOrder()
        );

        if (prevLesson == null) {
            return true;
        }

        return progressRepository.isLessonCompleted(userId, prevLesson.getId());
    }

    @Override
    @Transactional
    public void updateLessonProgress(Long userId, UpdateProgressRequest request) {
        Lesson lesson = lessonRepository.findById(request.getLessonId())
                .orElseThrow(() -> new ResourceNotFoundException("Bài học không tồn tại"));

        Long courseId = lesson.getChapter().getCourse().getId();

        Enrollment enrollment = enrollmentRepository.findByUserIdAndCourseId(userId, courseId)
                .orElseThrow(() -> new ResourceNotFoundException("Chưa ghi danh khóa học"));

        LessonProgress progress = progressRepository.findByUserIdAndLessonId(userId, lesson.getId())
                .orElseGet(() -> LessonProgress.builder()
                        .userId(userId)
                        .lesson(lesson)
                        .isCompleted(false)
                        .lastWatchedSecond(0L)
                        .build());

        progress.setLastWatchedSecond(request.getSecondsWatched());

        if (!progress.getIsCompleted()) {
            double percentWatched = 0;
            long totalDuration = request.getTotalDuration() != null && request.getTotalDuration() > 0
                    ? request.getTotalDuration()
                    : (lesson.getDurationSeconds() != null ? lesson.getDurationSeconds() : 0);

            if (totalDuration > 0) {
                percentWatched = (double) request.getSecondsWatched() / totalDuration;
            }

            if (percentWatched >= 0.9) {
                progress.setIsCompleted(true);
                checkCourseCompletion(enrollment, userId, courseId);
            }
        }

        progressRepository.save(progress);
    }

    @Override
    public boolean isEnrolled(Long userId, Long courseId) {
        return enrollmentRepository.existsByUserIdAndCourseId(userId, courseId);
    }

    @Override
    public Map<String, Long> getUserActivityLog(Long userId) {
        List<Object[]> results = progressRepository.getUserActivityLog(userId);
        Map<String, Long> activityMap = new HashMap<>();
        for (Object[] row : results) {
            String date = row[0].toString();
            Long count = ((Number) row[1]).longValue();
            activityMap.put(date, count);
        }
        return activityMap;
    }

    private void checkCourseCompletion(Enrollment enrollment, Long userId, Long courseId) {
        long completedCount = progressRepository.countCompletedLessonsByCourse(userId, courseId);
        long totalLessons = lessonRepository.countByChapter_Course_Id(courseId);

        if (totalLessons > 0 && completedCount == totalLessons) {
            enrollment.setStatus(AppConstants.ENROLLMENT_STATUS_COMPLETED);
            enrollmentRepository.save(enrollment);

            try {
                String courseName = enrollment.getCourse().getTitle();

                NotificationEvent event = NotificationEvent.builder()
                        .userId(userId)
                        .type("SUCCESS")
                        .title("Chúc mừng hoàn thành! 🎓")
                        .message("Bạn đã hoàn thành xuất sắc khóa học: " + courseName)
                        .targetUrl("/MyCourses.html") // Link về trang khóa học của tôi
                        .timestamp(System.currentTimeMillis())
                        .build();

                String jsonMessage = objectMapper.writeValueAsString(event);
                kafkaTemplate.send("general-notifications", jsonMessage);

                log.info("Sent completion notification for user: {} course: {}", userId, courseId);

            } catch (Exception e) {
                log.error("Lỗi gửi thông báo hoàn thành: ", e);
            }
        }
    }
}