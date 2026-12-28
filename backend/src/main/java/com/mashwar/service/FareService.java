package com.mashwar.service;

import org.springframework.stereotype.Service;

/**
 * Simple distance based fare model for the MVP.
 * Base fare + price per km + price per minute, with a minimum fare.
 * Prices are in EGP.
 */
@Service
public class FareService {

    public static final double BASE_FARE = 10.0;
    public static final double PER_KM = 5.0;
    public static final double PER_MIN = 1.5;
    public static final double MIN_FARE = 20.0;

    /** Roads are not straight lines, so the straight distance is scaled up. */
    private static final double ROAD_FACTOR = 1.35;
    private static final double AVG_SPEED_KMH = 25.0;

    public Quote quote(double pickupLat, double pickupLng, double dropLat, double dropLng) {
        double straightKm = haversineKm(pickupLat, pickupLng, dropLat, dropLng);
        double distanceKm = round(straightKm * ROAD_FACTOR, 2);
        int durationMin = (int) Math.max(3, Math.round(distanceKm / AVG_SPEED_KMH * 60.0) + 2);
        double fare = BASE_FARE + distanceKm * PER_KM + durationMin * PER_MIN;
        fare = Math.max(MIN_FARE, fare);
        fare = Math.round(fare * 2.0) / 2.0; // nearest 50 piasters
        return new Quote(distanceKm, durationMin, fare);
    }

    public static double haversineKm(double lat1, double lng1, double lat2, double lng2) {
        double r = 6371.0;
        double dLat = Math.toRadians(lat2 - lat1);
        double dLng = Math.toRadians(lng2 - lng1);
        double a = Math.sin(dLat / 2) * Math.sin(dLat / 2)
                + Math.cos(Math.toRadians(lat1)) * Math.cos(Math.toRadians(lat2))
                * Math.sin(dLng / 2) * Math.sin(dLng / 2);
        double c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
        return r * c;
    }

    private static double round(double value, int places) {
        double factor = Math.pow(10, places);
        return Math.round(value * factor) / factor;
    }

    public record Quote(double distanceKm, int durationMin, double fare) {
    }
}
