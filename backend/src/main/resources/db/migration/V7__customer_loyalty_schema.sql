-- Flyway Migration V7: Customer & Loyalty Schema
-- Additive migration - preserves all existing data and tables
--
-- Table: customer_loyalty_cards
-- Customer loyalty program enrollment
--
CREATE TABLE customer_loyalty_cards (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    customer_id UUID NOT NULL UNIQUE,
    membership_number VARCHAR(50) NOT NULL UNIQUE,
    tier_id UUID,
    current_points INTEGER DEFAULT 0,
    lifetime_points INTEGER DEFAULT 0,
    total_redeemed INTEGER DEFAULT 0,
    status VARCHAR(30) DEFAULT 'ACTIVE', -- ACTIVE, SUSPENDED, EXPIRED
    enrolled_date DATE DEFAULT CURRENT_TIMESTAMP,
    last_activity_date DATE,
    is_active BOOLEAN DEFAULT TRUE,

    FOREIGN KEY (customer_id) REFERENCES customers(id),
    FOREIGN KEY (tier_id) REFERENCES loyalty_tiers(id)
);

-- Indexes for performance
CREATE INDEX idx_customer_loyalty_cards_customer_id ON customer_loyalty_cards(customer_id);
CREATE INDEX idx_customer_loyalty_cards_status ON customer_loyalty_cards(status);