package com.keinagroup.kbs.catalog;

import java.util.List;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1")
public class CatalogController {
    private final EquipmentRepository equipmentRepository;
    private final ReferentialRepository referentialRepository;

    public CatalogController(
            EquipmentRepository equipmentRepository,
            ReferentialRepository referentialRepository) {
        this.equipmentRepository = equipmentRepository;
        this.referentialRepository = referentialRepository;
    }

    @GetMapping("/equipments")
    public List<Equipment> getEquipments() {
        return equipmentRepository.findAll();
    }

    @GetMapping("/referentials")
    public List<Referential> getReferentials() {
        return referentialRepository.findAll();
    }
}
