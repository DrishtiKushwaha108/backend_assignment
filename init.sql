CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

CREATE TABLE workflow_instances (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    workflow_type TEXT NOT NULL,          -- e.g., 'kyc_pipeline'
    status TEXT NOT NULL DEFAULT 'PENDING', -- PENDING, COMPLETED, FAILED, COMPENSATING
    current_step_index INTEGER DEFAULT 0,
    payload JSONB,                        -- Stores the user data/results of steps
    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP DEFAULT NOW()
);