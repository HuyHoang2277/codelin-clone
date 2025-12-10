package com.codelin.courseservice.service;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import lombok.RequiredArgsConstructor;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestTemplate;

import java.time.Duration;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

@Service
@RequiredArgsConstructor
public class YoutubeService {

    @Value("${youtube.api-key}")
    private String apiKey;

    @Value("${youtube.api-url}")
    private String apiUrl;

    private final RestTemplate restTemplate = new RestTemplate();
    private final ObjectMapper objectMapper = new ObjectMapper();

    private static final String YOUTUBE_REGEX = "(?:youtu\\.be\\/|youtube\\.com(?:\\/embed\\/|\\/v\\/|\\/watch\\?v=|\\/user\\/\\S+|\\/ytscreeningroom\\?v=))([\\w\\-]{10,12})\\b";

    public long getVideoDurationInSeconds(String videoUrl) {
        try {
            String videoId = extractVideoId(videoUrl);
            if (videoId == null) return 0;

            String requestUrl = String.format("%s?part=contentDetails&id=%s&key=%s", apiUrl, videoId, apiKey);

            String jsonResponse = restTemplate.getForObject(requestUrl, String.class);
            JsonNode root = objectMapper.readTree(jsonResponse);

            JsonNode items = root.path("items");
            if (items.isArray() && items.size() > 0) {
                String isoDuration = items.get(0).path("contentDetails").path("duration").asText();

                return Duration.parse(isoDuration).getSeconds();
            }
        } catch (Exception e) {
            System.err.println("Lỗi lấy duration YouTube: " + e.getMessage());
        }
        return 0;
    }

    public String formatDuration(long durationSeconds) {
        if (durationSeconds <= 0) return "00:00";

        long hours = durationSeconds / 3600;
        long minutes = (durationSeconds % 3600) / 60;
        long seconds = durationSeconds % 60;

        if (hours > 0) {
            return String.format("%02d:%02d:%02d", hours, minutes, seconds);
        } else {
            return String.format("%02d:%02d", minutes, seconds);
        }
    }

    private String extractVideoId(String videoUrl) {
        if (videoUrl == null || videoUrl.isEmpty()) return null;
        Pattern pattern = Pattern.compile(YOUTUBE_REGEX);
        Matcher matcher = pattern.matcher(videoUrl);
        if (matcher.find()) {
            return matcher.group(1);
        }
        return null;
    }
}