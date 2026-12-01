package com.nexora.core.wealth;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface WealthProductRepository extends JpaRepository<WealthProduct, Long> {

    List<WealthProduct> findByActiveTrueOrderBySortNoAsc();

    Optional<WealthProduct> findByCode(String code);
}
