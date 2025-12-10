package com.codelin.courseservice.util;

public class AppConstants {

    // Chặn không cho khởi tạo class này
    private AppConstants() {
    }

    public static final String KAFKA_TOPIC_LESSON_EVENT = "lesson-events";
    public static final String KAFKA_ACTION_CREATE = "CREATE";
    public static final String KAFKA_ACTION_UPDATE = "UPDATE";
    public static final String KAFKA_ACTION_DELETE = "DELETE";

    public static final String CACHE_KEY_LESSONS = "lessons";

    public static final String VIDEO_TYPE_YOUTUBE = "YOUTUBE";
    public static final String STATUS_PUBLISHED = "PUBLISHED";
    public static final String STATUS_DRAFT = "DRAFT";

    public static final String MSG_CHAPTER_NOT_FOUND = "Chương không tồn tại";
    public static final String MSG_LESSON_NOT_FOUND = "Bài học không tồn tại";
    public static final String MSG_LESSON_NOT_FOUND_DELETE = "Bài học không tồn tại để xóa";

    public static final int DEFAULT_SORT_ORDER_START = 1;

    public static final String ENROLLMENT_STATUS_ACTIVE = "ACTIVE";
    public static final String ENROLLMENT_STATUS_COMPLETED = "COMPLETED";
    public static final String ENROLLMENT_STATUS_CANCELLED = "CANCELLED";

    public static final String KAFKA_TOPIC_PAYMENT_SUCCESS = "payment-success-events";
}