// API Route: Settlements for a group
import { NextRequest, NextResponse } from 'next/server';
import { generateId } from '@/lib/store';
import type { Settlement } from '@/lib/types/expense-splitting';

// In-memory store for demo
let settlements: Record<string, Settlement[]> = {};

export async function GET(
    request: NextRequest,
    { params }: { params: Promise<{ groupId: string }> }
) {
    const { groupId } = await params;

    const groupSettlements = settlements[groupId] || [];

    return NextResponse.json({
        success: true,
        data: groupSettlements,
        count: groupSettlements.length,
    });
}

export async function POST(
    request: NextRequest,
    { params }: { params: Promise<{ groupId: string }> }
) {
    try {
        const { groupId } = await params;
        const body = await request.json();

        // Validate required fields
        if (!body.fromMemberId || !body.toMemberId || !body.amount) {
            return NextResponse.json(
                { success: false, error: 'Missing required fields: fromMemberId, toMemberId, amount' },
                { status: 400 }
            );
        }

        if (body.amount <= 0) {
            return NextResponse.json(
                { success: false, error: 'Amount must be greater than 0' },
                { status: 400 }
            );
        }

        const settlement: Settlement = {
            id: generateId(),
            groupId,
            fromMemberId: body.fromMemberId,
            toMemberId: body.toMemberId,
            amount: body.amount,
            method: body.method || 'upi',
            status: body.status || 'pending',
            note: body.note,
            createdAt: new Date().toISOString(),
        };

        // Store settlement
        if (!settlements[groupId]) {
            settlements[groupId] = [];
        }
        settlements[groupId].push(settlement);

        return NextResponse.json({
            success: true,
            data: settlement,
        }, { status: 201 });
    } catch (error) {
        return NextResponse.json(
            { success: false, error: 'Invalid request body' },
            { status: 400 }
        );
    }
}

// Mark settlement as completed
export async function PATCH(
    request: NextRequest,
    { params }: { params: Promise<{ groupId: string }> }
) {
    try {
        const { groupId } = await params;
        const body = await request.json();

        if (!body.settlementId) {
            return NextResponse.json(
                { success: false, error: 'Missing settlementId' },
                { status: 400 }
            );
        }

        const groupSettlements = settlements[groupId] || [];
        const index = groupSettlements.findIndex(s => s.id === body.settlementId);

        if (index === -1) {
            return NextResponse.json(
                { success: false, error: 'Settlement not found' },
                { status: 404 }
            );
        }

        // Update settlement
        groupSettlements[index] = {
            ...groupSettlements[index],
            status: 'completed',
            completedAt: new Date().toISOString(),
            transactionId: body.transactionId,
        };

        settlements[groupId] = groupSettlements;

        return NextResponse.json({
            success: true,
            data: groupSettlements[index],
        });
    } catch (error) {
        return NextResponse.json(
            { success: false, error: 'Invalid request body' },
            { status: 400 }
        );
    }
}
