package com.mashwar.web;

import com.mashwar.service.RideStream;
import org.springframework.http.MediaType;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.servlet.mvc.method.annotation.SseEmitter;

import java.util.Map;

@RestController
public class StreamController {

    private final RideStream stream;

    public StreamController(RideStream stream) {
        this.stream = stream;
    }

    /** Live updates for both the rider screen and the driver screen. */
    @GetMapping(value = "/api/stream", produces = MediaType.TEXT_EVENT_STREAM_VALUE)
    public SseEmitter stream() {
        return stream.subscribe();
    }

    @GetMapping("/api/health")
    public Map<String, Object> health() {
        return Map.of("status", "ok", "service", "mashwar-api", "listeners", stream.listeners());
    }
}
