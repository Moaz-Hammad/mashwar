package com.mashwar.repo;

import com.mashwar.domain.Ride;
import com.mashwar.domain.RideStatus;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface RideRepository extends JpaRepository<Ride, Long> {
    List<Ride> findByStatusOrderByCreatedAtAsc(RideStatus status);
    List<Ride> findByRiderNameIgnoreCaseOrderByCreatedAtDesc(String riderName);
    List<Ride> findByDriverNameIgnoreCaseOrderByCreatedAtDesc(String driverName);
    List<Ride> findByDriverNameIgnoreCaseAndStatusIn(String driverName, List<RideStatus> statuses);
}
