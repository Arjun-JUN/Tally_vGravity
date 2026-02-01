# Tally Backend Architecture Design

> **Design Document** - Backend system architecture for Tally (PayFlow) - UPI Payments & Expense Management Application

---

## 📋 Overview

This document outlines the high-level design for the following backend components:

1. **Authentication System**
2. **Payments System (UPI)**
3. **Expense Management**
4. **Group Management**
5. **Analytics System**

---

## 🏗️ High-Level Backend Architecture

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                           TALLY BACKEND ARCHITECTURE                         │
├─────────────────────────────────────────────────────────────────────────────┤
│                                                                              │
│  ┌────────────────────────────────────────────────────────────────────────┐ │
│  │                           API GATEWAY                                   │ │
│  │  • Rate Limiting  • Request Validation  • CORS  • Logging              │ │
│  └────────────────────────────────────────────────────────────────────────┘ │
│                                      │                                       │
│         ┌────────────────────────────┼────────────────────────────┐         │
│         │                            │                            │         │
│         ▼                            ▼                            ▼         │
│  ┌─────────────┐            ┌─────────────┐            ┌─────────────┐     │
│  │    AUTH     │            │  PAYMENTS   │            │   EXPENSE   │     │
│  │   SERVICE   │            │   SERVICE   │            │   SERVICE   │     │
│  └─────────────┘            └─────────────┘            └─────────────┘     │
│         │                            │                            │         │
│         │                            │                            │         │
│  ┌─────────────┐            ┌─────────────┐            ┌─────────────┐     │
│  │   GROUP     │            │  ANALYTICS  │            │    NOTIF    │     │
│  │   SERVICE   │            │   SERVICE   │            │   SERVICE   │     │
│  └─────────────┘            └─────────────┘            └─────────────┘     │
│                                      │                                       │
│  ┌────────────────────────────────────────────────────────────────────────┐ │
│  │                         DATABASE LAYER                                  │ │
│  │  PostgreSQL (Primary)  │  Redis (Cache/Sessions)  │  MongoDB (Logs)   │ │
│  └────────────────────────────────────────────────────────────────────────┘ │
│                                                                              │
│  ┌────────────────────────────────────────────────────────────────────────┐ │
│  │                       EXTERNAL INTEGRATIONS                             │ │
│  │  UPI Gateway (NPCI)  │  SMS/Email Provider  │  Push Notifications     │ │
│  └────────────────────────────────────────────────────────────────────────┘ │
└─────────────────────────────────────────────────────────────────────────────┘
```

---

## 1️⃣ Authentication System

### Purpose
Secure user identity management with multi-factor authentication supporting mobile-first UPI app requirements.

### Architecture

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                         AUTHENTICATION SYSTEM                                │
├─────────────────────────────────────────────────────────────────────────────┤
│                                                                              │
│  AUTHENTICATION FLOWS:                                                       │
│  ┌──────────────────────────────────────────────────────────────────────┐   │
│  │                                                                       │   │
│  │   ┌─────────────┐    ┌─────────────┐    ┌─────────────┐              │   │
│  │   │   PHONE     │    │    OTP      │    │   MPIN      │              │   │
│  │   │   NUMBER    │───▶│   VERIFY    │───▶│   SETUP     │              │   │
│  │   └─────────────┘    └─────────────┘    └─────────────┘              │   │
│  │                                                │                      │   │
│  │                                                ▼                      │   │
│  │                                         ┌─────────────┐              │   │
│  │                                         │   SESSION   │              │   │
│  │                                         │   CREATED   │              │   │
│  │                                         └─────────────┘              │   │
│  └──────────────────────────────────────────────────────────────────────┘   │
│                                                                              │
│  COMPONENTS:                                                                 │
│  ┌────────────────────┐  ┌────────────────────┐  ┌────────────────────┐    │
│  │ Phone/OTP Handler  │  │  MPIN Manager      │  │  Session Manager   │    │
│  │ • Send OTP         │  │  • Hash with bcrypt│  │  • JWT tokens      │    │
│  │ • Verify OTP       │  │  • Attempt limits  │  │  • Refresh tokens  │    │
│  │ • Rate limiting    │  │  • Biometric flag  │  │  • Device binding  │    │
│  └────────────────────┘  └────────────────────┘  └────────────────────┘    │
│                                                                              │
└─────────────────────────────────────────────────────────────────────────────┘
```

