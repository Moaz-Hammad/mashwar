package com.mashwar.web;

import com.mashwar.domain.Ride;
import com.mashwar.service.FareService;
import com.mashwar.service.RideService;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
@RequestMapping("/api")
public class RideController {

    private final RideService rideService;
    private final FareService fareService;

    public RideController(RideService rideService, FareService fareService) {
        this.rideService = rideService;
        this.fareService = fareService;
    }

    public record CreateRide(String riderName,
                             double pickupLat, double pickupLng, String pickupAddress,
                             double dropLat, double dropLng, String dropAddress) {
    }

    public record AcceptRide(String driverName) {
    }

    public record Rating(int stars, String comment) {
    }

    @GetMapping("/fare")
    public FareService.Quote quote(@RequestParam double pickupLat, @RequestParam double pickupLng,
                                   @RequestParam double dropLat, @RequestParam double dropLng) {
        return fareService.quote(pickupLat, pickupLng, dropLat, dropLng);
    }

    @PostMapping("/rides")
    public Ride create(@RequestBody CreateRide body) {
        Ride ride = new Ride();
        ride.setRiderName(body.riderName());
        ride.setPickupLat(body.pickupLat());
        ride.setPickupLng(body.pickupLng());
        ride.setPickupAddress(body.pickupAddress());
        ride.setDropLat(body.dropLat());
        ride.setDropLng(body.dropLng());
        ride.setDropAddress(body.dropAddress());
        return rideService.request(ride);
    }

    @GetMapping("/rides/open")
    public List<Ride> open() {
        return rideService.openRides();
    }

    @GetMapping("/rides/history")
    public List<Ride> history(@RequestParam(defaultValue = "RIDER") String role,
                              @RequestParam String name) {
        return rideService.history(role, name);
    }

    @GetMapping("/rides/{id}")
    public Ride get(@PathVariable Long id) {
        return rideService.get(id);
    }

    @PostMapping("/rides/{id}/accept")
    public Ride accept(@PathVariable Long id, @RequestBody AcceptRide body) {
        return rideService.accept(id, body.driverName());
    }

    @PostMapping("/rides/{id}/start")
    public Ride start(@PathVariable Long id) {
        return rideService.start(id);
    }

    @PostMapping("/rides/{id}/complete")
    public Ride complete(@PathVariable Long id) {
        return rideService.complete(id);
    }

    @PostMapping("/rides/{id}/cancel")
    public Ride cancel(@PathVariable Long id) {
        return rideService.cancel(id);
    }

    @PostMapping("/rides/{id}/rating")
    public Ride rate(@PathVariable Long id, @RequestBody Rating body) {
        return rideService.rate(id, body.stars(), body.comment());
    }
}
