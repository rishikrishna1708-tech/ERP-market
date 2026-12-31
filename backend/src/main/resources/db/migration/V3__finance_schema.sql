-- Flyway Migration V3: Finance & Reconciliation Schema
-- Additive migration - preserves all existing data and tables
-- New tables for financial management and bank reconciliation
--
-- Table: transactions
-- Stores all financial transactions (sales, purchases, payments, receipts)
--
CREATE TABLE transactions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    type VARCHAR(50) NOT NULL, -- e.g., 'SALE', 'PURCHASE', 'PAYMENT', 'RECEIPT', 'REFUND', 'JOURNAL'
    subtype VARCHAR(50), -- additional classification
    reference_number VARCHAR(100) NOT NULL,
    amount DECIMAL(15,2) NOT NULL,
    currency VARCHAR(3) DEFAULT 'INR',
    status VARCHAR(30) DEFAULT 'COMPLETED', -- e.g., 'COMPLETED', 'PENDING', 'FAILED', 'REVERSED'
    transaction_date DATE NOT NULL,
    description TEXT,
    created_by UUID,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,

    -- Foreign key to app_users
    FOREIGN KEY (created_by) REFERENCES app_users(id)
);

-- Table: accounts
-- Bank account records for the single store
--
CREATE TABLE accounts (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name VARCHAR(100) NOT NULL, -- e.g., 'Current Account', 'Savings Account', 'Cash Float'
    account_number VARCHAR(50) NOT NULL UNIQUE,
    bank_name VARCHAR(100),
    account_type VARCHAR(50), -- e.g., 'CURRENT', 'SAVINGS', 'CASH'
    current_balance DECIMAL(15,2) DEFAULT 0,
    currency VARCHAR(3) DEFAULT 'INR',
    is_active BOOLEAN DEFAULT TRUE,
    notes TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- Table: transaction_attachments
-- File attachments for transactions
--
CREATE TABLE transaction_attachments (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    transaction_id UUID NOT NULL,
    file_name VARCHAR(255) NOT NULL,
    file_path VARCHAR(500) NOT NULL,
    file_type VARCHAR(100),
    file_size BIGINT,
    uploaded_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,

    FOREIGN KEY (transaction_id) REFERENCES transactions(id) ON DELETE CASCADE
);

-- Indexes for performance
CREATE INDEX idx_transactions_date ON transactions(transaction_date);
CREATE INDEX idx_transactions_type ON transactions(type);
CREATE INDEX idx_transactions_status ON transactions(status);
CREATE INDEX idx_transactions_reference ON transactions(reference_number);
CREATE INDEX idx_accounts_active ON accounts(is_active);