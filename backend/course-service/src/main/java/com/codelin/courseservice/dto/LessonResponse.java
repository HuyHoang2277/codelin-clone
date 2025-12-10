package com.codelin.courseservice.dto;

import com.codelin.courseservice.enums.VideoType;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;
import java.io.Serializable;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class LessonResponse implements Serializable {
    private static final long serialVersionUID = 1L;

    private Long id;
    private Long chapterId;
    private String title;
    private String content;
    private String videoUrl;
    private VideoType videoType;
    private Long durationSeconds;
    private String durationText;
    private Integer sortOrder;
    private Boolean isPreviewable;
    private String status;
    private Boolean isLocked;
}