### Data Models

```
User {
  id: UUID (PK)
  phone: String (unique, indexed)
  mpin_hash: String
  name: String
  email: String?
  avatar_url: String?
  kyc_status: Enum [pending, verified, rejected]
  upi_id: String (unique)
  created_at: Timestamp
  updated_at: Timestamp
}

Session {
  id: UUID (PK)
  user_id: UUID (FK → User)
  device_id: String
  device_info: JSON
  access_token: String
  refresh_token: String
  ip_address: String
  expires_at: Timestamp
  created_at: Timestamp
}

OTPRequest {
  id: UUID (PK)
  phone: String
  otp_hash: String
  purpose: Enum [login, transaction, reset_mpin]
  attempts: Integer
  expires_at: Timestamp
  verified_at: Timestamp?
  created_at: Timestamp
}
```

### API Endpoints

| Endpoint | Method | Description |
|----------|--------|-------------|
| `/auth/send-otp` | POST | Send OTP to phone |
| `/auth/verify-otp` | POST | Verify OTP |
| `/auth/setup-mpin` | POST | Set MPIN (first time) |
| `/auth/login` | POST | Login with MPIN |
| `/auth/refresh` | POST | Refresh access token |
| `/auth/logout` | POST | Logout & invalidate session |
| `/auth/devices` | GET | List active sessions |
| `/auth/devices/{id}` | DELETE | Revoke specific session |

### Security Considerations

- **OTP**: 6-digit, 5-minute expiry, max 3 attempts
- **MPIN**: 4-6 digits, bcrypt hashed, 5 wrong attempts = 30min lockout
- **Tokens**: JWT with 15min access, 7-day refresh
- **Device Binding**: Session tied to device fingerprint

---

## 2️⃣ Payments System (UPI)

### Purpose
Handle UPI-based payments including P2P transfers, bill payments, and payment requests.

### Architecture

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                           UPI PAYMENTS SYSTEM                                │
├─────────────────────────────────────────────────────────────────────────────┤
│                                                                              │
│  PAYMENT FLOW:                                                               │
│  ┌──────────────────────────────────────────────────────────────────────┐   │
│  │                                                                       │   │
│  │   ┌─────────────┐    ┌─────────────┐    ┌─────────────┐              │   │
│  │   │  INITIATE   │    │   VERIFY    │    │   PROCESS   │              │   │
│  │   │  PAYMENT    │───▶│    MPIN     │───▶│   PAYMENT   │              │   │
│  │   └─────────────┘    └─────────────┘    └─────────────┘              │   │
│  │         │                                       │                     │   │
│  │         ▼                                       ▼                     │   │
│  │   ┌─────────────┐                        ┌─────────────┐              │   │
│  │   │  VALIDATE   │                        │  UPI NPCI   │              │   │
│  │   │  REQUEST    │                        │  GATEWAY    │              │   │
│  │   └─────────────┘                        └─────────────┘              │   │
│  │                                                 │                     │   │
│  │                                                 ▼                     │   │
│  │                                          ┌─────────────┐              │   │
│  │                                          │  CALLBACK   │              │   │
│  │                                          │  HANDLER    │              │   │
│  │                                          └─────────────┘              │   │
│  └──────────────────────────────────────────────────────────────────────┘   │
│                                                                              │
│  PAYMENT TYPES:                                                              │
│  ┌────────────┐  ┌────────────┐  ┌────────────┐  ┌────────────┐            │
│  │    P2P     │  │    P2M     │  │  REQUEST   │  │   COLLECT  │            │
│  │  Transfer  │  │  Payment   │  │   Money    │  │   Request  │            │
│  └────────────┘  └────────────┘  └────────────┘  └────────────┘            │
│                                                                              │
└─────────────────────────────────────────────────────────────────────────────┘
```

### Data Models

```
Transaction {
  id: UUID (PK)
  reference_id: String (unique, UPI ref)
  sender_id: UUID (FK → User)
  receiver_upi: String
  receiver_name: String
  amount: Decimal(12,2)
  currency: String (default: INR)
  type: Enum [send, receive, request, collect]
  status: Enum [pending, processing, success, failed, refunded]
  category_id: UUID? (FK → Category)
  note: String?
  metadata: JSON
  initiated_at: Timestamp
  completed_at: Timestamp?
  created_at: Timestamp
}

