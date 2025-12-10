package com.codelin.courseservice.service.impl;

import com.codelin.courseservice.util.AppConstants;
import com.codelin.courseservice.dto.ChapterRequest;
import com.codelin.courseservice.dto.ChapterResponse;
import com.codelin.courseservice.dto.LessonResponse;
import com.codelin.courseservice.entity.Chapter;
import com.codelin.courseservice.entity.Course;
import com.codelin.courseservice.exception.ResourceNotFoundException;
import com.codelin.courseservice.repository.ChapterRepository;
import com.codelin.courseservice.repository.CourseRepository;
import com.codelin.courseservice.service.ChapterService;
import com.codelin.courseservice.service.YoutubeService;
import lombok.RequiredArgsConstructor;
import org.springframework.data.redis.core.RedisTemplate;
import org.springframework.kafka.core.KafkaTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.Comparator;
import java.util.List;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
public class ChapterServiceImpl implements ChapterService {

    private final ChapterRepository chapterRepository;
    private final CourseRepository courseRepository;
    private final YoutubeService youtubeService;

    private final RedisTemplate<String, Object> redisTemplate;
    private final KafkaTemplate<String, String> kafkaTemplate;

    private static final String REDIS_KEY_COURSE_DETAIL = "codelin:courses:detail:";

    private ChapterResponse mapToResponse(Chapter chapter) {
        ChapterResponse.ChapterResponseBuilder builder = ChapterResponse.builder()
                .id(chapter.getId())
                .title(chapter.getTitle())
                .sortOrder(chapter.getSortOrder())
                .courseId(chapter.getCourse().getId());

        if (chapter.getLessons() != null) {
            List<LessonResponse> lessonDtos = chapter.getLessons().stream()
                    .map(lesson -> LessonResponse.builder()
                            .id(lesson.getId())
                            .title(lesson.getTitle())
                            .videoUrl(lesson.getVideoUrl())
                            .videoType(lesson.getVideoType()) // Enum
                            .sortOrder(lesson.getSortOrder())
                            .durationSeconds(lesson.getDurationSeconds())
                            .durationText(youtubeService.formatDuration(lesson.getDurationSeconds() != null ? lesson.getDurationSeconds() : 0))
                            .isPreviewable(lesson.getIsPreviewable())
                            .status(lesson.getStatus())
                            .chapterId(chapter.getId())
                            .build())
                    .sorted(Comparator.comparingInt(l -> l.getSortOrder() == null ? 0 : l.getSortOrder()))
                    .collect(Collectors.toList());
            builder.lessons(lessonDtos);
        }

        return builder.build();
    }

    @Override
    @Transactional
    public ChapterResponse createChapter(ChapterRequest request) {
        Course course = courseRepository.findById(request.getCourseId())
                .orElseThrow(() -> new ResourceNotFoundException("Khóa học không tồn tại")); // Dùng Exception chuẩn

        Chapter chapter = Chapter.builder()
                .title(request.getTitle())
                .sortOrder(request.getSortOrder() != null ? request.getSortOrder() : 0)
                .course(course)
                .build();

        Chapter saved = chapterRepository.save(chapter);

        clearCourseCache(request.getCourseId());
        sendKafkaEvent("CREATE", saved);

        return mapToResponse(saved);
    }

    @Override
    @Transactional
    public ChapterResponse updateChapter(Long id, ChapterRequest request) {
        Chapter chapter = chapterRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException(AppConstants.MSG_CHAPTER_NOT_FOUND));

        chapter.setTitle(request.getTitle());
        if (request.getSortOrder() != null) chapter.setSortOrder(request.getSortOrder());

        Chapter updated = chapterRepository.save(chapter);

        clearCourseCache(chapter.getCourse().getId());
        sendKafkaEvent("UPDATE", updated);

        return mapToResponse(updated);
    }

    @Override
    @Transactional
    public void deleteChapter(Long id) {
        Chapter chapter = chapterRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException(AppConstants.MSG_CHAPTER_NOT_FOUND));

        Long courseId = chapter.getCourse().getId();

        chapterRepository.deleteById(id);

        clearCourseCache(courseId);

        String message = String.format("{\"action\":\"DELETE\", \"chapterId\":%d, \"courseId\":%d}", id, courseId);
        kafkaTemplate.send("course-events", message);
    }

    @Override
    public List<ChapterResponse> getChaptersByCourseId(Long courseId) {
        List<Chapter> chapters = chapterRepository.findByCourseIdOrderBySortOrderAsc(courseId);
        return chapters.stream().map(this::mapToResponse).collect(Collectors.toList());
    }

    private void clearCourseCache(Long courseId) {
        String key = REDIS_KEY_COURSE_DETAIL + courseId;
        redisTemplate.delete(key);
    }

    private void sendKafkaEvent(String action, Chapter chapter) {
        String message = String.format("{\"action\":\"%s\", \"type\":\"CHAPTER\", \"chapterId\":%d, \"courseId\":%d}",
                action, chapter.getId(), chapter.getCourse().getId());
        kafkaTemplate.send("course-events", message);
    }
}