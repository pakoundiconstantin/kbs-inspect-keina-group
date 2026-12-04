ALTER TABLE app_user
    ADD COLUMN email VARCHAR(254);

CREATE UNIQUE INDEX app_user_email_lower_uq
    ON app_user (LOWER(email))
    WHERE email IS NOT NULL;

ALTER TABLE inspection
    ADD COLUMN technician_id UUID REFERENCES app_user(id),
    ADD COLUMN technician_email VARCHAR(254),
    ADD COLUMN email_delivery_status VARCHAR(20) NOT NULL DEFAULT 'PENDING'
        CHECK (email_delivery_status IN ('PENDING', 'SENT', 'FAILED'));

CREATE INDEX inspection_technician_created_idx
    ON inspection (technician_id, created_at DESC);
