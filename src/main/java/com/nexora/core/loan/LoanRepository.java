package com.nexora.core.loan;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface LoanRepository extends JpaRepository<Loan, Long> {

    List<Loan> findByUserIdOrderByIdDesc(Long userId);

    List<Loan> findByUserIdAndStatusOrderByIdDesc(Long userId, String status);
}
