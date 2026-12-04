ALTER TABLE inspection
    ADD COLUMN client_submission_id UUID;

CREATE UNIQUE INDEX inspection_technician_submission_uq
    ON inspection (technician_id, client_submission_id)
    WHERE client_submission_id IS NOT NULL;
