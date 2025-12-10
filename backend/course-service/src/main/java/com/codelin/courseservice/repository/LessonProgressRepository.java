package com.codelin.courseservice.repository;

import com.codelin.courseservice.entity.LessonProgress;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface LessonProgressRepository extends JpaRepository<LessonProgress, Long> {

    Optional<LessonProgress> findByUserIdAndLessonId(Long userId, Long lessonId);

    @Query("SELECT CASE WHEN COUNT(p) > 0 THEN true ELSE false END FROM LessonProgress p " +
            "WHERE p.userId = :userId AND p.lesson.id = :lessonId AND p.isCompleted = true")
    boolean isLessonCompleted(@Param("userId") Long userId, @Param("lessonId") Long lessonId);

    @Query("SELECT COUNT(p) FROM LessonProgress p " +
            "WHERE p.userId = :userId AND p.lesson.chapter.course.id = :courseId AND p.isCompleted = true")
    long countCompletedLessonsByCourse(@Param("userId") Long userId, @Param("courseId") Long courseId);

    @Query(value = "SELECT DATE(updated_at) as activity_date, COUNT(*) as total " +
            "FROM lesson_progress " +
            "WHERE user_id = :userId AND is_completed = true " +
            "GROUP BY DATE(updated_at) " +
            "ORDER BY activity_date DESC " +
            "LIMIT 365", nativeQuery = true)
    List<Object[]> getUserActivityLog(@Param("userId") Long userId);

    List<LessonProgress> findAllByUserIdAndIsCompletedTrue(Long userId);
}