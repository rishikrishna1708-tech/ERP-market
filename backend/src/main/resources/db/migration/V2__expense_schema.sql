-- Flyway Migration V2: Expense Module Schema
-- Additive migration - preserves all existing data and tables
-- New tables for expense management
--
-- Table: expenses
-- Stores expense records for the supermarket ERP system
--
CREATE TABLE expenses (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    title VARCHAR(200) NOT NULL,
    description TEXT,
    amount DECIMAL(15,2) NOT NULL,
    expense_type VARCHAR(50) NOT NULL, -- e.g., 'OPERATIONAL', 'MANUFACTURING', 'MARKETING', 'STAFF', 'OTHER'
    category VARCHAR(100),
    payment_method VARCHAR(50), -- e.g., 'CASH', 'CARD', 'UPI', 'BANK_TRANSFER'
    date DATE NOT NULL,
    reference_number VARCHAR(100),
    created_by UUID NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,

    -- Foreign key to app_users for who created the expense
    FOREIGN KEY (created_by) REFERENCES app_users(id)
);

-- Table: expense_categories
-- Predefined categories for expenses
--
CREATE TABLE expense_categories (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name VARCHAR(100) NOT NULL UNIQUE,
    description TEXT,
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- Insert predefined expense categories
INSERT INTO expense_categories (name, description, is_active) VALUES
('OPERATIONAL', 'Operational expenses', TRUE),
('MANUFACTURING', 'Manufacturing/Production costs', TRUE),
('MARKETING', 'Marketing and advertising', TRUE),
('STAFF', 'Staff-related expenses', TRUE),
('OTHER', 'Other expenses', TRUE);

-- Table: expense_attachments
-- Stores file attachments for expense records
--
CREATE TABLE expense_attachments (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    expense_id UUID NOT NULL,
    file_name VARCHAR(255) NOT NULL,
    file_path VARCHAR(500) NOT NULL,
    file_type VARCHAR(100),
    file_size BIGINT,
    uploaded_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,

    FOREIGN KEY (expense_id) REFERENCES expenses(id) ON DELETE CASCADE
);

-- Indexes for performance
CREATE INDEX idx_expenses_date ON expenses(date);
CREATE INDEX idx_expenses_type ON expenses(expense_type);
CREATE INDEX idx_expenses_created_by ON expenses(created_by);
CREATE INDEX idx_expense_attachments_expense_id ON expense_attachments(expense_id);