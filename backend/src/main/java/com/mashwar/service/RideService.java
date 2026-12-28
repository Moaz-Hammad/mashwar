package com.mashwar.service;

import com.mashwar.domain.Ride;
import com.mashwar.domain.RideStatus;
import com.mashwar.repo.RideRepository;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.time.Instant;
import java.util.List;

@Service
public class RideService {

    private final RideRepository rides;
    private final FareService fareService;
    private final RideStream stream;

    public RideService(RideRepository rides, FareService fareService, RideStream stream) {
        this.rides = rides;
        this.fareService = fareService;
        this.stream = stream;
    }

    @Transactional
    public Ride request(Ride ride) {
        FareService.Quote quote = fareService.quote(
                ride.getPickupLat(), ride.getPickupLng(), ride.getDropLat(), ride.getDropLng());
        ride.setDistanceKm(quote.distanceKm());
        ride.setDurationMin(quote.durationMin());
        ride.setFare(quote.fare());
        ride.setStatus(RideStatus.REQUESTED);
        ride.setCreatedAt(Instant.now());
        Ride saved = rides.save(ride);
        stream.publish(saved);
        return saved;
    }

    public Ride get(Long id) {
        return rides.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Ride not found"));
    }

    public List<Ride> openRides() {
        return rides.findByStatusOrderByCreatedAtAsc(RideStatus.REQUESTED);
    }

    public List<Ride> history(String role, String name) {
        if (name == null || name.isBlank()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "name is required");
        }
        if ("DRIVER".equalsIgnoreCase(role)) {
            return rides.findByDriverNameIgnoreCaseOrderByCreatedAtDesc(name.trim());
        }
        return rides.findByRiderNameIgnoreCaseOrderByCreatedAtDesc(name.trim());
    }

    @Transactional
    public Ride accept(Long id, String driverName) {
        Ride ride = get(id);
        if (ride.getStatus() != RideStatus.REQUESTED) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Ride is no longer available");
        }
        if (driverName == null || driverName.isBlank()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "driverName is required");
        }
        ride.setDriverName(driverName.trim());
        ride.setStatus(RideStatus.ACCEPTED);
        ride.setAcceptedAt(Instant.now());
        return save(ride);
    }

    @Transactional
    public Ride start(Long id) {
        Ride ride = get(id);
        if (ride.getStatus() != RideStatus.ACCEPTED) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Ride has not been accepted yet");
        }
        ride.setStatus(RideStatus.ONGOING);
        ride.setStartedAt(Instant.now());
        return save(ride);
    }

    @Transactional
    public Ride complete(Long id) {
        Ride ride = get(id);
        if (ride.getStatus() != RideStatus.ONGOING) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Ride is not running");
        }
        ride.setStatus(RideStatus.COMPLETED);
        ride.setCompletedAt(Instant.now());
        return save(ride);
    }

    @Transactional
    public Ride cancel(Long id) {
        Ride ride = get(id);
        if (ride.getStatus() == RideStatus.COMPLETED || ride.getStatus() == RideStatus.CANCELLED) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Ride is already finished");
        }
        ride.setStatus(RideStatus.CANCELLED);
        return save(ride);
    }

    @Transactional
    public Ride rate(Long id, int stars, String comment) {
        Ride ride = get(id);
        if (ride.getStatus() != RideStatus.COMPLETED) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Only a completed ride can be rated");
        }
        if (stars < 1 || stars > 5) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "stars must be between 1 and 5");
        }
        ride.setRating(stars);
        ride.setRatingComment(comment);
        return save(ride);
    }

    private Ride save(Ride ride) {
        Ride saved = rides.save(ride);
        stream.publish(saved);
        return saved;
    }
}
