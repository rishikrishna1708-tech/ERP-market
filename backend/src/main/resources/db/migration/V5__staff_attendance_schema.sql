-- Flyway Migration V5: Staff & Attendance Schema
-- Additive migration - preserves all existing data and tables
-- New tables for staff management and attendance/payroll
--
-- Table: attendance_records
-- Stores employee attendance records
--
CREATE TABLE attendance_records (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    staff_profile_id UUID NOT NULL,
    date DATE NOT NULL,
    check_in TIME,
    check_out TIME,
    total_hours DECIMAL(5,2),
    status VARCHAR(30) DEFAULT 'PRESENT', -- PRESENT, ABSENT, LATE, HALF_DAY, WOFF
    notes TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,

    FOREIGN KEY (staff_profile_id) REFERENCES staff_profiles(id)
);

-- Table: shift_schedules
-- Staff shift schedules
--
CREATE TABLE shift_schedules (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    staff_profile_id UUID NOT NULL,
    day_of_week INTEGER NOT NULL, -- 0=Sunday, 1=Monday, ..., 6=Saturday
    start_time TIME NOT NULL,
    end_time TIME NOT NULL,
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,

    FOREIGN KEY (staff_profile_id) REFERENCES staff_profiles(id)
);

-- Table: payroll_entries
-- Payroll payment records
--
CREATE TABLE payroll_entries (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    staff_profile_id UUID NOT NULL,
    period_start DATE NOT NULL,
    period_end DATE NOT NULL,
    basic_salary DECIMAL(15,2) NOT NULL,
    hra DECIMAL(15,2) DEFAULT 0,
    da DECIMAL(15,2) DEFAULT 0, -- Dearness Allowance
    gross_salary DECIMAL(15,2) NOT NULL,
    tax_deducted DECIMAL(15,2) DEFAULT 0,
    net_salary DECIMAL(15,2) NOT NULL,
    pay_date DATE,
    status VARCHAR(30) DEFAULT 'PENDING', -- PENDING, PAID, CANCELLED
    notes TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,

    FOREIGN KEY (staff_profile_id) REFERENCES staff_profiles(id)
);

-- Table: salary_deductions
-- Deductions from salary
--
CREATE TABLE salary_deductions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    payroll_entry_id UUID NOT NULL,
    type VARCHAR(50) NOT NULL, -- e.g., 'TDS', 'PF', 'ADVANCE', 'OTHERS'
    amount DECIMAL(15,2) NOT NULL,
    description TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,

    FOREIGN KEY (payroll_entry_id) REFERENCES payroll_entries(id) ON DELETE CASCADE
);

-- Table: salary_additions
-- Additions to salary (bonuses, etc.)
--
CREATE TABLE salary_additions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    payroll_entry_id UUID NOT NULL,
    type VARCHAR(50) NOT NULL, -- e.g., 'BONUS', 'INCENTIVE', 'OTHER'
    amount DECIMAL(15,2) NOT NULL,
    description TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,

    FOREIGN KEY (payroll_entry_id) REFERENCES payroll_entries(id) ON DELETE CASCADE
);

-- Indexes for performance
CREATE INDEX idx_attendance_staff_date ON attendance_records(staff_profile_id, date);
CREATE INDEX idx_shift_schedules_staff ON shift_schedules(staff_profile_id);
CREATE INDEX idx_payroll_staff_period ON payroll_entries(staff_profile_id, period_start);