package com.MJ.demo.repositorys;

import com.MJ.demo.entity.GirviClient;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;

public interface GirviClientRepository extends JpaRepository<GirviClient, Long> {

    @Query("""
        SELECT c FROM GirviClient c
        WHERE (:search IS NULL OR :search = ''
               OR LOWER(c.fullName) LIKE LOWER(CONCAT('%', :search, '%'))
               OR LOWER(COALESCE(c.mobileNumber, '')) LIKE LOWER(CONCAT('%', :search, '%')))
        ORDER BY c.updatedAt DESC, c.id DESC
    """)
    Page<GirviClient> searchClients(@Param("search") String search, Pageable pageable);

    @Query("""
        SELECT c FROM GirviClient c
        WHERE (:search IS NULL OR :search = ''
               OR LOWER(c.fullName) LIKE LOWER(CONCAT('%', :search, '%'))
               OR LOWER(COALESCE(c.mobileNumber, '')) LIKE LOWER(CONCAT('%', :search, '%')))
        ORDER BY c.fullName ASC
    """)
    List<GirviClient> findMatching(@Param("search") String search, Pageable pageable);
}
