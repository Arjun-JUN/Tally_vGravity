// Validation utilities
// Use Zod or similar for runtime validation in production

import type {
    LoginRequest,
    RegisterRequest,
    CreateTransactionRequest,
    CreateGroupRequest,
    AddExpenseRequest
} from "../types"

export function validateLoginRequest(data: unknown): {
    valid: boolean
    data?: LoginRequest
    errors?: string[]
} {
    const errors: string[] = []
    const input = data as Record<string, unknown>

    if (!input.phone || typeof input.phone !== "string") {
        errors.push("Phone number is required")
    }
    if (!input.password || typeof input.password !== "string") {
        errors.push("Password is required")
    }

    if (errors.length > 0) {
        return { valid: false, errors }
    }

    return {
        valid: true,
        data: {
            phone: input.phone as string,
            password: input.password as string,
        },
    }
}

export function validateRegisterRequest(data: unknown): {
    valid: boolean
    data?: RegisterRequest
    errors?: string[]
} {
    const errors: string[] = []
    const input = data as Record<string, unknown>

    if (!input.name || typeof input.name !== "string") {
        errors.push("Name is required")
    }
    if (!input.email || typeof input.email !== "string") {
        errors.push("Email is required")
    } else if (!isValidEmail(input.email as string)) {
        errors.push("Invalid email format")
    }
    if (!input.phone || typeof input.phone !== "string") {
        errors.push("Phone number is required")
    }
    if (!input.password || typeof input.password !== "string") {
        errors.push("Password is required")
    } else if ((input.password as string).length < 8) {
        errors.push("Password must be at least 8 characters")
    }

    if (errors.length > 0) {
        return { valid: false, errors }
    }

    return {
        valid: true,
        data: {
            name: input.name as string,
            email: input.email as string,
            phone: input.phone as string,
            password: input.password as string,
        },
    }
}

export function validateCreateTransactionRequest(data: unknown): {
    valid: boolean
    data?: CreateTransactionRequest
    errors?: string[]
} {
    const errors: string[] = []
    const input = data as Record<string, unknown>

    if (!input.type || !["credit", "debit"].includes(input.type as string)) {
        errors.push("Type must be 'credit' or 'debit'")
    }
    if (!input.amount || typeof input.amount !== "number" || input.amount <= 0) {
        errors.push("Amount must be a positive number")
    }
    if (!input.description || typeof input.description !== "string") {
        errors.push("Description is required")
    }
    if (!input.category || typeof input.category !== "string") {
        errors.push("Category is required")
    }

    if (errors.length > 0) {
        return { valid: false, errors }
    }

    return {
        valid: true,
        data: {
            type: input.type as "credit" | "debit",
            amount: input.amount as number,
            description: input.description as string,
            category: input.category as string,
            date: input.date as string | undefined,
        },
    }
}

export function validateCreateGroupRequest(data: unknown): {
    valid: boolean
    data?: CreateGroupRequest
    errors?: string[]
} {
    const errors: string[] = []
    const input = data as Record<string, unknown>

    if (!input.name || typeof input.name !== "string") {
        errors.push("Group name is required")
    }
    if (!input.memberIds || !Array.isArray(input.memberIds)) {
        errors.push("Member IDs must be an array")
    }

    if (errors.length > 0) {
        return { valid: false, errors }
    }

    return {
        valid: true,
        data: {
            name: input.name as string,
            description: input.description as string | undefined,
            memberIds: input.memberIds as string[],
        },
    }
}

export function validateAddExpenseRequest(data: unknown): {
    valid: boolean
    data?: AddExpenseRequest
    errors?: string[]
} {
    const errors: string[] = []
    const input = data as Record<string, unknown>

    if (!input.description || typeof input.description !== "string") {
        errors.push("Description is required")
    }
    if (!input.amount || typeof input.amount !== "number" || input.amount <= 0) {
        errors.push("Amount must be a positive number")
    }
    if (!input.category || typeof input.category !== "string") {
        errors.push("Category is required")
    }
    if (!input.paidBy || typeof input.paidBy !== "string") {
        errors.push("Paid by is required")
    }
    if (!input.splitAmong || !Array.isArray(input.splitAmong)) {
        errors.push("Split among must be an array")
    }

    if (errors.length > 0) {
        return { valid: false, errors }
    }

    return {
        valid: true,
        data: {
            description: input.description as string,
            amount: input.amount as number,
            category: input.category as string,
            paidBy: input.paidBy as string,
            splitAmong: input.splitAmong as string[],
        },
    }
}

// Helper functions
function isValidEmail(email: string): boolean {
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
    return emailRegex.test(email)
}
