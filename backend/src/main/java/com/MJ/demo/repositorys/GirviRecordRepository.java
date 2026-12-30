package com.MJ.demo.repositorys;

import com.MJ.demo.entity.GirviRecord;
import com.MJ.demo.entity.GirviStatus;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;

public interface GirviRecordRepository extends JpaRepository<GirviRecord, Long> {

    boolean existsByReceiptNo(String receiptNo);

    List<GirviRecord> findAllByOrderByPledgeDateDescIdDesc();

    List<GirviRecord> findByClientIdIn(List<Long> clientIds);

    @Query("""
        SELECT g FROM GirviRecord g
        WHERE (:status IS NULL OR g.status = :status)
          AND (:search IS NULL OR :search = ''
               OR LOWER(g.clientName) LIKE LOWER(CONCAT('%', :search, '%'))
               OR LOWER(COALESCE(g.mobileNumber, '')) LIKE LOWER(CONCAT('%', :search, '%'))
               OR LOWER(g.receiptNo) LIKE LOWER(CONCAT('%', :search, '%'))
               OR LOWER(COALESCE(g.packetNo, '')) LIKE LOWER(CONCAT('%', :search, '%'))
               OR LOWER(g.itemName) LIKE LOWER(CONCAT('%', :search, '%')))
        ORDER BY g.pledgeDate DESC, g.id DESC
    """)
    Page<GirviRecord> searchRecords(
            @Param("status") GirviStatus status,
            @Param("search") String search,
            Pageable pageable);
}
