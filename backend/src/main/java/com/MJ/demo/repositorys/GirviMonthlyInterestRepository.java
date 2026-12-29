package com.MJ.demo.repositorys;

import com.MJ.demo.entity.GirviMonthlyInterest;
import com.MJ.demo.entity.GirviMonthlyInterestStatus;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface GirviMonthlyInterestRepository extends JpaRepository<GirviMonthlyInterest, Long> {

    boolean existsByGirviIdAndBillingMonth(Long girviId, String billingMonth);

    Optional<GirviMonthlyInterest> findByGirviIdAndBillingMonth(Long girviId, String billingMonth);

    List<GirviMonthlyInterest> findByStatusOrderByBillingMonthDescIdDesc(GirviMonthlyInterestStatus status);
}
