package com.codelin.courseservice.service.impl;

import com.codelin.courseservice.dto.*;
import com.codelin.courseservice.entity.Category;
import com.codelin.courseservice.entity.Chapter;
import com.codelin.courseservice.entity.Course;
import com.codelin.courseservice.entity.Enrollment;
import com.codelin.courseservice.enums.CourseStatus;
import com.codelin.courseservice.repository.*;
import com.codelin.courseservice.service.CloudinaryService;
import com.codelin.courseservice.service.CourseService;
import com.codelin.courseservice.service.YoutubeService;
import com.codelin.courseservice.util.PageResponseWrapper;
import com.codelin.courseservice.util.SlugUtil;
import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageImpl;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.data.redis.core.RedisTemplate;
import org.springframework.kafka.core.KafkaTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;

import java.util.*;
import java.util.concurrent.TimeUnit;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
public class CourseServiceImpl implements CourseService {

    private final CourseRepository courseRepository;
    private final CategoryRepository categoryRepository;
    private final ChapterRepository chapterRepository;
    private final EnrollmentRepository enrollmentRepository;
    private final LessonProgressRepository lessonProgressRepository;
    private final LessonRepository lessonRepository; // Inject thêm LessonRepository để đếm bài học

    private final CloudinaryService cloudinaryService;
    private final YoutubeService youtubeService;

    // --- KAFKA & REDIS ---
    private final RedisTemplate<String, Object> redisTemplate;
    private final KafkaTemplate<String, String> kafkaTemplate;
    private final ObjectMapper objectMapper;

    // --- CACHE KEYS ---
    private static final String KEY_DETAIL = "codelin:courses:detail:";
    private static final String KEY_PUBLISHED_PAGE = "codelin:courses:published:";
    private static final String KEY_ADMIN_ALL = "codelin:courses:admin:all";

    // --- HELPER MAPPING ---
    private CourseResponse mapToResponse(Course course) {
        // Lấy số liệu thống kê thật
        long studentCount = enrollmentRepository.countByCourseId(course                                                                                                                               .getId());
        long totalLessons = lessonRepository.countByChapter_Course_Id(course.getId());
        Long totalSeconds = lessonRepository.sumDurationByCourseId(course.getId());

        // Format thời gian (VD: 3600s -> "1h 0m")
        String durationText = youtubeService.formatDuration(totalSeconds != null ? totalSeconds : 0);

        return CourseResponse.builder()
                .id(course.getId())
                .title(course.getTitle())
                .slug(course.getSlug())
                .description(course.getDescription())
                .price(course.getPrice())
                .discountPrice(course.getDiscountPrice())
                .thumbnailUrl(course.getThumbnailUrl())
                .status(course.getStatus().name())
                .instructorId(course.getInstructorId())
                .createdAt(course.getCreatedAt())
                .updatedAt(course.getUpdatedAt())

                .averageRating(course.getAverageRating())
                .reviewCount(course.getReviewCount())
                .studentCount(studentCount)
                .totalLessons((int) totalLessons)
                .totalDuration(durationText)

                .categories(course.getCategories().stream()
                        .map(c -> CategoryResponse.builder()
                                .id(c.getId())
                                .name(c.getName())
                                .slug(c.getSlug())
                                .build())
                        .collect(Collectors.toList()))
                .build();
    }

