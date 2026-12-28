package com.mashwar.web;

import com.mashwar.service.GeoService;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/geo")
public class GeoController {

    private final GeoService geoService;

    public GeoController(GeoService geoService) {
        this.geoService = geoService;
    }

    @GetMapping("/search")
    public List<GeoService.Place> search(@RequestParam String q,
                                         @RequestParam(defaultValue = "5") int limit) {
        return geoService.search(q, limit);
    }

    @GetMapping("/route")
    public GeoService.Route route(@RequestParam double fromLat, @RequestParam double fromLng,
                                  @RequestParam double toLat, @RequestParam double toLng) {
        return geoService.route(fromLat, fromLng, toLat, toLng);
    }

    @GetMapping("/reverse")
    public Map<String, String> reverse(@RequestParam double lat, @RequestParam double lng) {
        String name = geoService.reverse(lat, lng);
        return Map.of("address", name == null ? "" : name);
    }
}