PaymentRequest {
  id: UUID (PK)
  requester_id: UUID (FK → User)
  payer_upi: String
  amount: Decimal(12,2)
  note: String?
  status: Enum [pending, paid, declined, expired]
  expires_at: Timestamp
  created_at: Timestamp
}

BankAccount {
  id: UUID (PK)
  user_id: UUID (FK → User)
  bank_name: String
  account_number_masked: String
  ifsc: String
  upi_id: String
  is_primary: Boolean
  verified_at: Timestamp?
  created_at: Timestamp
}
```

### API Endpoints

| Endpoint | Method | Description |
|----------|--------|-------------|
| `/payments/send` | POST | Initiate payment |
| `/payments/verify-mpin` | POST | Verify MPIN for transaction |
| `/payments/status/{id}` | GET | Get transaction status |
| `/payments/request` | POST | Request money |
| `/payments/collect` | POST | Send collect request |
| `/payments/history` | GET | Transaction history |
| `/payments/callback` | POST | UPI gateway callback |
| `/bank-accounts` | GET/POST | Manage linked accounts |

### UPI Integration Points

- **NPCI APIs**: For actual UPI transaction processing
- **Bank PSP APIs**: For account verification
- **Webhook Handlers**: For async transaction status updates

---

## 3️⃣ Expense Management

### Purpose
Track personal expenses with categorization, tagging, and bill scanning support.

### Architecture

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                        EXPENSE MANAGEMENT SYSTEM                             │
├─────────────────────────────────────────────────────────────────────────────┤
│                                                                              │
│  EXPENSE ENTRY METHODS:                                                      │
│  ┌────────────────┐  ┌────────────────┐  ┌────────────────┐                 │
│  │    MANUAL      │  │   OCR SCAN     │  │    VOICE       │                 │
│  │    ENTRY       │  │  (Bill Photo)  │  │   COMMAND      │                 │
│  └───────┬────────┘  └───────┬────────┘  └───────┬────────┘                 │
│          │                   │                   │                           │
│          └───────────────────┼───────────────────┘                           │
│                              ▼                                               │
│                    ┌─────────────────────┐                                  │
│                    │   EXPENSE SERVICE   │                                  │
│                    │   • Categorize      │                                  │
│                    │   • Tag             │                                  │
│                    │   • Store           │                                  │
│                    └─────────────────────┘                                  │
│                              │                                               │
│          ┌───────────────────┼───────────────────┐                          │
│          ▼                   ▼                   ▼                          │
│  ┌─────────────┐    ┌─────────────┐    ┌─────────────┐                     │
│  │  PERSONAL   │    │   GROUP     │    │  RECURRING  │                     │
│  │  EXPENSES   │    │  EXPENSES   │    │  EXPENSES   │                     │
│  └─────────────┘    └─────────────┘    └─────────────┘                     │
│                                                                              │
└─────────────────────────────────────────────────────────────────────────────┘
```

### Data Models

```
Expense {
  id: UUID (PK)
  user_id: UUID (FK → User)
  group_id: UUID? (FK → ExpenseGroup)
  transaction_id: UUID? (FK → Transaction)
  amount: Decimal(12,2)
  currency: String
  category_id: UUID (FK → Category)
  merchant_name: String?
  description: String
  date: Date
  receipt_url: String?
  tags: String[]
  is_recurring: Boolean
  recurrence_rule: JSON?
  created_at: Timestamp
  updated_at: Timestamp
}

Category {
  id: UUID (PK)
  name: String
  icon: String
  color: String
  parent_id: UUID? (FK → Category)
  is_system: Boolean
  user_id: UUID? (FK → User, for custom)
  created_at: Timestamp
}

Budget {
  id: UUID (PK)
  user_id: UUID (FK → User)
  category_id: UUID? (FK → Category)
  amount: Decimal(12,2)
  period: Enum [daily, weekly, monthly, yearly]
  start_date: Date
  alert_threshold: Integer (percentage)
  created_at: Timestamp
}

RecurringExpense {
  id: UUID (PK)
  expense_template: JSON
  frequency: Enum [daily, weekly, biweekly, monthly, yearly]
  next_occurrence: Date
  end_date: Date?
  is_active: Boolean
  created_at: Timestamp
}
```

