package com.codelin.courseservice.service.impl;

import com.codelin.courseservice.dto.event.LessonEvent;
import com.codelin.courseservice.dto.LessonRequest;
import com.codelin.courseservice.dto.LessonResponse;
import com.codelin.courseservice.entity.Chapter;
import com.codelin.courseservice.entity.Lesson;
import com.codelin.courseservice.enums.VideoType;
import com.codelin.courseservice.exception.ResourceNotFoundException;
import com.codelin.courseservice.producer.LessonProducer;
import com.codelin.courseservice.repository.ChapterRepository;
import com.codelin.courseservice.repository.LessonRepository;
import com.codelin.courseservice.service.LessonService;
import com.codelin.courseservice.service.YoutubeService;
import lombok.RequiredArgsConstructor;
import org.modelmapper.ModelMapper;
import org.springframework.cache.annotation.CacheEvict;
import org.springframework.cache.annotation.CachePut;
import org.springframework.cache.annotation.Cacheable;
import org.springframework.data.redis.core.RedisTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import com.codelin.courseservice.repository.EnrollmentRepository;
import com.codelin.courseservice.repository.LessonProgressRepository;

@Service
@RequiredArgsConstructor
public class LessonServiceImpl implements LessonService {

    private final LessonRepository lessonRepository;
    private final ChapterRepository chapterRepository;
    private final YoutubeService youtubeService;
    private final ModelMapper modelMapper;
    private final LessonProducer lessonProducer;
    private final EnrollmentRepository enrollmentRepository;
    private final LessonProgressRepository lessonProgressRepository;

    // [1] Thay CacheManager bằng RedisTemplate để xóa cache thủ công đúng key
    private final RedisTemplate<String, Object> redisTemplate;

    // Key prefix phải khớp với bên CourseServiceImpl
    private static final String REDIS_KEY_COURSE_DETAIL = "codelin:courses:detail:";

    @Override
    @Transactional
    public LessonResponse createLesson(LessonRequest request) {
        Chapter chapter = chapterRepository.findById(request.getChapterId())
                .orElseThrow(() -> new ResourceNotFoundException("Chương không tồn tại"));

        if (request.getSortOrder() != null) {
            lessonRepository.incrementSortOrderFrom(chapter.getId(), request.getSortOrder());
        } else {
            Lesson lastLesson = lessonRepository.findTopByChapterIdOrderBySortOrderDesc(chapter.getId());
            request.setSortOrder(lastLesson != null ? lastLesson.getSortOrder() + 1 : 1);
        }

        long duration = calculateDuration(request.getVideoUrl());

        Lesson lesson = Lesson.builder()
                .chapter(chapter)
                .title(request.getTitle())
                .content(request.getContent())
                .videoUrl(request.getVideoUrl())
                .videoType(VideoType.YOUTUBE)
                .durationSeconds(duration)
                .sortOrder(request.getSortOrder())
                .isPreviewable(request.getIsPreviewable())
                .status("PUBLISHED")
                .build();

        Lesson saved = lessonRepository.save(lesson);

        // Bắn Kafka Event (Lưu ý: Nếu LessonProducer chưa config JsonSerializer, đoạn này có thể gây lỗi log nhưng transaction vẫn commit)
        try {
            lessonProducer.sendLessonEvent(LessonEvent.builder()
                    .lessonId(saved.getId())
                    .action("CREATE")
                    .title(saved.getTitle())
                    .chapterId(chapter.getId())
                    .build());
        } catch (Exception e) {
            System.err.println("Lỗi gửi Kafka: " + e.getMessage());
        }

        // [2] XÓA CACHE ĐÚNG KEY (Dùng RedisTemplate)
        clearCourseDetailCache(chapter.getCourse().getId());

        return mapToResponse(saved);
    }

    @Override
    @Cacheable(value = "lessons", key = "#id")
    public LessonResponse getLessonById(Long id) {
        Lesson lesson = lessonRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Bài học không tồn tại"));
        return mapToResponse(lesson);
    }

