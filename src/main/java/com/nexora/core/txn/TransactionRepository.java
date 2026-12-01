package com.nexora.core.txn;

import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface TransactionRepository extends JpaRepository<TransactionRecord, Long> {

    List<TransactionRecord> findByUserIdOrderByIdDesc(Long userId, Pageable pageable);

    List<TransactionRecord> findByUserIdOrderByIdDesc(Long userId);
}
