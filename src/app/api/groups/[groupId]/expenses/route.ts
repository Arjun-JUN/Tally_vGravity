// API Route: GET & POST group expenses
import { NextRequest, NextResponse } from 'next/server';
import { generateId } from '@/lib/store';
import type { CreateExpenseDTO } from '@/lib/types/expense-splitting';

// In-memory store for demo (would be database in production)
let expenses: Record<string, unknown[]> = {};

export async function GET(
    request: NextRequest,
    { params }: { params: Promise<{ groupId: string }> }
) {
    const { groupId } = await params;

    const groupExpenses = expenses[groupId] || [];

    return NextResponse.json({
        success: true,
        data: groupExpenses,
        count: groupExpenses.length,
    });
}

export async function POST(
    request: NextRequest,
    { params }: { params: Promise<{ groupId: string }> }
) {
    try {
        const { groupId } = await params;
        const body: CreateExpenseDTO = await request.json();

        // Validate required fields
        if (!body.description || !body.amount || !body.paidBy) {
            return NextResponse.json(
                { success: false, error: 'Missing required fields: description, amount, paidBy' },
                { status: 400 }
            );
        }

        const expense = {
            id: generateId(),
            groupId,
            description: body.description,
            amount: body.amount,
            category: body.category || 'other',
            paidBy: body.paidBy,
            splitAmong: body.splits?.map(s => s.memberId) || [body.paidBy],
            splitType: body.splitType || 'equal',
            date: new Date().toISOString().split('T')[0],
            createdAt: new Date().toISOString(),
        };

        // Store expense
        if (!expenses[groupId]) {
            expenses[groupId] = [];
        }
        expenses[groupId].push(expense);

        return NextResponse.json({
            success: true,
            data: expense,
        }, { status: 201 });
    } catch (error) {
        return NextResponse.json(
            { success: false, error: 'Invalid request body' },
            { status: 400 }
        );
    }
}