    // ==================================================================
    // 1. CREATE COURSE
    // ==================================================================
    @Override
    @Transactional
    public CourseResponse createCourse(CourseRequest request, MultipartFile thumbnail, Long userId) {
        List<Category> categories = categoryRepository.findAllById(request.getCategoryIds());
        if (categories.isEmpty()) throw new RuntimeException("Phải chọn ít nhất một danh mục");

        String thumbnailUrl = null;
        if (thumbnail != null && !thumbnail.isEmpty()) {
            thumbnailUrl = cloudinaryService.uploadImage(thumbnail);
        }

        String baseSlug = SlugUtil.makeSlug(request.getTitle());
        String finalSlug = baseSlug + "-" + System.currentTimeMillis();

        Course course = Course.builder()
                .title(request.getTitle())
                .slug(finalSlug)
                .description(request.getDescription())
                .price(request.getPrice())
                .discountPrice(request.getDiscountPrice())
                .thumbnailUrl(thumbnailUrl)
                .instructorId(userId)
                .status(CourseStatus.DRAFT)
                .categories(new HashSet<>(categories))
                .averageRating(0.0)
                .reviewCount(0)
                .build();

        Course saved = courseRepository.save(course);

        clearListCache();
        sendKafkaEvent("CREATE", saved);

        return mapToResponse(saved);
    }

    // ==================================================================
    // 2. UPDATE COURSE
    // ==================================================================
    @Override
    @Transactional
    public CourseResponse updateCourse(Long id, CourseUpdateRequest request, MultipartFile thumbnail) {
        Course course = courseRepository.findById(id)
                .orElseThrow(() -> new RuntimeException("Khóa học không tồn tại"));

        if (request.getTitle() != null) {
            course.setTitle(request.getTitle());
            // course.setSlug(SlugUtil.makeSlug(request.getTitle())); // Tùy chọn update slug
        }
        if (request.getDescription() != null) course.setDescription(request.getDescription());
        if (request.getPrice() != null) course.setPrice(request.getPrice());
        if (request.getDiscountPrice() != null) course.setDiscountPrice(request.getDiscountPrice());

        if (request.getStatus() != null) {
            try {
                course.setStatus(CourseStatus.valueOf(request.getStatus()));
            } catch (IllegalArgumentException e) {}
        }

        if (thumbnail != null && !thumbnail.isEmpty()) {
            course.setThumbnailUrl(cloudinaryService.uploadImage(thumbnail));
        }

        if (request.getCategoryIds() != null && !request.getCategoryIds().isEmpty()) {
            List<Category> categories = categoryRepository.findAllById(request.getCategoryIds());
            course.setCategories(new HashSet<>(categories));
        }

        Course saved = courseRepository.save(course);

        clearCache(id);
        clearListCache();
        sendKafkaEvent("UPDATE", saved);

        return mapToResponse(saved);
    }

    // ==================================================================
    // 3. DELETE COURSE
    // ==================================================================
    @Override
    @Transactional
    public void deleteCourse(Long id) {
        if (!courseRepository.existsById(id)) throw new RuntimeException("Khóa học không tồn tại");

        courseRepository.deleteById(id);

        clearCache(id);
        clearListCache();

        String message = String.format("{\"action\":\"DELETE\", \"courseId\":%d}", id);
        kafkaTemplate.send("course-events", message);
    }

    // ==================================================================
    // 4. GET PUBLISHED (TRANG CHỦ - CACHED)
    // ==================================================================
    @Override
    @Transactional(readOnly = true)
    public Page<CourseResponse> getPublishedCourses(int page, int size) {
        String key = KEY_PUBLISHED_PAGE + page + ":" + size;

        // 1. Redis
        try {
            String json = (String) redisTemplate.opsForValue().get(key);
            if (json != null) {
                PageResponseWrapper<CourseResponse> wrapper = objectMapper.readValue(json, new TypeReference<>() {});
                return new PageImpl<>(wrapper.getContent(), PageRequest.of(page, size), wrapper.getTotalElements());
            }
        } catch (Exception e) {
            System.err.println("Redis Error (Page): " + e.getMessage());
        }

        // 2. DB
        PageRequest pageable = PageRequest.of(page, size, Sort.by("createdAt").descending());
        Page<CourseResponse> result = courseRepository.findByStatus(CourseStatus.PUBLISHED, pageable).map(this::mapToResponse);

        // 3. Save Redis
        try {
            PageResponseWrapper<CourseResponse> wrapper = new PageResponseWrapper<>(result.getContent(), result.getTotalElements());
            String jsonStr = objectMapper.writeValueAsString(wrapper);
            redisTemplate.opsForValue().set(key, jsonStr, 30, TimeUnit.MINUTES);
        } catch (Exception e) {
            e.printStackTrace();
        }

        return result;
    }

