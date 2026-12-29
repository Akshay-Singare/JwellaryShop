package com.MJ.demo.repositorys;

import com.MJ.demo.entity.GirviPayment;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface GirviPaymentRepository extends JpaRepository<GirviPayment, Long> {

    List<GirviPayment> findByGirviIdOrderByPaymentDateDescIdDesc(Long girviId);

    List<GirviPayment> findByGirviIdInOrderByPaymentDateAscIdAsc(List<Long> girviIds);

    List<GirviPayment> findAllByOrderByPaymentDateAscIdAsc();
}
