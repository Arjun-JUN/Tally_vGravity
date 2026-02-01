// API Route: GET group balances
import { NextRequest, NextResponse } from 'next/server';
import { supabase } from '@/lib/supabase/client';
import { calculateMemberBalances, simplifyDebts } from '@/lib/services/expense.service';
import type { ExpenseGroup, GroupExpense, GroupMember } from '@/lib/store';

export async function GET(
    request: NextRequest,
    { params }: { params: Promise<{ groupId: string }> }
) {
    const { groupId } = await params;
    const group_id = parseInt(groupId);

    if (isNaN(group_id)) {
        return NextResponse.json({ success: false, error: 'Invalid group ID' }, { status: 400 });
    }

    try {
        // Fetch group details
        const { data: groupData, error: groupError } = await supabase
            .from('groups')
            .select('*')
            .eq('id', group_id)
            .single();

        if (groupError || !groupData) {
            return NextResponse.json({ success: false, error: 'Group not found' }, { status: 404 });
        }

        // Fetch group members
        const { data: userGroups, error: membersError } = await supabase
            .from('user_groups')
            .select('user_id, users(name)')
            .eq('group_id', group_id);

        if (membersError) throw membersError;

        const members: GroupMember[] = userGroups.map((ug: any) => ({
            id: ug.user_id.toString(),
            name: ug.users.name,
        }));

        // Fetch group expenses
        const { data: expensesData, error: expensesError } = await supabase
            .from('Expenses')
            .select('*')
            .eq('group_id', group_id);

        if (expensesError) throw expensesError;

        const expenses: GroupExpense[] = (expensesData || []).map(exp => ({
            id: exp.id.toString(),
            description: exp.item,
            amount: exp.amount,
            paidBy: exp.paid_by.toString(),
            // In the new schema, we should ideally have a splits table, 
            // but for now we look at the split_data JSON or fallback to all members
            splitAmong: exp.split_data ? Object.keys(exp.split_data as object) : members.map(m => m.id),
            date: exp.created_at,
            category: exp.category || 'other',
        }));

        // Construct a mock ExpenseGroup for the service logic
        const mockGroup: ExpenseGroup = {
            id: group_id.toString(),
            name: groupData.name,
            members,
            expenses,
            createdAt: groupData.created_at,
        };

        // Calculate member balances
        const balances = calculateMemberBalances(mockGroup);

        // Get simplified debts
        const simplifiedDebts = simplifyDebts(mockGroup, balances);

        return NextResponse.json({
            success: true,
            data: {
                groupId,
                groupName: groupData.name,
                balances,
                simplifiedDebts,
                suggestions: {
                    totalTransactions: simplifiedDebts.length,
                    originalTransactions: members.length * (members.length - 1) / 2, // approximation
                    savings: Math.max(0, (members.length * (members.length - 1) / 2) - simplifiedDebts.length),
                },
            },
        });
    } catch (error) {
        console.error('API Error:', error);
        return NextResponse.json(
            { success: false, error: 'Failed to calculate balances' },
            { status: 500 }
        );
    }
}