    // ==================================================================
    // 5. GET DETAIL (CACHED)
    // ==================================================================
    @Override
    public CourseDetailResponse getCourseDetail(Long id) {
        String key = KEY_DETAIL + id;

        try {
            String json = (String) redisTemplate.opsForValue().get(key);
            if (json != null) {
                return objectMapper.readValue(json, CourseDetailResponse.class);
            }
        } catch (Exception e) {
            System.err.println("Redis Error (Detail): " + e.getMessage());
        }

        Course course = courseRepository.findById(id)
                .orElseThrow(() -> new RuntimeException("Không tìm thấy khóa học"));

        // Force load Categories (Lazy Loading fix)
        course.getCategories().size();

        CourseResponse info = mapToResponse(course);

        List<Chapter> chapters = chapterRepository.findByCourseIdOrderBySortOrderAsc(id);

        List<ChapterResponse> chapterResponses = chapters.stream()
                .map(chapter -> {
                    ChapterResponse.ChapterResponseBuilder builder = ChapterResponse.builder()
                            .id(chapter.getId())
                            .title(chapter.getTitle())
                            .courseId(course.getId())
                            .sortOrder(chapter.getSortOrder());

                    if (chapter.getLessons() != null) {
                        List<LessonResponse> lessonDtos = chapter.getLessons().stream()
                                .map(lesson -> LessonResponse.builder()
                                        .id(lesson.getId())
                                        .chapterId(chapter.getId())
                                        .title(lesson.getTitle())
                                        .videoUrl(lesson.getVideoUrl())
                                        .videoType(lesson.getVideoType())
                                        .durationSeconds(lesson.getDurationSeconds())
                                        .durationText(youtubeService.formatDuration(lesson.getDurationSeconds() != null ? lesson.getDurationSeconds() : 0))
                                        .sortOrder(lesson.getSortOrder())
                                        .isPreviewable(lesson.getIsPreviewable())
                                        .status(lesson.getStatus())
                                        .build())
                                .sorted(Comparator.comparingInt(l -> l.getSortOrder() == null ? 0 : l.getSortOrder()))
                                .collect(Collectors.toList());
                        builder.lessons(lessonDtos);
                    }
                    return builder.build();
                })
                .collect(Collectors.toList());

        CourseDetailResponse detail = CourseDetailResponse.builder()
                .courseInfo(info)
                .chapters(chapterResponses)
                .build();

        try {
            String jsonStr = objectMapper.writeValueAsString(detail);
            redisTemplate.opsForValue().set(key, jsonStr, 1, TimeUnit.HOURS);
        } catch (Exception e) {
            e.printStackTrace();
        }

        return detail;
    }

    // ==================================================================
    // 6. ADMIN LIST (CACHED)
    // ==================================================================
    @Override
    public List<CourseResponse> getAllCoursesAdmin() {
        try {
            String json = (String) redisTemplate.opsForValue().get(KEY_ADMIN_ALL);
            if (json != null) {
                return objectMapper.readValue(json, new TypeReference<List<CourseResponse>>() {});
            }
        } catch (Exception e) {}

        List<CourseResponse> list = courseRepository.findAll(Sort.by(Sort.Direction.DESC, "id"))
                .stream().map(this::mapToResponse).collect(Collectors.toList());

        try {
            redisTemplate.opsForValue().set(KEY_ADMIN_ALL, objectMapper.writeValueAsString(list), 15, TimeUnit.MINUTES);
        } catch (Exception e) {}

        return list;
    }

