# Backend API Structure

This directory contains the backend API routes and utilities for the Tally expense application.

## Structure

```
backend/
├── api/
│   ├── auth/          # Authentication endpoints
│   ├── users/         # User management
│   ├── transactions/  # Transaction operations
│   ├── groups/        # Group expense management
│   └── analytics/     # Analytics data endpoints
├── lib/
│   ├── db.ts          # Database connection and utilities
│   ├── auth.ts        # Authentication utilities
│   └── validation.ts  # Request validation schemas
└── types/
    └── index.ts       # Shared TypeScript types
```

## API Routes

### Authentication
- `POST /api/auth/login` - User login
- `POST /api/auth/register` - User registration
- `POST /api/auth/logout` - User logout
- `GET /api/auth/session` - Get current session

### Users
- `GET /api/users/me` - Get current user profile
- `PUT /api/users/me` - Update user profile
- `GET /api/users/contacts` - Get user's contacts

### Transactions
- `GET /api/transactions` - List transactions
- `POST /api/transactions` - Create transaction
- `GET /api/transactions/:id` - Get transaction details
- `PUT /api/transactions/:id` - Update transaction
- `DELETE /api/transactions/:id` - Delete transaction

### Groups
- `GET /api/groups` - List user's groups
- `POST /api/groups` - Create group
- `GET /api/groups/:id` - Get group details
- `PUT /api/groups/:id` - Update group
- `DELETE /api/groups/:id` - Delete group
- `POST /api/groups/:id/expenses` - Add expense to group
- `GET /api/groups/:id/balances` - Get group balances

### Analytics
- `GET /api/analytics/spending` - Get spending analytics
- `GET /api/analytics/categories` - Get category breakdown
- `GET /api/analytics/trends` - Get spending trends

## Implementation Notes

- All API routes are currently simulated with mock data
- Replace with actual database operations when implementing backend
- Authentication uses placeholder logic - implement with your auth provider