### API Endpoints

| Endpoint | Method | Description |
|----------|--------|-------------|
| `/expenses` | GET | List expenses (with filters) |
| `/expenses` | POST | Create expense |
| `/expenses/{id}` | GET/PUT/DELETE | Manage expense |
| `/expenses/scan` | POST | OCR bill scanning |
| `/expenses/voice` | POST | Voice-to-expense |
| `/categories` | GET/POST | Manage categories |
| `/budgets` | GET/POST/PUT | Manage budgets |
| `/recurring` | GET/POST | Recurring expenses |

---

## 4️⃣ Group Management

### Purpose
Manage shared expenses, group splits, and settle balances among group members.

### Architecture

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                         GROUP MANAGEMENT SYSTEM                              │
├─────────────────────────────────────────────────────────────────────────────┤
│                                                                              │
│  GROUP LIFECYCLE:                                                            │
│  ┌─────────────┐  ┌─────────────┐  ┌─────────────┐  ┌─────────────┐        │
│  │   CREATE    │  │    ADD      │  │    ADD      │  │  CALCULATE  │        │
│  │   GROUP     │─▶│   MEMBERS   │─▶│  EXPENSES   │─▶│  BALANCES   │        │
│  └─────────────┘  └─────────────┘  └─────────────┘  └─────────────┘        │
│                                                              │               │
│                                                              ▼               │
│                                                     ┌─────────────┐         │
│                                                     │   SETTLE    │         │
│                                                     │    UP       │         │
│                                                     └─────────────┘         │
│                                                                              │
│  SPLIT METHODS:                                                              │
│  ┌────────────┐  ┌────────────┐  ┌────────────┐  ┌────────────┐            │
│  │   EQUAL    │  │ PERCENTAGE │  │   EXACT    │  │   SHARES   │            │
│  │   SPLIT    │  │   SPLIT    │  │   AMOUNTS  │  │   BASED    │            │
│  └────────────┘  └────────────┘  └────────────┘  └────────────┘            │
│                                                                              │
│  BALANCE CALCULATION:                                                        │
│  ┌──────────────────────────────────────────────────────────────────────┐   │
│  │  For each expense:                                                    │   │
│  │  1. Identify payer → adds to their "paid" amount                     │   │
│  │  2. Calculate each member's share → adds to their "owes" amount      │   │
│  │  3. Net balance = total_paid - total_owes                            │   │
│  │                                                                       │   │
│  │  Settlement optimization:                                             │   │
│  │  - Minimize number of transactions using debt simplification          │   │
│  └──────────────────────────────────────────────────────────────────────┘   │
│                                                                              │
└─────────────────────────────────────────────────────────────────────────────┘
```

### Data Models

```
ExpenseGroup {
  id: UUID (PK)
  name: String
  description: String?
  icon: String?
  cover_image_url: String?
  currency: String
  created_by: UUID (FK → User)
  is_active: Boolean
  simplify_debts: Boolean
  created_at: Timestamp
  updated_at: Timestamp
}

GroupMember {
  id: UUID (PK)
  group_id: UUID (FK → ExpenseGroup)
  user_id: UUID (FK → User)
  nickname: String?
  role: Enum [admin, member]
  joined_at: Timestamp
  left_at: Timestamp?
}

GroupExpense {
  id: UUID (PK)
  group_id: UUID (FK → ExpenseGroup)
  expense_id: UUID (FK → Expense)
  paid_by: UUID (FK → User)
  split_method: Enum [equal, percentage, exact, shares]
  created_at: Timestamp
}

ExpenseSplit {
  id: UUID (PK)
  group_expense_id: UUID (FK → GroupExpense)
  user_id: UUID (FK → User)
  amount: Decimal(12,2)
  percentage: Decimal(5,2)?
  shares: Integer?
  is_settled: Boolean
  settled_at: Timestamp?
}