    // ==================================================================
    // 7. MY COURSES (Với LOGIC TÍNH % REAL-TIME)
    // ==================================================================
    @Override
    public List<UserCourseResponse> getMyCourses(Long userId) {
        List<Enrollment> enrollments = enrollmentRepository.findByUserId(userId);

        return enrollments.stream()
                .map(enrollment -> {
                    Course course = enrollment.getCourse();
                    Long courseId = course.getId();

                    // --- TÍNH TOÁN TIẾN ĐỘ TRỰC TIẾP ---
                    long completedLessons = lessonProgressRepository.countCompletedLessonsByCourse(userId, courseId);
                    long totalLessons = lessonRepository.countByChapter_Course_Id(courseId);

                    double progress = 0.0;
                    if (totalLessons > 0) {
                        progress = ((double) completedLessons / totalLessons) * 100.0;
                    }
                    // Làm tròn 1 chữ số thập phân
                    progress = Math.round(progress * 10.0) / 10.0;
                    boolean isCompleted = (progress >= 100.0);
                    // ------------------------------------

                    return UserCourseResponse.builder()
                            .courseId(course.getId())
                            .title(course.getTitle())
                            .slug(course.getSlug())
                            .thumbnailUrl(course.getThumbnailUrl())
                            .instructorName("CodeLin Team")
                            .progressPercent(progress)
                            .isCompleted(isCompleted)
                            .enrolledAt(enrollment.getEnrolledAt())
                            .build();
                })
                .sorted(Comparator.comparing(UserCourseResponse::getEnrolledAt).reversed())
                .collect(Collectors.toList());
    }

    @Override
    public Map<String, Long> getUserActivityLog(Long userId) {
        List<Object[]> results = lessonProgressRepository.getUserActivityLog(userId);
        Map<String, Long> activityMap = new HashMap<>();

        for (Object[] row : results) {
            try {
                String dateKey = row[0].toString();
                Long count = ((Number) row[1]).longValue();
                activityMap.put(dateKey, count);
            } catch (Exception e) {
                System.err.println("Lỗi parse activity log: " + e.getMessage());
            }
        }
        return activityMap;
    }

    // --- UTILS ---
    @Override
    @Transactional
    public void changeCourseStatus(Long id, String status) {
        Course course = courseRepository.findById(id).orElseThrow(() -> new RuntimeException("Khóa học không tồn tại"));
        try {
            course.setStatus(CourseStatus.valueOf(status));
            courseRepository.save(course);
            clearCache(id);
            clearListCache();
            sendKafkaEvent("UPDATE", course);
        } catch (IllegalArgumentException e) {
            throw new RuntimeException("Trạng thái không hợp lệ");
        }
    }

    @Override
    public CourseResponse getCourseBySlug(String slug) {
        Course course = courseRepository.findBySlug(slug).orElseThrow(() -> new RuntimeException("Không tìm thấy khóa học"));
        return mapToResponse(course);
    }

    @Override
    public CourseResponse getCourseById(Long id) {
        return mapToResponse(courseRepository.findById(id).orElseThrow());
    }

    // --- HELPER ---
    private void clearCache(Long courseId) {
        try { redisTemplate.delete(KEY_DETAIL + courseId); } catch (Exception e) {}
    }

    private void clearListCache() {
        try {
            redisTemplate.delete(KEY_ADMIN_ALL);
            Set<String> keys = redisTemplate.keys(KEY_PUBLISHED_PAGE + "*");
            if (keys != null && !keys.isEmpty()) redisTemplate.delete(keys);
        } catch (Exception e) {}
    }

    private void sendKafkaEvent(String action, Course course) {
        try {
            String message = String.format("{\"action\":\"%s\", \"courseId\":%d, \"title\":\"%s\"}",
                    action, course.getId(), course.getTitle());
            kafkaTemplate.send("course-events", message);
        } catch (Exception e) {
            System.err.println("Lỗi Kafka: " + e.getMessage());
        }
    }
}