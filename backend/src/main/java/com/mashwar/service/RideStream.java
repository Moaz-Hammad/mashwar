package com.mashwar.service;

import com.mashwar.domain.Ride;
import org.springframework.stereotype.Component;
import org.springframework.web.servlet.mvc.method.annotation.SseEmitter;

import java.util.List;
import java.util.concurrent.CopyOnWriteArrayList;

/**
 * Keeps every open browser tab in sync: whenever a ride changes, the new state
 * is pushed to all listeners over Server-Sent Events. Both the rider screen and
 * the driver screen subscribe to it, which is what makes the tracking live.
 */
@Component
public class RideStream {

    private final List<SseEmitter> emitters = new CopyOnWriteArrayList<>();

    public SseEmitter subscribe() {
        SseEmitter emitter = new SseEmitter(0L);
        emitters.add(emitter);
        emitter.onCompletion(() -> emitters.remove(emitter));
        emitter.onTimeout(() -> emitters.remove(emitter));
        emitter.onError(e -> emitters.remove(emitter));
        return emitter;
    }

    public void publish(Ride ride) {
        for (SseEmitter emitter : emitters) {
            try {
                emitter.send(SseEmitter.event().name("ride").data(ride));
            } catch (Exception e) {
                emitters.remove(emitter);
            }
        }
    }

    public int listeners() {
        return emitters.size();
    }
}
