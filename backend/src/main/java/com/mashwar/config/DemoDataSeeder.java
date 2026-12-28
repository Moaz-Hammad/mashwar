package com.mashwar.config;

import com.mashwar.domain.Driver;
import com.mashwar.domain.Ride;
import com.mashwar.repo.DriverRepository;
import com.mashwar.repo.RideRepository;
import com.mashwar.service.FareService;
import org.springframework.boot.CommandLineRunner;
import org.springframework.context.annotation.Profile;
import org.springframework.stereotype.Component;

import java.time.Instant;
import java.util.UUID;

/**
 * Demo data so the first run (dev profile) already shows drivers on the map and
 * a couple of open requests for the driver screen. Not active on PostgreSQL.
 */
@Component
@Profile("dev")
public class DemoDataSeeder implements CommandLineRunner {

    private final DriverRepository drivers;
    private final RideRepository rides;
    private final FareService fareService;

    public DemoDataSeeder(DriverRepository drivers, RideRepository rides, FareService fareService) {
        this.drivers = drivers;
        this.rides = rides;
        this.fareService = fareService;
    }

    @Override
    public void run(String... args) {
        if (drivers.count() > 0 || rides.count() > 0) {
            return;
        }
        seedDriver("أحمد سامي", "تويوتا كورولا", 30.0489, 31.2401);
        seedDriver("محمود عبد الله", "سكودا أوكتافيا", 30.0405, 31.2320);
        seedDriver("كريم فؤاد", "نيسان صني", 30.0535, 31.2280);

        seedRide("سارة", 30.0455, 31.2350, "شارع طلعت حرب، وسط البلد",
                30.0626, 31.2497, "مدينة نصر، عباس العقاد");
        seedRide("يوسف", 30.0430, 31.2400, "ميدان التحرير",
                30.0130, 31.2080, "الدقي، شارع التحرير");
    }

    private void seedDriver(String name, String car, double lat, double lng) {
        Driver driver = new Driver();
        driver.setId(UUID.randomUUID().toString());
        driver.setName(name);
        driver.setCarModel(car);
        driver.setLat(lat);
        driver.setLng(lng);
        driver.setOnline(true);
        driver.setUpdatedAt(Instant.now());
        drivers.save(driver);
    }

    private void seedRide(String rider, double pLat, double pLng, String pAddr,
                          double dLat, double dLng, String dAddr) {
        FareService.Quote quote = fareService.quote(pLat, pLng, dLat, dLng);
        Ride ride = new Ride();
        ride.setRiderName(rider);
        ride.setPickupLat(pLat);
        ride.setPickupLng(pLng);
        ride.setPickupAddress(pAddr);
        ride.setDropLat(dLat);
        ride.setDropLng(dLng);
        ride.setDropAddress(dAddr);
        ride.setDistanceKm(quote.distanceKm());
        ride.setDurationMin(quote.durationMin());
        ride.setFare(quote.fare());
        ride.setCreatedAt(Instant.now());
        rides.save(ride);
    }
}
