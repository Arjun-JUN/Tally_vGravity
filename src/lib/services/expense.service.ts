// Expense Service
// Handles expense CRUD operations and split calculations

import { generateId } from '@/lib/store';
import type {
    CreateExpenseDTO,
    UpdateExpenseDTO,
    MemberBalance,
    SimplifiedDebt,
    SettlementSuggestion,
} from '@/lib/types/expense-splitting';

// Re-export types from store for compatibility
import type { ExpenseGroup, GroupExpense, GroupMember, Balance } from '@/lib/store';

export interface ExpenseServiceResult<T> {
    success: boolean;
    data?: T;
    error?: string;
}

// ============================================
// Expense CRUD Operations
// ============================================

export function createExpense(
    group: ExpenseGroup,
    dto: CreateExpenseDTO
): ExpenseServiceResult<GroupExpense> {
    try {
        const expense: GroupExpense = {
            id: generateId(),
            description: dto.description,
            amount: dto.amount,
            category: dto.category,
            paidBy: dto.paidBy,
            splitAmong: dto.splits.map(s => s.memberId),
            date: new Date().toISOString().split('T')[0],
        };

        return { success: true, data: expense };
    } catch (error) {
        return { success: false, error: String(error) };
    }
}

export function updateExpense(
    expense: GroupExpense,
    dto: UpdateExpenseDTO
): ExpenseServiceResult<GroupExpense> {
    try {
        const updated: GroupExpense = {
            ...expense,
            ...(dto.description && { description: dto.description }),
            ...(dto.amount !== undefined && { amount: dto.amount }),
            ...(dto.category && { category: dto.category }),
            ...(dto.paidBy && { paidBy: dto.paidBy }),
            ...(dto.splits && { splitAmong: dto.splits.map(s => s.memberId) }),
        };

        return { success: true, data: updated };
    } catch (error) {
        return { success: false, error: String(error) };
    }
}

// ============================================
// Balance Calculations
// ============================================

/**
 * Calculate detailed balances for each member in a group
 */
export function calculateMemberBalances(group: ExpenseGroup): MemberBalance[] {
    const balances: Record<string, MemberBalance> = {};

    // Initialize balances for all members
    group.members.forEach(member => {
        balances[member.id] = {
            memberId: member.id,
            memberName: member.name,
            totalPaid: 0,
            totalOwed: 0,
            netBalance: 0,
        };
    });

    // Process each expense
    group.expenses.forEach(expense => {
        const splitAmount = expense.amount / expense.splitAmong.length;

        // Track what the payer paid
        if (balances[expense.paidBy]) {
            balances[expense.paidBy].totalPaid += expense.amount;
        }

        // Track what each participant owes
        expense.splitAmong.forEach(memberId => {
            if (balances[memberId]) {
                balances[memberId].totalOwed += splitAmount;
            }
        });
    });

    // Calculate net balances
    Object.values(balances).forEach(balance => {
        balance.netBalance = balance.totalPaid - balance.totalOwed;
    });

    return Object.values(balances);
}

/**
 * Simplify debts to minimize the number of transactions needed
 * Uses a greedy algorithm to match creditors with debtors
 */
export function simplifyDebts(
    group: ExpenseGroup,
    balances: MemberBalance[]
): SimplifiedDebt[] {
    // Separate creditors (positive balance) and debtors (negative balance)
    const creditors = balances
        .filter(b => b.netBalance > 0.01) // Small threshold to avoid floating point issues
        .map(b => ({ id: b.memberId, name: b.memberName, amount: b.netBalance }))
        .sort((a, b) => b.amount - a.amount); // Descending order

    const debtors = balances
        .filter(b => b.netBalance < -0.01)
        .map(b => ({ id: b.memberId, name: b.memberName, amount: Math.abs(b.netBalance) }))
        .sort((a, b) => b.amount - a.amount); // Descending order

    const debts: SimplifiedDebt[] = [];

    // Greedy matching: match largest creditor with largest debtor
    let i = 0;
    let j = 0;

    while (i < creditors.length && j < debtors.length) {
        const creditor = creditors[i];
        const debtor = debtors[j];
        const settlementAmount = Math.min(creditor.amount, debtor.amount);

        if (settlementAmount > 0.01) {
            debts.push({
                from: debtor.id,
                fromName: debtor.name,
                to: creditor.id,
                toName: creditor.name,
                amount: Math.round(settlementAmount * 100) / 100, // Round to 2 decimals
            });
        }

        creditor.amount -= settlementAmount;
        debtor.amount -= settlementAmount;

        if (creditor.amount < 0.01) i++;
        if (debtor.amount < 0.01) j++;
    }

    return debts;
}

