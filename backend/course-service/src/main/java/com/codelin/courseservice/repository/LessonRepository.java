package com.codelin.courseservice.repository;

import com.codelin.courseservice.entity.Lesson;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

@Repository
public interface LessonRepository extends JpaRepository<Lesson, Long> {

    Lesson findTopByChapterIdOrderBySortOrderDesc(Long chapterId);

    @Modifying
    @Query("UPDATE Lesson l SET l.sortOrder = l.sortOrder + 1 WHERE l.chapter.id = :chapterId AND l.sortOrder >= :sortOrder")
    void incrementSortOrderFrom(Long chapterId, Integer sortOrder);

    Lesson findTopByChapterIdAndSortOrderLessThanOrderBySortOrderDesc(Long chapterId, Integer sortOrder);

    long countByChapter_Course_Id(Long courseId);

    @Query("SELECT SUM(l.durationSeconds) FROM Lesson l WHERE l.chapter.course.id = :courseId")
    Long sumDurationByCourseId(@Param("courseId") Long courseId);
}