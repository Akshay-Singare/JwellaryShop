package com.MJ.demo.repositorys;

import com.MJ.demo.entity.Customer;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.Optional;

public interface CustomerRepository extends JpaRepository<Customer, Long> {

    Optional<Customer> findByReportShareToken(String reportShareToken);

    List<Customer> findAllByActiveTrueOrderByCreatedAtDesc();

    Page<Customer> findAllByActiveTrue(Pageable pageable);

    List<Customer> findAllByOrderByActiveDescCreatedAtDesc();

    long countByActiveTrue();

    boolean existsByMobileNumberAndActiveTrue(String mobileNumber);

    boolean existsByMobileNumberAndActiveTrueAndIdNot(String mobileNumber, Long id);

    @Query("""
        SELECT c FROM Customer c
        WHERE (:includeInactive = true OR c.active = true)
          AND (
              LOWER(c.fullName) LIKE LOWER(CONCAT('%', :query, '%'))
              OR (c.mobileNumber IS NOT NULL AND c.mobileNumber LIKE CONCAT('%', :query, '%'))
              OR (c.alternateMobileNumber IS NOT NULL AND c.alternateMobileNumber LIKE CONCAT('%', :query, '%'))
              OR (c.city IS NOT NULL AND LOWER(c.city) LIKE LOWER(CONCAT('%', :query, '%')))
              OR (c.notes IS NOT NULL AND LOWER(c.notes) LIKE LOWER(CONCAT('%', :query, '%')))
          )
        ORDER BY c.active DESC, c.createdAt DESC
    """)
    List<Customer> searchCustomers(
        @Param("query") String query,
        @Param("includeInactive") boolean includeInactive
    );

    @Query(
        value = """
            SELECT c FROM Customer c
            WHERE (:includeInactive = true OR c.active = true)
              AND (
                  LOWER(c.fullName) LIKE LOWER(CONCAT('%', :query, '%'))
                  OR (c.mobileNumber IS NOT NULL AND c.mobileNumber LIKE CONCAT('%', :query, '%'))
                  OR (c.alternateMobileNumber IS NOT NULL AND c.alternateMobileNumber LIKE CONCAT('%', :query, '%'))
                  OR (c.city IS NOT NULL AND LOWER(c.city) LIKE LOWER(CONCAT('%', :query, '%')))
                  OR (c.notes IS NOT NULL AND LOWER(c.notes) LIKE LOWER(CONCAT('%', :query, '%')))
              )
        """,
        countQuery = """
            SELECT COUNT(c) FROM Customer c
            WHERE (:includeInactive = true OR c.active = true)
              AND (
                  LOWER(c.fullName) LIKE LOWER(CONCAT('%', :query, '%'))
                  OR (c.mobileNumber IS NOT NULL AND c.mobileNumber LIKE CONCAT('%', :query, '%'))
                  OR (c.alternateMobileNumber IS NOT NULL AND c.alternateMobileNumber LIKE CONCAT('%', :query, '%'))
                  OR (c.city IS NOT NULL AND LOWER(c.city) LIKE LOWER(CONCAT('%', :query, '%')))
                  OR (c.notes IS NOT NULL AND LOWER(c.notes) LIKE LOWER(CONCAT('%', :query, '%')))
              )
        """
    )
    Page<Customer> searchCustomersPaged(
        @Param("query") String query,
        @Param("includeInactive") boolean includeInactive,
        Pageable pageable
    );
}
