package com.mashwar.web;

import com.mashwar.domain.Driver;
import com.mashwar.service.DriverService;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
@RequestMapping("/api/drivers")
public class DriverController {

    private final DriverService driverService;

    public DriverController(DriverService driverService) {
        this.driverService = driverService;
    }

    public record SignIn(String name, String carModel) {
    }

    public record Location(double lat, double lng, boolean online) {
    }

    @PostMapping
    public Driver signIn(@RequestBody SignIn body) {
        return driverService.signIn(body.name(), body.carModel());
    }

    @PatchMapping("/{id}/location")
    public Driver location(@PathVariable String id, @RequestBody Location body) {
        return driverService.updateLocation(id, body.lat(), body.lng(), body.online());
    }

    @GetMapping("/nearby")
    public List<DriverService.NearbyDriver> nearby(@RequestParam double lat, @RequestParam double lng,
                                                  @RequestParam(defaultValue = "5") int limit) {
        return driverService.nearby(lat, lng, limit);
    }
}
