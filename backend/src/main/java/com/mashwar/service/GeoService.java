package com.mashwar.service;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.springframework.stereotype.Service;

import java.net.URI;
import java.net.URLEncoder;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.util.ArrayList;
import java.util.List;

/**
 * Thin server side wrapper around OpenStreetMap Nominatim so the browser never
 * talks to it directly (keeps the required User-Agent and a single place to
 * rate limit / cache later).
 */
@Service
public class GeoService {

    private static final String UA = "MashwarRideMvp/0.1 (student project; contact: moaz)";

    private final HttpClient http = HttpClient.newBuilder()
            .connectTimeout(Duration.ofSeconds(6))
            .build();

    private final ObjectMapper mapper = new ObjectMapper();

    public List<Place> search(String query, int limit) {
        if (query == null || query.isBlank()) {
            return List.of();
        }
        String url = "https://nominatim.openstreetmap.org/search?format=jsonv2&addressdetails=0&limit="
                + Math.max(1, Math.min(limit, 8))
                + "&q=" + URLEncoder.encode(query, StandardCharsets.UTF_8);
        return fetchPlaces(url);
    }

    public String reverse(double lat, double lng) {
        String url = "https://nominatim.openstreetmap.org/reverse?format=jsonv2&zoom=18&lat=" + lat + "&lon=" + lng;
        try {
            JsonNode node = get(url);
            if (node == null) {
                return null;
            }
            String name = node.path("display_name").asText(null);
            return name == null || name.isBlank() ? null : name;
        } catch (Exception e) {
            return null;
        }
    }

    /**
     * Road route between two points from the public OSRM server.
     * Returns null when the service is unreachable; the browser then draws a
     * straight line instead, so the app keeps working offline.
     */
    public Route route(double fromLat, double fromLng, double toLat, double toLng) {
        String url = "https://router.project-osrm.org/route/v1/driving/"
                + fromLng + "," + fromLat + ";" + toLng + "," + toLat
                + "?overview=full&geometries=geojson";
        try {
            JsonNode node = get(url);
            if (node == null) {
                return null;
            }
            JsonNode routes = node.path("routes");
            if (!routes.isArray() || routes.isEmpty()) {
                return null;
            }
            JsonNode first = routes.get(0);
            List<double[]> points = new ArrayList<>();
            for (JsonNode coordinate : first.path("geometry").path("coordinates")) {
                points.add(new double[]{coordinate.get(1).asDouble(), coordinate.get(0).asDouble()});
            }
            double distanceKm = Math.round(first.path("distance").asDouble() / 100.0) / 10.0;
            int durationMin = (int) Math.round(first.path("duration").asDouble() / 60.0);
            return new Route(points, distanceKm, durationMin);
        } catch (Exception e) {
            return null;
        }
    }

    private List<Place> fetchPlaces(String url) {
        List<Place> places = new ArrayList<>();
        try {
            JsonNode node = get(url);
            if (node == null || !node.isArray()) {
                return places;
            }
            for (JsonNode item : node) {
                places.add(new Place(
                        item.path("display_name").asText(""),
                        item.path("lat").asDouble(),
                        item.path("lon").asDouble()));
            }
        } catch (Exception e) {
            return places;
        }
        return places;
    }

    private JsonNode get(String url) throws Exception {
        HttpRequest request = HttpRequest.newBuilder(URI.create(url))
                .header("User-Agent", UA)
                .header("Accept", "application/json")
                .timeout(Duration.ofSeconds(8))
                .GET()
                .build();
        HttpResponse<String> response = http.send(request, HttpResponse.BodyHandlers.ofString());
        if (response.statusCode() >= 300) {
            return null;
        }
        return mapper.readTree(response.body());
    }

    public record Place(String displayName, double lat, double lng) {
    }

    /** points are [lat, lng] pairs, ready for Leaflet. */
    public record Route(List<double[]> points, double distanceKm, int durationMin) {
    }
}
