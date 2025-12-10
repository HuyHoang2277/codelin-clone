package com.codelin.courseservice.dto;

import jakarta.validation.constraints.NotNull;
import lombok.Data;

@Data
public class UpdateProgressRequest {
    @NotNull
    private Long lessonId;

    @NotNull
    private Long secondsWatched;

    private Long totalDuration;
}