    @Override
    @Transactional
    @CachePut(value = "lessons", key = "#id")
    public LessonResponse updateLesson(Long id, LessonRequest request) {
        Lesson lesson = lessonRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Bài học không tồn tại"));

        if (!lesson.getVideoUrl().equals(request.getVideoUrl())) {
            long newDuration = calculateDuration(request.getVideoUrl());
            lesson.setDurationSeconds(newDuration);
            lesson.setVideoUrl(request.getVideoUrl());
        }

        lesson.setTitle(request.getTitle());
        lesson.setContent(request.getContent());
        lesson.setIsPreviewable(request.getIsPreviewable());
        if (request.getSortOrder() != null) lesson.setSortOrder(request.getSortOrder());

        Lesson updated = lessonRepository.save(lesson);

        try {
            lessonProducer.sendLessonEvent(LessonEvent.builder()
                    .lessonId(updated.getId())
                    .action("UPDATE")
                    .title(updated.getTitle())
                    .chapterId(lesson.getChapter().getId())
                    .build());
        } catch (Exception e) {
            System.err.println("Lỗi gửi Kafka: " + e.getMessage());
        }

        // [3] XÓA CACHE KHÓA HỌC KHI UPDATE
        clearCourseDetailCache(lesson.getChapter().getCourse().getId());

        return mapToResponse(updated);
    }

    @Override
    @Transactional
    @CacheEvict(value = "lessons", key = "#id")
    public void deleteLesson(Long id) {
        Lesson lesson = lessonRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Bài học không tồn tại"));

        Long chapterId = lesson.getChapter().getId();
        Long courseId = lesson.getChapter().getCourse().getId();
        String title = lesson.getTitle();

        lessonRepository.delete(lesson);

        try {
            lessonProducer.sendLessonEvent(LessonEvent.builder()
                    .lessonId(id)
                    .action("DELETE")
                    .title(title)
                    .chapterId(chapterId)
                    .build());
        } catch (Exception e) {
            System.err.println("Lỗi gửi Kafka: " + e.getMessage());
        }

        // [4] XÓA CACHE KHÓA HỌC KHI DELETE
        clearCourseDetailCache(courseId);
    }

    private long calculateDuration(String videoUrl) {
        if (videoUrl != null && videoUrl.contains("youtu")) {
            return youtubeService.getVideoDurationInSeconds(videoUrl);
        }
        return 0;
    }

    private LessonResponse mapToResponse(Lesson lesson) {
        LessonResponse res = modelMapper.map(lesson, LessonResponse.class);
        res.setDurationText(youtubeService.formatDuration(lesson.getDurationSeconds()));
        res.setChapterId(lesson.getChapter().getId());
        return res;
    }

    // [5] SỬA LẠI HÀM XÓA CACHE DÙNG REDIS TEMPLATE
    private void clearCourseDetailCache(Long courseId) {
        try {
            String key = REDIS_KEY_COURSE_DETAIL + courseId;
            redisTemplate.delete(key);
            // System.out.println("Cleared Redis Cache: " + key);
        } catch (Exception e) {
            System.err.println("Lỗi xóa cache Redis: " + e.getMessage());
        }
    }
    @Override
    public LessonResponse getLessonDetail(Long lessonId, Long userId) {
        // 1. Lấy bài học
        Lesson currentLesson = lessonRepository.findById(lessonId)
                .orElseThrow(() -> new ResourceNotFoundException("Bài học không tồn tại"));

        // 2. Check Enrollment (Phải mua rồi mới được học)
        boolean isEnrolled = enrollmentRepository.existsByUserIdAndCourseId(userId, currentLesson.getChapter().getCourse().getId());
        if (!isEnrolled && !currentLesson.getIsPreviewable()) {
            throw new RuntimeException("Bạn chưa đăng ký khóa học này");
        }

        // 3. CHECK LOGIC TUẦN TỰ (Sequential Unlock)
        boolean isLocked = false;
        String videoUrl = currentLesson.getVideoUrl();

        if (!currentLesson.getIsPreviewable()) { // Nếu không phải bài học thử
            // Tìm bài liền trước
            Lesson prevLesson = lessonRepository.findTopByChapterIdAndSortOrderLessThanOrderBySortOrderDesc(
                    currentLesson.getChapter().getId(), currentLesson.getSortOrder());

            // Nếu có bài trước -> Check xem bài trước đã xong chưa
            if (prevLesson != null) {
                boolean isPrevDone = lessonProgressRepository.isLessonCompleted(userId, prevLesson.getId());
                if (!isPrevDone) {
                    isLocked = true;
                    videoUrl = null; // ẨN LINK VIDEO ĐI
                }
            }
        }

        LessonResponse response = mapToResponse(currentLesson);
        response.setIsLocked(isLocked);
        response.setVideoUrl(videoUrl); // Trả về null nếu bị khóa

        return response;
    }

}