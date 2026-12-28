package com.MJ.demo.services;

import com.MJ.demo.dto.DashboardDTO;
import com.MJ.demo.repositorys.CustomerRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class DashboardService {

    private final CustomerRepository customerRepository;

    public DashboardDTO getDashboard() {
        return DashboardDTO.builder()
                .totalCustomers(customerRepository.countByActiveTrue())
                .build();
    }
}
