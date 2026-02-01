// API Route: Disburser Agent - Create session and process messages
import { NextRequest, NextResponse } from 'next/server';
import { generateId } from '@/lib/store';
import {
    createAgentSession,
    addMessageToSession,
    processAgentMessage,
    executeAgentAction,
    type AgentSession,
} from '@/lib/services/agent.service';
import type { ParsedBill, GroupMemberInfo, AgentAction } from '@/lib/types/expense-splitting';

// In-memory session store (would use Redis/DB in production)
const sessions: Map<string, AgentSession> = new Map();

// POST /api/agent/session - Create new session
// POST /api/agent/message - Send message to agent
export async function POST(request: NextRequest) {
    try {
        const body = await request.json();
        const { pathname } = request.nextUrl;

        // Route: Create new session
        if (body.action === 'create_session') {
            const { groupId, bill, members } = body;

            if (!groupId || !bill || !members) {
                return NextResponse.json(
                    { success: false, error: 'Missing required fields: groupId, bill, members' },
                    { status: 400 }
                );
            }

            const session = createAgentSession(groupId, bill as ParsedBill, members as GroupMemberInfo[]);
            sessions.set(session.id, session);

            return NextResponse.json({
                success: true,
                data: {
                    sessionId: session.id,
                    welcomeMessage: session.history[0]?.content,
                },
            }, { status: 201 });
        }

        // Route: Send message to agent
        if (body.action === 'message') {
            const { sessionId, message, context } = body;

            if (!sessionId || !message) {
                return NextResponse.json(
                    { success: false, error: 'Missing required fields: sessionId, message' },
                    { status: 400 }
                );
            }

            const session = sessions.get(sessionId);
            if (!session) {
                return NextResponse.json(
                    { success: false, error: 'Session not found' },
                    { status: 404 }
                );
            }

            // Create agent context
            const agentContext = {
                sessionId,
                groupId: session.groupId,
                bill: context?.bill || session.bill,
                members: context?.members || session.members,
                assignments: new Map<string, string[]>(Object.entries(context?.currentAssignments || {})),
                history: session.history,
            };

            // Process the message
            const response = processAgentMessage(message, agentContext);

            // Update session with user message and agent response
            let updatedSession = addMessageToSession(session, 'user', message);
            updatedSession = addMessageToSession(updatedSession, 'agent', response.reply, response.actions);
            sessions.set(sessionId, updatedSession);

            return NextResponse.json({
                success: true,
                data: {
                    reply: response.reply,
                    actions: response.actions,
                    confidence: response.confidence,
                    suggestedQuestions: response.suggestedQuestions,
                },
            });
        }

        // Route: Execute agent action
        if (body.action === 'execute') {
            const { sessionId, actionId, approved } = body;

            if (!sessionId || !actionId) {
                return NextResponse.json(
                    { success: false, error: 'Missing required fields: sessionId, actionId' },
                    { status: 400 }
                );
            }

            const session = sessions.get(sessionId);
            if (!session) {
                return NextResponse.json(
                    { success: false, error: 'Session not found' },
                    { status: 404 }
                );
            }

            // Find the action in history
            let targetAction: AgentAction | undefined;
            for (const msg of session.history) {
                if (msg.actions) {
                    const found = msg.actions.find(a => a.id === actionId);
                    if (found) {
                        targetAction = found;
                        break;
                    }
                }
            }

            if (!targetAction) {
                return NextResponse.json(
                    { success: false, error: 'Action not found' },
                    { status: 404 }
                );
            }

            if (approved) {
                // Execute the action
                const updatedBill = executeAgentAction(targetAction, session.bill, session.members);
                targetAction.status = 'applied';

                // Update session with new bill
                const updatedSession = {
                    ...session,
                    bill: updatedBill,
                };
                sessions.set(sessionId, updatedSession);

                // Add confirmation message
                const confirmedSession = addMessageToSession(
                    updatedSession,
                    'agent',
                    `✓ Done! ${targetAction.description}`
                );
                sessions.set(sessionId, confirmedSession);

                return NextResponse.json({
                    success: true,
                    data: {
                        actionStatus: 'applied',
                        updatedBill,
                        message: `${targetAction.description} - Applied successfully`,
                    },
                });
            } else {
                targetAction.status = 'rejected';

                const updatedSession = addMessageToSession(
                    session,
                    'agent',
                    'No problem, I won\'t make that change. What else can I help with?'
                );
                sessions.set(sessionId, updatedSession);

                return NextResponse.json({
                    success: true,
                    data: {
                        actionStatus: 'rejected',
                        message: 'Action cancelled',
                    },
                });
            }
        }

        return NextResponse.json(
            { success: false, error: 'Unknown action. Use: create_session, message, or execute' },
            { status: 400 }
        );
    } catch (error) {
        console.error('Agent API error:', error);
        return NextResponse.json(
            { success: false, error: 'Internal server error' },
            { status: 500 }
        );
    }
}

// GET /api/agent?sessionId=xxx - Get session history
export async function GET(request: NextRequest) {
    const { searchParams } = request.nextUrl;
    const sessionId = searchParams.get('sessionId');

    if (!sessionId) {
        return NextResponse.json(
            { success: false, error: 'Missing sessionId query parameter' },
            { status: 400 }
        );
    }

    const session = sessions.get(sessionId);
    if (!session) {
        return NextResponse.json(
            { success: false, error: 'Session not found' },
            { status: 404 }
        );
    }

    return NextResponse.json({
        success: true,
        data: {
            sessionId: session.id,
            groupId: session.groupId,
            bill: session.bill,
            members: session.members,
            history: session.history,
            createdAt: session.createdAt,
        },
    });
}
