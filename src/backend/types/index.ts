// Backend shared types
// These types are used across API routes and can be imported by frontend

export interface User {
    id: string
    name: string
    email: string
    phone: string
    avatar?: string
    createdAt: string
    updatedAt: string
}

export interface Transaction {
    id: string
    userId: string
    type: "credit" | "debit"
    amount: number
    description: string
    category: string
    date: string
    metadata?: Record<string, unknown>
    createdAt: string
    updatedAt: string
}

export interface Group {
    id: string
    name: string
    description?: string
    members: GroupMember[]
    expenses: GroupExpense[]
    createdBy: string
    createdAt: string
    updatedAt: string
}

export interface GroupMember {
    id: string
    name: string
    email?: string
    phone?: string
    avatar?: string
    isCurrentUser?: boolean
}

export interface GroupExpense {
    id: string
    groupId: string
    description: string
    amount: number
    category: string
    paidBy: string
    splitAmong: string[]
    date: string
    createdAt: string
}

export interface Balance {
    memberId: string
    memberName: string
    amount: number // positive = owed to them, negative = they owe
}

export interface Settlement {
    from: string
    to: string
    amount: number
}

// API Response types
export interface ApiResponse<T> {
    success: boolean
    data?: T
    error?: string
    message?: string
}

export interface PaginatedResponse<T> {
    success: boolean
    data: T[]
    pagination: {
        page: number
        limit: number
        total: number
        totalPages: number
    }
}

// Request types
export interface LoginRequest {
    phone: string
    password: string
}

export interface RegisterRequest {
    name: string
    email: string
    phone: string
    password: string
}

export interface CreateTransactionRequest {
    type: "credit" | "debit"
    amount: number
    description: string
    category: string
    date?: string
}

export interface CreateGroupRequest {
    name: string
    description?: string
    memberIds: string[]
}

export interface AddExpenseRequest {
    description: string
    amount: number
    category: string
    paidBy: string
    splitAmong: string[]
}

// Analytics types
export interface SpendingAnalytics {
    period: "week" | "month" | "year"
    totalSpending: number
    totalIncome: number
    savings: number
    budgetUsed: number
    categoryBreakdown: CategorySpending[]
}

export interface CategorySpending {
    categoryId: string
    categoryName: string
    amount: number
    percentage: number
}

export interface SpendingTrend {
    date: string
    spending: number
    income: number
}
