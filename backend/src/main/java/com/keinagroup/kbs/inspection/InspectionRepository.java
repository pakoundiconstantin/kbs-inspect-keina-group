package com.keinagroup.kbs.inspection;

import java.util.UUID;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

public interface InspectionRepository extends JpaRepository<Inspection, UUID> {
    List<Inspection> findAllByTechnicianIdOrderByCreatedAtDesc(UUID technicianId);
    java.util.Optional<Inspection> findByTechnicianIdAndClientSubmissionId(UUID technicianId, UUID clientSubmissionId);
}