Settlement {
  id: UUID (PK)
  group_id: UUID (FK → ExpenseGroup)
  payer_id: UUID (FK → User)
  receiver_id: UUID (FK → User)
  amount: Decimal(12,2)
  transaction_id: UUID? (FK → Transaction)
  status: Enum [pending, completed]
  created_at: Timestamp
  completed_at: Timestamp?
}
```

### API Endpoints

| Endpoint | Method | Description |
|----------|--------|-------------|
| `/groups` | GET/POST | List/Create groups |
| `/groups/{id}` | GET/PUT/DELETE | Manage group |
| `/groups/{id}/members` | GET/POST/DELETE | Manage members |
| `/groups/{id}/expenses` | GET/POST | Group expenses |
| `/groups/{id}/balances` | GET | Calculate balances |
| `/groups/{id}/settle` | POST | Record settlement |
| `/groups/{id}/simplify` | GET | Optimized settlements |

---

## 5️⃣ Analytics System

### Purpose
Provide spending insights, trends, budgeting analytics, and personalized recommendations.

### Architecture

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                          ANALYTICS SYSTEM                                    │
├─────────────────────────────────────────────────────────────────────────────┤
│                                                                              │
│  DATA PIPELINE:                                                              │
│  ┌───────────┐    ┌───────────┐    ┌───────────┐    ┌───────────┐          │
│  │ RAW DATA  │───▶│  ETL      │───▶│ AGGREGATE │───▶│  CACHE    │          │
│  │           │    │  PROCESS  │    │   STORE   │    │  (Redis)  │          │
│  └───────────┘    └───────────┘    └───────────┘    └───────────┘          │
│       │                                                    │                 │
│       │                                                    ▼                 │
│       │          ┌─────────────────────────────────────────────────────┐    │
│       │          │                 ANALYTICS APIs                       │    │
│       │          └─────────────────────────────────────────────────────┘    │
│       │                                    │                                 │
│       │          ┌─────────────────────────┼─────────────────────────┐      │
│       │          │                         │                         │      │
│       │          ▼                         ▼                         ▼      │
│       │  ┌─────────────┐          ┌─────────────┐          ┌─────────────┐ │
│       │  │  SPENDING   │          │   BUDGET    │          │    GROUP    │ │
│       │  │  INSIGHTS   │          │  TRACKING   │          │  ANALYTICS  │ │
│       │  └─────────────┘          └─────────────┘          └─────────────┘ │
│       │                                                                      │
│       │  ANALYTICS TYPES:                                                    │
│       │  ┌────────────────────────────────────────────────────────────────┐ │
│       │  │ • Category-wise spending      • Monthly/Weekly trends         │ │
│       │  │ • Budget utilization          • Peer comparisons              │ │
│       │  │ • Top merchants               • Savings opportunities         │ │
│       │  │ • Recurring expense detection • Spending predictions          │ │
│       │  └────────────────────────────────────────────────────────────────┘ │
│       │                                                                      │
└───────┴──────────────────────────────────────────────────────────────────────┘
```

### Data Models

```
SpendingAggregate {
  id: UUID (PK)
  user_id: UUID (FK → User)
  period_type: Enum [daily, weekly, monthly, yearly]
  period_start: Date
  period_end: Date
  category_id: UUID? (FK → Category)
  total_amount: Decimal(12,2)
  transaction_count: Integer
  avg_transaction: Decimal(12,2)
  created_at: Timestamp
}

BudgetAlert {
  id: UUID (PK)
  budget_id: UUID (FK → Budget)
  threshold_reached: Integer
  amount_spent: Decimal(12,2)
  notified_at: Timestamp
  created_at: Timestamp
}

Insight {
  id: UUID (PK)
  user_id: UUID (FK → User)
  type: Enum [spending_spike, savings_opportunity, recurring_detected, budget_warning]
  title: String
  description: String
  data: JSON
  is_read: Boolean
  created_at: Timestamp
}

GroupAnalytics {
  id: UUID (PK)
  group_id: UUID (FK → ExpenseGroup)
  period_start: Date
  period_end: Date
  total_expenses: Decimal(12,2)
  expense_count: Integer
  top_category: UUID? (FK → Category)
  top_spender_id: UUID? (FK → User)
  avg_per_member: Decimal(12,2)
  created_at: Timestamp
}
```

### API Endpoints

| Endpoint | Method | Description |
|----------|--------|-------------|
| `/analytics/spending` | GET | Spending breakdown |
| `/analytics/trends` | GET | Spending trends over time |
| `/analytics/categories` | GET | Category-wise analysis |
| `/analytics/budgets` | GET | Budget utilization |
| `/analytics/insights` | GET | Personalized insights |
| `/analytics/groups/{id}` | GET | Group analytics |
| `/analytics/compare` | GET | Period comparison |
| `/analytics/forecast` | GET | Spending predictions |

