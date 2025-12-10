package com.codelin.courseservice.util;

import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.util.List;

@Data
@NoArgsConstructor
@AllArgsConstructor
public class PageResponseWrapper<T> {
    private List<T> content;
    private long totalElements;
}