/**
 * Get settlement suggestions with comparison to naive approach
 */
export function getSettlementSuggestions(group: ExpenseGroup): SettlementSuggestion {
    const balances = calculateMemberBalances(group);
    const simplifiedDebts = simplifyDebts(group, balances);

    // Calculate how many transactions would be needed without simplification
    // (naive approach: every debtor pays every creditor separately)
    const creditorCount = balances.filter(b => b.netBalance > 0.01).length;
    const debtorCount = balances.filter(b => b.netBalance < -0.01).length;
    const originalTransactions = creditorCount * debtorCount;

    return {
        debts: simplifiedDebts,
        totalTransactions: simplifiedDebts.length,
        originalTransactions,
    };
}

// ============================================
// Split Calculation Helpers
// ============================================

/**
 * Calculate equal split among members
 */
export function calculateEqualSplit(
    amount: number,
    memberIds: string[]
): Record<string, number> {
    const perPerson = amount / memberIds.length;
    const rounded = Math.floor(perPerson * 100) / 100;
    const remainder = amount - rounded * memberIds.length;

    const splits: Record<string, number> = {};
    memberIds.forEach((id, index) => {
        // Give the remainder to the first person
        splits[id] = rounded + (index === 0 ? remainder : 0);
    });

    return splits;
}

/**
 * Calculate percentage-based split
 */
export function calculatePercentageSplit(
    amount: number,
    percentages: Record<string, number>
): Record<string, number> {
    const splits: Record<string, number> = {};
    const total = Object.values(percentages).reduce((sum, p) => sum + p, 0);

    if (Math.abs(total - 100) > 0.01) {
        throw new Error('Percentages must sum to 100');
    }

    Object.entries(percentages).forEach(([memberId, percentage]) => {
        splits[memberId] = Math.round((amount * percentage) / 100 * 100) / 100;
    });

    return splits;
}

/**
 * Calculate item-based split (each member pays for their assigned items)
 */
export function calculateItemBasedSplit(
    items: Array<{ id: string; price: number; assignedTo: string[] }>
): Record<string, number> {
    const splits: Record<string, number> = {};

    items.forEach(item => {
        if (item.assignedTo.length === 0) return;

        const perPerson = item.price / item.assignedTo.length;
        item.assignedTo.forEach(memberId => {
            splits[memberId] = (splits[memberId] || 0) + perPerson;
        });
    });

    // Round all values
    Object.keys(splits).forEach(key => {
        splits[key] = Math.round(splits[key] * 100) / 100;
    });

    return splits;
}

// ============================================
// Validation
// ============================================

export function validateExpense(dto: CreateExpenseDTO, groupMembers: string[]): string[] {
    const errors: string[] = [];

    if (!dto.description || dto.description.trim().length === 0) {
        errors.push('Description is required');
    }

    if (dto.amount <= 0) {
        errors.push('Amount must be greater than 0');
    }

    if (!dto.paidBy) {
        errors.push('Payer is required');
    } else if (!groupMembers.includes(dto.paidBy)) {
        errors.push('Payer must be a group member');
    }

    if (!dto.splits || dto.splits.length === 0) {
        errors.push('At least one split participant is required');
    } else {
        const invalidMembers = dto.splits.filter(s => !groupMembers.includes(s.memberId));
        if (invalidMembers.length > 0) {
            errors.push('All split participants must be group members');
        }
    }

    return errors;
}
