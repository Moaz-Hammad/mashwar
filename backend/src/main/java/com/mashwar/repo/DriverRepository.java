package com.mashwar.repo;

import com.mashwar.domain.Driver;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface DriverRepository extends JpaRepository<Driver, String> {
    Optional<Driver> findFirstByNameIgnoreCase(String name);
    List<Driver> findByOnlineTrue();
}
