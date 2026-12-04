CREATE TABLE equipment (
    equipment_key VARCHAR(40) PRIMARY KEY,
    name VARCHAR(120) NOT NULL,
    description VARCHAR(500) NOT NULL,
    code VARCHAR(20) NOT NULL UNIQUE
);

CREATE TABLE referential (
    id VARCHAR(60) PRIMARY KEY,
    name VARCHAR(120) NOT NULL,
    version VARCHAR(40) NOT NULL,
    static_min NUMERIC(8, 2) NOT NULL,
    dynamic_min NUMERIC(8, 2) NOT NULL,
    flow_min NUMERIC(8, 2) NOT NULL,
    clearance_cm INTEGER NOT NULL
);

CREATE TABLE inspection (
    id UUID PRIMARY KEY,
    reference VARCHAR(40) NOT NULL UNIQUE,
    equipment_key VARCHAR(40) NOT NULL REFERENCES equipment(equipment_key),
    referential_id VARCHAR(60) NOT NULL REFERENCES referential(id),
    company VARCHAR(160) NOT NULL,
    site VARCHAR(160) NOT NULL,
    equipment_number VARCHAR(80) NOT NULL,
    equipment_position VARCHAR(240) NOT NULL,
    technician VARCHAR(160) NOT NULL,
    compliant BOOLEAN NOT NULL,
    status VARCHAR(20) NOT NULL,
    details JSONB NOT NULL,
    created_at TIMESTAMPTZ NOT NULL
);

CREATE INDEX inspection_created_at_idx ON inspection(created_at DESC);
CREATE INDEX inspection_status_idx ON inspection(status);

INSERT INTO equipment (equipment_key, name, description, code) VALUES
    ('ria', 'RIA', 'Robinet d''incendie armé et coffret', 'RIA'),
    ('extincteur', 'Extincteur', 'Équipements d''extinction portatifs ou mobiles', 'EXT'),
    ('hydrant', 'Hydrant', 'Poteaux et équipements d''alimentation incendie', 'HYD'),
    ('canon', 'Canon incendie', 'Systèmes de projection d''eau', 'CAN'),
    ('tuyau', 'Tuyau flexible', 'Tuyaux et raccordements', 'TUY'),
    ('lance', 'Lance incendie', 'Accessoires de projection et de diffusion', 'LAN');

-- Ces seuils sont repris de l'interface actuelle et restent à confirmer par le responsable technique.
INSERT INTO referential (id, name, version, static_min, dynamic_min, flow_min, clearance_cm) VALUES
    ('nf-en-671', 'NF EN 671-3', '2009', 4.00, 4.00, 1.60, 90),
    ('nfpa-14', 'NFPA 14', '2024', 4.50, 4.00, 1.90, 91),
    ('iso-7203', 'ISO 7203', '2019', 4.00, 3.50, 1.50, 90),
    ('kbs-custom', 'Référentiel KBS', '1.0', 4.00, 4.00, 1.60, 90);
