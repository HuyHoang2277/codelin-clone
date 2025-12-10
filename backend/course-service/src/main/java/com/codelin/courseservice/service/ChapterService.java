package com.codelin.courseservice.service;

import com.codelin.courseservice.dto.ChapterRequest;
import com.codelin.courseservice.dto.ChapterResponse;

import java.util.List;

public interface ChapterService {
    ChapterResponse createChapter(ChapterRequest request);
    ChapterResponse updateChapter(Long id, ChapterRequest request);
    void deleteChapter(Long id);

    List<ChapterResponse> getChaptersByCourseId(Long courseId);
}