### Analytics Calculations

```
Spending by Category:
  SELECT category_id, SUM(amount), COUNT(*)
  FROM expenses
  WHERE user_id = ? AND date BETWEEN ? AND ?
  GROUP BY category_id
  ORDER BY SUM(amount) DESC

Budget Utilization:
  spent_percentage = (current_spending / budget_amount) * 100
  remaining_days = budget_period_end - today
  daily_safe_spending = (budget_amount - current_spending) / remaining_days

Trend Analysis:
  - Calculate moving averages (7-day, 30-day)
  - Year-over-year comparison
  - Seasonal pattern detection
```

---

## 🔧 Technology Recommendations

### Backend Stack

| Component | Recommendation | Rationale |
|-----------|----------------|-----------|
| **Runtime** | Node.js / Go | Async performance |
| **Framework** | NestJS / Fiber | Enterprise patterns |
| **Database** | PostgreSQL | ACID, JSON support |
| **Cache** | Redis | Sessions, rate limiting |
| **Queue** | Bull / RabbitMQ | Async processing |
| **Search** | Elasticsearch | Transaction search |

### Security Layers

```
┌─────────────────────────────────────────────────────────────────┐
│                      SECURITY ARCHITECTURE                       │
├─────────────────────────────────────────────────────────────────┤
│                                                                  │
│  Layer 1: Network                                                │
│  • WAF (Web Application Firewall)                               │
│  • DDoS Protection                                               │
│  • TLS 1.3 everywhere                                            │
│                                                                  │
│  Layer 2: Application                                            │
│  • JWT with short expiry                                         │
│  • MPIN for transactions                                         │
│  • Rate limiting per user/IP                                     │
│  • Input validation (Zod schemas)                                │
│                                                                  │
│  Layer 3: Data                                                   │
│  • Encryption at rest (AES-256)                                  │
│  • Field-level encryption for sensitive data                     │
│  • Database access control                                       │
│                                                                  │
│  Layer 4: Audit                                                  │
│  • Comprehensive logging                                         │
│  • Transaction audit trails                                      │
│  • Anomaly detection                                             │
│                                                                  │
└─────────────────────────────────────────────────────────────────┘
```

---

## 📂 Recommended Project Structure

```
src/
├── backend/
│   ├── auth/
│   │   ├── controllers/
│   │   ├── services/
│   │   ├── models/
│   │   └── middleware/
│   │
│   ├── payments/
│   │   ├── controllers/
│   │   ├── services/
│   │   ├── models/
│   │   └── providers/       # UPI gateway integrations
│   │
│   ├── expenses/
│   │   ├── controllers/
│   │   ├── services/
│   │   ├── models/
│   │   └── processors/      # OCR, voice processing
│   │
│   ├── groups/
│   │   ├── controllers/
│   │   ├── services/
│   │   ├── models/
│   │   └── calculators/     # Balance calculation
│   │
│   ├── analytics/
│   │   ├── controllers/
│   │   ├── services/
│   │   ├── models/
│   │   └── aggregators/     # Data aggregation jobs
│   │
│   ├── common/
│   │   ├── config/
│   │   ├── database/
│   │   ├── middleware/
│   │   ├── utils/
│   │   └── types/
│   │
│   └── integrations/
│       ├── upi-gateway/
│       ├── sms-provider/
│       └── push-notifications/
│
├── docs/
│   ├── ARCHITECTURE.md
│   ├── BACKEND_DESIGN.md
│   └── API_REFERENCE.md
│
└── scripts/
    ├── migrations/
    └── seeds/
```

---

## 📋 Next Steps

1. **Choose Backend Framework** - NestJS (TypeScript) or Go based on team expertise
2. **Database Schema Design** - Detailed ERD with relationships
3. **API Specification** - OpenAPI/Swagger documentation
4. **UPI Integration Research** - Understand NPCI requirements
5. **Security Audit Planning** - PCI-DSS compliance for payments
6. **Infrastructure Planning** - Cloud architecture (AWS/GCP/Azure)

---

*Document Version: 1.0*  
*Created: 2026-02-01*
