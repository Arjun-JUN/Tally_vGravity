// Types
export interface Transaction {
    id: string
    type: 'credit' | 'debit'
    amount: number
    description: string
    category: string
    upiId?: string
    date: string
    groupId?: string
}

export interface Contact {
    id: string
    name: string
    upiId: string
    avatar?: string
}

export interface ExpenseGroup {
    id: string
    name: string
    members: GroupMember[]
    expenses: GroupExpense[]
    createdAt: string
}

export interface GroupMember {
    id: string
    name: string
    avatar?: string
}

export interface GroupExpense {
    id: string
    description: string
    amount: number
    paidBy: string
    splitAmong: string[]
    date: string
    category: string
}

export interface Balance {
    memberId: string
    memberName: string
    amount: number // positive = they owe you, negative = you owe them
}

export interface UserProfile {
    name: string
    upiId: string
    balance: number
    monthlyBudget: number
}

// Categories
export const CATEGORIES = [
    { id: 'food', name: 'Food & Dining', icon: 'utensils', color: 'chart-1' },
    { id: 'transport', name: 'Transport', icon: 'car', color: 'chart-2' },
    { id: 'shopping', name: 'Shopping', icon: 'shopping-bag', color: 'chart-3' },
    { id: 'bills', name: 'Bills & Utilities', icon: 'receipt', color: 'chart-4' },
    { id: 'entertainment', name: 'Entertainment', icon: 'film', color: 'chart-5' },
    { id: 'health', name: 'Health', icon: 'heart', color: 'success' },
    { id: 'transfer', name: 'Transfer', icon: 'arrow-right-left', color: 'primary' },
    { id: 'other', name: 'Other', icon: 'more-horizontal', color: 'muted-foreground' },
] as const

// Sample data removed - app now uses Supabase
export const SAMPLE_USER: UserProfile = {
    name: 'Authenticated User',
    upiId: 'user@payflow',
    balance: 0,
    monthlyBudget: 50000,
}

// Keeping empty arrays for backward compatibility where needed during transition
export const SAMPLE_CONTACTS: Contact[] = []
export const SAMPLE_TRANSACTIONS: Transaction[] = []
export const SAMPLE_GROUPS: ExpenseGroup[] = []

// Utility functions
export function formatCurrency(amount: number): string {
    return new Intl.NumberFormat('en-IN', {
        style: 'currency',
        currency: 'INR',
        minimumFractionDigits: 0,
        maximumFractionDigits: 0,
    }).format(amount)
}

export function formatDate(dateString: string): string {
    if (!dateString) return 'Today'
    const date = new Date(dateString)
    const now = new Date()
    const diffDays = Math.floor((now.getTime() - date.getTime()) / (1000 * 60 * 60 * 24))

    if (diffDays === 0) return 'Today'
    if (diffDays === 1) return 'Yesterday'
    if (diffDays < 7) return `${diffDays} days ago`

    return date.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })
}

export function calculateGroupBalances(group: ExpenseGroup): Balance[] {
    const balances: Record<string, number> = {}

    // Initialize balances for all members
    group.members.forEach(member => {
        balances[member.id] = 0
    })

    // Calculate how much each person paid vs their share
    group.expenses.forEach(expense => {
        const splitCount = expense.splitAmong.length || 1
        const splitAmount = expense.amount / splitCount

        // Person who paid gets credit
        if (balances[expense.paidBy] !== undefined) {
            balances[expense.paidBy] += expense.amount
        }

        // Everyone who was part of split gets debited
        expense.splitAmong.forEach(memberId => {
            if (balances[memberId] !== undefined) {
                balances[memberId] -= splitAmount
            }
        })
    })

    // Convert to Balance array (from "self" perspective, assuming "self" is not included in return)
    // This logic depends on who is calling it.
    return group.members
        .map(member => ({
            memberId: member.id,
            memberName: member.name,
            amount: balances[member.id],
        }))
}

export function getCategoryById(id: string) {
    return CATEGORIES.find(c => c.id === id) || CATEGORIES[CATEGORIES.length - 1]
}

export function generateId(): string {
    return Math.random().toString(36).substring(2, 9)
}

export function getSpendingByCategory(transactions: Transaction[]) {
    const spending: Record<string, number> = {}

    transactions
        .filter(t => t.type === 'debit')
        .forEach(t => {
            spending[t.category] = (spending[t.category] || 0) + t.amount
        })

    return Object.entries(spending).map(([category, amount]) => ({
        category,
        amount,
        ...getCategoryById(category),
    }))
}

export function getMonthlySpending(transactions: Transaction[]) {
    const now = new Date()
    const currentMonth = now.getMonth()
    const currentYear = now.getFullYear()

    return transactions
        .filter(t => {
            const date = new Date(t.date)
            return t.type === 'debit' && date.getMonth() === currentMonth && date.getFullYear() === currentYear
        })
        .reduce((sum, t) => sum + t.amount, 0)
}
