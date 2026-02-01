// Supabase Service Layer
// Database operations for users, groups, and expenses

import { supabase, isSupabaseConfigured } from './client'
import type { User, Group, Expense, InsertUser, InsertGroup, InsertExpense } from './database.types'

// ============================================
// Users
// ============================================

export async function getUsers(): Promise<User[]> {
    if (!isSupabaseConfigured) {
        return [
            { id: 1, name: "Arjun", email: "arjun@example.com", phone_no: "9876543210", created_at: new Date().toISOString() },
            { id: 2, name: "John Doe", email: "john@example.com", phone_no: "1234567890", created_at: new Date().toISOString() },
            { id: 3, name: "Jane Smith", email: "jane@example.com", phone_no: "0987654321", created_at: new Date().toISOString() },
        ]
    }

    const { data, error } = await supabase
        .from('users')
        .select('*')
        .order('created_at', { ascending: false })

    if (error) {
        console.error('Error fetching users:', error)
        return []
    }

    return data || []
}

export async function searchUsers(query: string): Promise<User[]> {
    if (!isSupabaseConfigured || !query) {
        if (!query) return []
        const mockUsers = [
            { id: 1, name: "Arjun", email: "arjun@example.com", phone_no: "9876543210", created_at: new Date().toISOString() },
            { id: 2, name: "John Doe", email: "john@example.com", phone_no: "1234567890", created_at: new Date().toISOString() },
            { id: 3, name: "Jane Smith", email: "jane@example.com", phone_no: "0987654321", created_at: new Date().toISOString() },
        ]
        return mockUsers.filter(u =>
            u.name.toLowerCase().includes(query.toLowerCase()) ||
            u.email.toLowerCase().includes(query.toLowerCase())
        )
    }

    const { data, error } = await supabase
        .from('users')
        .select('*')
        .or(`name.ilike.%${query}%,phone_no.ilike.%${query}%,email.ilike.%${query}%`)
        .limit(10)

    if (error) {
        console.error('Error searching users:', error)
        return []
    }

    return data || []
}

export async function getInteractedUsers(userId: number): Promise<User[]> {
    if (!isSupabaseConfigured) return []

    try {
        // 1. Get IDs of people in the same groups
        const { data: userGroups } = await supabase
            .from('user_groups')
            .select('group_id')
            .eq('user_id', userId)

        const groupIds = (userGroups || []).map(ug => ug.group_id)

        let sameGroupUserIds: number[] = []
        if (groupIds.length > 0) {
            const { data: othersInGroups } = await supabase
                .from('user_groups')
                .select('user_id')
                .in('group_id', groupIds)
                .neq('user_id', userId)

            sameGroupUserIds = (othersInGroups || []).map(ug => ug.user_id)
        }

        // 2. Get IDs of people from shared expenses
        const { data: expenses } = await supabase
            .from('Expenses')
            .select('owed_to, owed_by')
            .or(`owed_to.eq.${userId},owed_by.eq.${userId}`)

        const expenseUserIds: number[] = []
        expenses?.forEach(e => {
            if (e.owed_to !== userId) expenseUserIds.push(e.owed_to)
            if (e.owed_by !== userId) expenseUserIds.push(e.owed_by)
        })

        // Combine and unique
        const allInteractedIds = Array.from(new Set([...sameGroupUserIds, ...expenseUserIds]))

        if (allInteractedIds.length === 0) return []

        // Fetch user objects
        const { data: users, error } = await supabase
            .from('users')
            .select('*')
            .in('id', allInteractedIds)
            .order('name')

        if (error) throw error
        return users || []

    } catch (error) {
        console.error('Error getting interacted users:', error)
        return []
    }
}

export async function getUserById(id: number): Promise<User | null> {
    if (!isSupabaseConfigured) return null

    const { data, error } = await supabase
        .from('users')
        .select('*')
        .eq('id', id)
        .single()

    if (error) {
        console.error('Error fetching user:', error)
        return null
    }

    return data
}

export async function createUser(user: InsertUser): Promise<User | null> {
    if (!isSupabaseConfigured) return null

    const { data, error } = await supabase
        .from('users')
        .insert(user)
        .select()
        .single()

    if (error) {
        console.error('Error creating user:', error)
        return null
    }

    return data
}

// ============================================
// Groups
// ============================================

export async function getGroups(): Promise<Group[]> {
    if (!isSupabaseConfigured) {
        const mockGroups = localStorage.getItem('mock_groups')
        return mockGroups ? JSON.parse(mockGroups) : []
    }

    const { data, error } = await supabase
        .from('groups')
        .select('*')

    if (error) {
        console.error('Error fetching groups:', error)
        return []
    }

    return data || []
}

export async function getUserGroups(userId: number): Promise<Group[]> {
    if (!isSupabaseConfigured) return []

    const { data, error } = await supabase
        .from('user_groups')
        .select('group_id')
        .eq('user_id', userId)

    if (error || !data) return []

    const groupIds = data.map(ug => ug.group_id)

    const { data: groups, error: groupsError } = await supabase
        .from('groups')
        .select('*')
        .in('id', groupIds)

    if (groupsError) {
        console.error('Error fetching user groups:', groupsError)
        return []
    }

    return groups || []
}

export async function createGroup(group: InsertGroup): Promise<Group | null> {
    if (!isSupabaseConfigured) {
        const mockGroups = await getGroups()
        const newGroup = {
            id: Math.floor(Math.random() * 1000) + 1,
            user_ids: group.user_ids,
            user_balances: group.user_balances || {},
        } as Group
        localStorage.setItem('mock_groups', JSON.stringify([...mockGroups, newGroup]))
        return newGroup
    }

    const { data, error } = await supabase
        .from('groups')
        .insert(group)
        .select()
        .single()

    if (error) {
        console.error('Error creating group:', error)
        return null
    }

    return data
}

