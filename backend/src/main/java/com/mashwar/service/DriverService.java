package com.mashwar.service;

import com.mashwar.domain.Driver;
import com.mashwar.domain.Ride;
import com.mashwar.domain.RideStatus;
import com.mashwar.repo.DriverRepository;
import com.mashwar.repo.RideRepository;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.time.Instant;
import java.util.Comparator;
import java.util.List;
import java.util.UUID;

@Service
public class DriverService {

    private final DriverRepository drivers;
    private final RideRepository rides;
    private final RideStream stream;

    public DriverService(DriverRepository drivers, RideRepository rides, RideStream stream) {
        this.drivers = drivers;
        this.rides = rides;
        this.stream = stream;
    }

    /** A driver signs in with a name only in the MVP; the same name reuses the same row. */
    @Transactional
    public Driver signIn(String name, String carModel) {
        if (name == null || name.isBlank()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "name is required");
        }
        Driver driver = drivers.findFirstByNameIgnoreCase(name.trim()).orElseGet(() -> {
            Driver d = new Driver();
            d.setId(UUID.randomUUID().toString());
            d.setName(name.trim());
            return d;
        });
        if (carModel != null && !carModel.isBlank()) {
            driver.setCarModel(carModel.trim());
        }
        driver.setUpdatedAt(Instant.now());
        return drivers.save(driver);
    }

    @Transactional
    public Driver updateLocation(String id, double lat, double lng, boolean online) {
        Driver driver = drivers.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Driver not found"));
        driver.setLat(lat);
        driver.setLng(lng);
        driver.setOnline(online);
        driver.setUpdatedAt(Instant.now());
        Driver saved = drivers.save(driver);

        // While the driver has an active ride, its position rides along on the
        // ride row so the rider's screen can follow the car over the same stream.
        for (Ride ride : rides.findByDriverNameIgnoreCaseAndStatusIn(
                saved.getName(), List.of(RideStatus.ACCEPTED, RideStatus.ONGOING))) {
            ride.setDriverLat(lat);
            ride.setDriverLng(lng);
            stream.publish(rides.save(ride));
        }
        return saved;
    }

    public Driver get(String id) {
        return drivers.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Driver not found"));
    }

    /** Online drivers sorted by distance from a point. */
    public List<NearbyDriver> nearby(double lat, double lng, int limit) {
        return drivers.findByOnlineTrue().stream()
                .map(d -> new NearbyDriver(d, FareService.haversineKm(lat, lng, d.getLat(), d.getLng())))
                .sorted(Comparator.comparingDouble(NearbyDriver::distanceKm))
                .limit(Math.max(1, limit))
                .toList();
    }

    public record NearbyDriver(Driver driver, double distanceKm) {
    }
}
