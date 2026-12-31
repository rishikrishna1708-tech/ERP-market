-- Flyway Migration V6: POS (Point of Sale) Schema
-- Additive migration - preserves all existing data and tables
-- New tables for POS and sales workflow
--
-- Table: pos_sessions
-- Cash register sessions for the POS system
--
CREATE TABLE pos_sessions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL,
    start_time TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    end_time TIMESTAMP WITH TIME ZONE,
    initial_cash_amount DECIMAL(15,2) NOT NULL,
    expected_cash_amount DECIMAL(15,2),
    status VARCHAR(30) DEFAULT 'OPEN', -- OPEN, CLOSED, OVER, SHORT
    notes TEXT,
    closed_at TIMESTAMP WITH TIME ZONE,

    FOREIGN KEY (user_id) REFERENCES app_users(id)
);

-- Table: pos_session_items
-- Items added during POS session (before final sale)
--
CREATE TABLE pos_session_items (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    pos_session_id UUID NOT NULL,
    product_id UUID NOT NULL,
    quantity DECIMAL(15,2) NOT NULL,
    unit_price DECIMAL(15,2) NOT NULL,
    total_price DECIMAL(15,2) NOT NULL,
    discount_percent DECIMAL(5,2) DEFAULT 0,
    discount_amount DECIMAL(15,2) DEFAULT 0,
    notes TEXT,

    FOREIGN KEY (pos_session_id) REFERENCES pos_sessions(id) ON DELETE CASCADE,
    FOREIGN KEY (product_id) REFERENCES products(id)
);

-- Indexes for performance
CREATE INDEX idx_pos_sessions_user_id ON pos_sessions(user_id);
CREATE INDEX idx_pos_session_items_session_id ON pos_session_items(pos_session_id);