export async function updateGroupBalances(
    groupId: number,
    balances: Record<string, number>
): Promise<boolean> {
    if (!isSupabaseConfigured) return false

    const { error } = await supabase
        .from('groups')
        .update({ user_balances: balances })
        .eq('id', groupId)

    if (error) {
        console.error('Error updating group balances:', error)
        return false
    }

    return true
}

export async function addMembersToGroup(
    groupId: number,
    newUserIds: number[]
): Promise<boolean> {
    if (!isSupabaseConfigured) return false

    try {
        // 1. Get current member list
        const { data: group, error: fetchError } = await supabase
            .from('groups')
            .select('user_ids')
            .eq('id', groupId)
            .single()

        if (fetchError || !group) throw fetchError

        const currentIds = Array.isArray(group.user_ids) ? (group.user_ids as number[]) : []

        // Filter out those who are already in
        const trulyNewIds = newUserIds.filter(id => !currentIds.includes(id))
        if (trulyNewIds.length === 0) return true

        const updatedIds = [...currentIds, ...trulyNewIds]

        // 2. Update groups table
        const { error: updateError } = await supabase
            .from('groups')
            .update({ user_ids: updatedIds })
            .eq('id', groupId)

        if (updateError) throw updateError

        // 3. Insert into user_groups junction table
        const junctionInserts = trulyNewIds.map(uid => ({
            user_id: uid,
            group_id: groupId
        }))

        const { error: junctionError } = await supabase
            .from('user_groups')
            .insert(junctionInserts)

        if (junctionError) throw junctionError

        return true
    } catch (error) {
        console.error('Error adding members to group:', error)
        return false
    }
}

// ============================================
// Expenses
// ============================================

export async function getExpenses(groupId?: number): Promise<Expense[]> {
    if (!isSupabaseConfigured) {
        const mockExpenses = localStorage.getItem('mock_expenses')
        const expenses: Expense[] = mockExpenses ? JSON.parse(mockExpenses) : []
        if (groupId) {
            return expenses.filter(e => e.group_id === groupId)
        }
        return expenses
    }

    let query = supabase
        .from('Expenses')
        .select('*')
        .order('created_at', { ascending: false })

    if (groupId) {
        query = query.eq('group_id', groupId)
    }

    const { data, error } = await query

    if (error) {
        console.error('Error fetching expenses:', error)
        return []
    }

    return data || []
}

export async function getUnsettledExpenses(groupId: number): Promise<Expense[]> {
    if (!isSupabaseConfigured) return []

    const { data, error } = await supabase
        .from('Expenses')
        .select('*')
        .eq('group_id', groupId)
        .eq('is_settled', false)
        .order('created_at', { ascending: false })

    if (error) {
        console.error('Error fetching unsettled expenses:', error)
        return []
    }

    return data || []
}

export async function createExpense(expense: InsertExpense): Promise<Expense | null> {
    if (!isSupabaseConfigured) return null

    const { data, error } = await supabase
        .from('Expenses')
        .insert(expense)
        .select()
        .single()

    if (error) {
        console.error('Error creating expense:', error)
        return null
    }

    return data
}

export async function settleExpense(expenseId: number): Promise<boolean> {
    if (!isSupabaseConfigured) return false

    const { error } = await supabase
        .from('Expenses')
        .update({ is_settled: true })
        .eq('id', expenseId)

    if (error) {
        console.error('Error settling expense:', error)
        return false
    }

    return true
}

export async function settleAllExpensesBetweenUsers(
    groupId: number,
    userId1: number,
    userId2: number
): Promise<boolean> {
    if (!isSupabaseConfigured) return false

    // Settle expenses where user1 owes user2
    const { error: error1 } = await supabase
        .from('Expenses')
        .update({ is_settled: true })
        .eq('group_id', groupId)
        .eq('owed_by', userId1)
        .eq('owed_to', userId2)
        .eq('is_settled', false)

    // Settle expenses where user2 owes user1
    const { error: error2 } = await supabase
        .from('Expenses')
        .update({ is_settled: true })
        .eq('group_id', groupId)
        .eq('owed_by', userId2)
        .eq('owed_to', userId1)
        .eq('is_settled', false)

    if (error1 || error2) {
        console.error('Error settling expenses:', error1 || error2)
        return false
    }

    return true
}

// ============================================
// Balance Calculations
// ============================================

export interface UserBalance {
    userId: number
    userName: string
    balance: number // positive = owed to them, negative = they owe
}

export async function calculateGroupBalances(groupId: number): Promise<UserBalance[]> {
    if (!isSupabaseConfigured) return []

    const expenses = await getUnsettledExpenses(groupId)
    const usersMap = new Map<number, { name: string; balance: number }>()

    // Get unique user IDs from expenses
    const userIds = new Set<number>()
    expenses.forEach(e => {
        userIds.add(e.owed_to)
        userIds.add(e.owed_by)
    })

    // Fetch user names
    const { data: users } = await supabase
        .from('users')
        .select('id, name')
        .in('id', Array.from(userIds))

    users?.forEach(u => {
        usersMap.set(u.id, { name: u.name, balance: 0 })
    })

    // Calculate balances
    expenses.forEach(expense => {
        const owedTo = usersMap.get(expense.owed_to)
        const owedBy = usersMap.get(expense.owed_by)

        if (owedTo) owedTo.balance += expense.amount
        if (owedBy) owedBy.balance -= expense.amount
    })

    return Array.from(usersMap.entries()).map(([userId, data]) => ({
        userId,
        userName: data.name,
        balance: data.balance,
    }))
}
