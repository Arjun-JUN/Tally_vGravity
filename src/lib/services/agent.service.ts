// Disburser Agent Service
// AI-powered assistant for expense splitting with natural language understanding

import { generateId } from '@/lib/store';
import type {
    AgentAction,
    AgentActionType,
    AgentActionPayload,
    AgentMessage,
    AgentContext,
    AgentMessageResponse,
    ParsedBill,
    BillItem,
    GroupMemberInfo,
} from '@/lib/types/expense-splitting';

// ============================================
// Agent Configuration
// ============================================

export const AGENT_CONFIG = {
    name: 'Disburser',
    version: '1.0.0',
    systemPrompt: `You are Disburser, an AI assistant for expense splitting. Your role is to:

1. UNDERSTAND user requests about splitting bills and expenses
2. PROPOSE clear actions to modify the split
3. EXPLAIN your reasoning transparently
4. LEARN from user feedback to improve suggestions

Available actions you can take:
- assign_item: Assign a bill item to specific members
- split_equally: Split an item equally among all members
- adjust_amount: Change the price of an item
- add_item: Add a new item to the bill
- remove_item: Remove an item from the bill
- exclude_member: Exclude a member from an item
- include_member: Include a member in an item

Always respond in a friendly, concise manner. Confirm before making changes.`,
    maxHistoryLength: 20,
    confidenceThreshold: 0.7,
};

// ============================================
// Intent Detection Patterns
// ============================================

interface IntentPattern {
    patterns: RegExp[];
    action: AgentActionType;
    extractParams: (match: RegExpMatchArray, context: AgentContext) => AgentActionPayload | null;
}

const INTENT_PATTERNS: IntentPattern[] = [
    // Exclude member from items
    {
        patterns: [
            /(?:remove|exclude)\s+(\w+)\s+from\s+(?:all\s+)?(?:the\s+)?(.+)/i,
            /(\w+)\s+(?:didn't|doesn't|did not|does not)\s+(?:have|eat|drink|want)\s+(?:any\s+)?(.+)/i,
            /(\w+)\s+(?:skipped?|passed?)\s+(?:on\s+)?(?:the\s+)?(.+)/i,
        ],
        action: 'exclude_member',
        extractParams: (match, context) => {
            const memberName = match[1].toLowerCase();
            const itemPattern = match[2].toLowerCase();
            const member = findMemberByName(context.members, memberName);
            const items = findItemsByPattern(context.bill.items, itemPattern);

            if (member && items.length > 0) {
                return { memberId: member.id, itemId: items[0].id, itemName: items[0].name };
            }
            return null;
        },
    },
    // Include member in items
    {
        patterns: [
            /(?:add|include)\s+(\w+)\s+(?:to|in)\s+(?:the\s+)?(.+)/i,
            /(\w+)\s+(?:also\s+)?(?:had|ate|drank|wants?)\s+(?:the\s+)?(.+)/i,
        ],
        action: 'include_member',
        extractParams: (match, context) => {
            const memberName = match[1].toLowerCase();
            const itemPattern = match[2].toLowerCase();
            const member = findMemberByName(context.members, memberName);
            const items = findItemsByPattern(context.bill.items, itemPattern);

            if (member && items.length > 0) {
                return { memberId: member.id, itemId: items[0].id, itemName: items[0].name };
            }
            return null;
        },
    },
    // Split equally
    {
        patterns: [
            /split\s+(?:the\s+)?(.+)\s+(?:equally|evenly)\s*(?:among|between)?\s*(?:everyone|all)?/i,
            /(?:divide|share)\s+(?:the\s+)?(.+)\s+(?:equally|evenly)/i,
        ],
        action: 'split_equally',
        extractParams: (match, context) => {
            const itemPattern = match[1].toLowerCase();

            if (itemPattern.includes('everything') || itemPattern.includes('all')) {
                return { itemId: 'all' };
            }

            const items = findItemsByPattern(context.bill.items, itemPattern);
            if (items.length > 0) {
                return { itemId: items[0].id, itemName: items[0].name };
            }
            return null;
        },
    },
    // Assign item to specific members
    {
        patterns: [
            /(?:assign|give)\s+(?:the\s+)?(.+)\s+to\s+(.+)/i,
            /(.+)\s+(?:is|was|goes?)\s+(?:for|to)\s+(.+)/i,
        ],
        action: 'assign_item',
        extractParams: (match, context) => {
            const itemPattern = match[1].toLowerCase();
            const membersStr = match[2].toLowerCase();
            const items = findItemsByPattern(context.bill.items, itemPattern);
            const memberIds = parseMemberList(membersStr, context.members);

            if (items.length > 0 && memberIds.length > 0) {
                return { itemId: items[0].id, itemName: items[0].name, memberIds };
            }
            return null;
        },
    },
    // Adjust price
    {
        patterns: [
            /(?:change|update|set)\s+(?:the\s+)?(?:price\s+of\s+)?(.+)\s+(?:to|price)\s+(?:₹)?(\d+)/i,
            /(.+)\s+(?:should|was)\s+(?:be\s+)?(?:₹)?(\d+)/i,
        ],
        action: 'adjust_amount',
        extractParams: (match, context) => {
            const itemPattern = match[1].toLowerCase();
            const newPrice = parseInt(match[2]);
            const items = findItemsByPattern(context.bill.items, itemPattern);

            if (items.length > 0 && !isNaN(newPrice)) {
                return { itemId: items[0].id, itemName: items[0].name, newPrice };
            }
            return null;
        },
    },
    // Add item
    {
        patterns: [
            /add\s+(.+)\s+(?:for\s+)?(?:₹)?(\d+)/i,
            /(?:include|add)\s+(?:a\s+)?(.+)\s+(?:costing|at|worth)\s+(?:₹)?(\d+)/i,
        ],
        action: 'add_item',
        extractParams: (match) => {
            const itemName = match[1].trim();
            const amount = parseInt(match[2]);

            if (itemName && !isNaN(amount)) {
                return { itemName, amount };
            }
            return null;
        },
    },
    // Remove item
    {
        patterns: [
            /(?:remove|delete)\s+(?:the\s+)?(.+)\s+(?:from\s+)?(?:the\s+)?(?:bill)?/i,
        ],
        action: 'remove_item',
        extractParams: (match, context) => {
            const itemPattern = match[1].toLowerCase();
            const items = findItemsByPattern(context.bill.items, itemPattern);

            if (items.length > 0) {
                return { itemId: items[0].id, itemName: items[0].name };
            }
            return null;
        },
    },
];

// ============================================
// Helper Functions
// ============================================

function findMemberByName(members: GroupMemberInfo[], name: string): GroupMemberInfo | null {
    const lowerName = name.toLowerCase();
    return members.find(m =>
        m.name.toLowerCase().includes(lowerName) ||
        m.name.toLowerCase().startsWith(lowerName)
    ) || null;
}

function findItemsByPattern(items: BillItem[], pattern: string): BillItem[] {
    const lowerPattern = pattern.toLowerCase().trim();

    // Check for "all" or "everything"
    if (lowerPattern === 'all' || lowerPattern === 'everything') {
        return items;
    }

    // Check for category keywords
    const categoryKeywords: Record<string, string[]> = {
        'beer': ['beer', 'lager', 'ale', 'kingfisher', 'corona', 'budweiser', 'heineken'],
        'drink': ['beer', 'wine', 'cocktail', 'mocktail', 'juice', 'soda', 'water', 'cola'],
        'alcohol': ['beer', 'wine', 'vodka', 'whiskey', 'rum', 'gin', 'cocktail'],
        'dessert': ['dessert', 'cake', 'ice cream', 'sweet', 'gulab jamun', 'brownie'],
        'appetizer': ['starter', 'appetizer', 'soup', 'salad', 'kebab', 'tikka'],
    };

    const matchedItems: BillItem[] = [];

    // Check if pattern matches a category
    for (const [category, keywords] of Object.entries(categoryKeywords)) {
        if (lowerPattern.includes(category)) {
            items.forEach(item => {
                if (keywords.some(kw => item.name.toLowerCase().includes(kw))) {
                    matchedItems.push(item);
                }
            });
        }
    }

    if (matchedItems.length > 0) return matchedItems;

    // Direct name matching
    return items.filter(item =>
        item.name.toLowerCase().includes(lowerPattern) ||
        lowerPattern.includes(item.name.toLowerCase())
    );
}

function parseMemberList(str: string, members: GroupMemberInfo[]): string[] {
    const memberIds: string[] = [];
    const words = str.split(/[,\s]+(?:and\s*)?/);

    words.forEach(word => {
        const member = findMemberByName(members, word.trim());
        if (member && !memberIds.includes(member.id)) {
            memberIds.push(member.id);
        }
    });

    // Check for "everyone" or "all"
    if (str.includes('everyone') || str.includes('all')) {
        return members.map(m => m.id);
    }

    return memberIds;
}

// ============================================
// Agent Core Functions
// ============================================

/**
 * Process a user message and generate a response with actions
 */
export function processAgentMessage(
    message: string,
    context: AgentContext
): AgentMessageResponse {
    // Try to match against known intents
    for (const intent of INTENT_PATTERNS) {
        for (const pattern of intent.patterns) {
            const match = message.match(pattern);
            if (match) {
                const params = intent.extractParams(match, context);
                if (params) {
                    const action = createAction(intent.action, params);
                    const reply = generateActionResponse(intent.action, params, context);

                    return {
                        reply,
                        actions: [action],
                        confidence: 0.85,
                        suggestedQuestions: generateSuggestedQuestions(context),
                    };
                }
            }
        }
    }

    // If no intent matched, provide a helpful response
    return {
        reply: generateFallbackResponse(message, context),
        actions: [],
        confidence: 0.3,
        suggestedQuestions: generateSuggestedQuestions(context),
    };
}

function createAction(type: AgentActionType, payload: AgentActionPayload): AgentAction {
    return {
        id: generateId(),
        type,
        payload,
        status: 'pending',
        description: getActionDescription(type, payload),
    };
}

function getActionDescription(type: AgentActionType, payload: AgentActionPayload): string {
    switch (type) {
        case 'exclude_member':
            return `Exclude member from "${payload.itemName}"`;
        case 'include_member':
            return `Include member in "${payload.itemName}"`;
        case 'split_equally':
            return payload.itemId === 'all'
                ? 'Split all items equally among everyone'
                : `Split "${payload.itemName}" equally`;
        case 'assign_item':
            return `Assign "${payload.itemName}" to ${payload.memberIds?.length} member(s)`;
        case 'adjust_amount':
            return `Change "${payload.itemName}" price to ₹${payload.newPrice}`;
        case 'add_item':
            return `Add "${payload.itemName}" for ₹${payload.amount}`;
        case 'remove_item':
            return `Remove "${payload.itemName}" from bill`;
        default:
            return 'Unknown action';
    }
}

function generateActionResponse(
    type: AgentActionType,
    payload: AgentActionPayload,
    context: AgentContext
): string {
    const formatCurrency = (n: number) => `₹${n.toLocaleString('en-IN')}`;

    switch (type) {
        case 'exclude_member': {
            const member = context.members.find(m => m.id === payload.memberId);
            return `I'll remove **${member?.name}** from "${payload.itemName}". Should I apply this change?`;
        }
        case 'include_member': {
            const member = context.members.find(m => m.id === payload.memberId);
            return `I'll add **${member?.name}** to "${payload.itemName}". This will adjust everyone's share. Apply?`;
        }
        case 'split_equally':
            if (payload.itemId === 'all') {
                return `I'll split everything equally among all ${context.members.length} members. Ready to apply?`;
            }
            return `I'll split "${payload.itemName}" equally among everyone. Confirm?`;
        case 'assign_item': {
            const memberNames = payload.memberIds?.map(id =>
                context.members.find(m => m.id === id)?.name
            ).filter(Boolean).join(', ');
            return `I'll assign "${payload.itemName}" to **${memberNames}**. Apply this?`;
        }
        case 'adjust_amount':
            return `I'll change "${payload.itemName}" price to ${formatCurrency(payload.newPrice || 0)}. Confirm?`;
        case 'add_item':
            return `I'll add "${payload.itemName}" for ${formatCurrency(payload.amount || 0)}. Who should this be split among?`;
        case 'remove_item':
            return `I'll remove "${payload.itemName}" from the bill. This will affect the totals. Proceed?`;
        default:
            return 'I\'ll make that change for you. Confirm?';
    }
}

function generateFallbackResponse(message: string, context: AgentContext): string {
    const suggestions = [
        `I can help you split this bill! Here are some things you can say:`,
        `• "Split everything equally among everyone"`,
        `• "Remove [name] from the beer items"`,
        `• "[Name] didn't have the dessert"`,
        `• "Assign the appetizers to [name] and [name]"`,
        `• "Add a tip of ₹200"`,
    ].join('\n');

    if (message.toLowerCase().includes('help')) {
        return suggestions;
    }

    return `I'm not sure I understood that. ${suggestions}`;
}

function generateSuggestedQuestions(context: AgentContext): string[] {
    const suggestions: string[] = [];

    // Suggest based on bill items
    const categories = new Set(context.bill.items.map(item => {
        if (item.name.toLowerCase().includes('beer') || item.name.toLowerCase().includes('wine')) {
            return 'drinks';
        }
        if (item.name.toLowerCase().includes('dessert') || item.name.toLowerCase().includes('cake')) {
            return 'desserts';
        }
        return null;
    }).filter(Boolean));

    if (categories.has('drinks')) {
        suggestions.push('Did anyone skip the drinks?');
    }
    if (categories.has('desserts')) {
        suggestions.push('Split desserts among everyone?');
    }

    suggestions.push('Split the bill equally');

    return suggestions.slice(0, 3);
}

// ============================================
// Action Execution
// ============================================

/**
 * Execute an agent action and return the modified bill
 */
export function executeAgentAction(
    action: AgentAction,
    bill: ParsedBill,
    members: GroupMemberInfo[]
): ParsedBill {
    const newBill = { ...bill, items: [...bill.items] };
    const { type, payload } = action;

    switch (type) {
        case 'exclude_member': {
            if (payload.itemId) {
                newBill.items = newBill.items.map(item =>
                    item.id === payload.itemId
                        ? { ...item, assignedTo: item.assignedTo.filter(id => id !== payload.memberId) }
                        : item
                );
            }
            break;
        }
        case 'include_member': {
            if (payload.itemId && payload.memberId) {
                const memberId = payload.memberId;
                newBill.items = newBill.items.map(item =>
                    item.id === payload.itemId && !item.assignedTo.includes(memberId)
                        ? { ...item, assignedTo: [...item.assignedTo, memberId] }
                        : item
                );
            }
            break;
        }
        case 'split_equally': {
            const allMemberIds = members.map(m => m.id);
            if (payload.itemId === 'all') {
                newBill.items = newBill.items.map(item => ({ ...item, assignedTo: allMemberIds }));
            } else if (payload.itemId) {
                newBill.items = newBill.items.map(item =>
                    item.id === payload.itemId
                        ? { ...item, assignedTo: allMemberIds }
                        : item
                );
            }
            break;
        }
        case 'assign_item': {
            if (payload.itemId && payload.memberIds) {
                newBill.items = newBill.items.map(item =>
                    item.id === payload.itemId
                        ? { ...item, assignedTo: payload.memberIds! }
                        : item
                );
            }
            break;
        }
        case 'adjust_amount': {
            if (payload.itemId && payload.newPrice !== undefined) {
                newBill.items = newBill.items.map(item =>
                    item.id === payload.itemId
                        ? { ...item, price: payload.newPrice! }
                        : item
                );
                // Recalculate total
                newBill.subtotal = newBill.items.reduce((sum, item) => sum + item.price * item.quantity, 0);
                newBill.total = newBill.subtotal + newBill.tax;
            }
            break;
        }
        case 'add_item': {
            if (payload.itemName && payload.amount) {
                const newItem: BillItem = {
                    id: generateId(),
                    name: payload.itemName,
                    quantity: 1,
                    price: payload.amount,
                    assignedTo: members.map(m => m.id), // Default: everyone
                };
                newBill.items = [...newBill.items, newItem];
                newBill.subtotal = newBill.items.reduce((sum, item) => sum + item.price * item.quantity, 0);
                newBill.total = newBill.subtotal + newBill.tax;
            }
            break;
        }
        case 'remove_item': {
            if (payload.itemId) {
                newBill.items = newBill.items.filter(item => item.id !== payload.itemId);
                newBill.subtotal = newBill.items.reduce((sum, item) => sum + item.price * item.quantity, 0);
                newBill.total = newBill.subtotal + newBill.tax;
            }
            break;
        }
    }

    return newBill;
}

// ============================================
// Session Management
// ============================================

export interface AgentSession {
    id: string;
    groupId: string;
    bill: ParsedBill;
    members: GroupMemberInfo[];
    history: AgentMessage[];
    createdAt: string;
}

export function createAgentSession(
    groupId: string,
    bill: ParsedBill,
    members: GroupMemberInfo[]
): AgentSession {
    return {
        id: generateId(),
        groupId,
        bill,
        members,
        history: [
            {
                id: generateId(),
                role: 'system',
                content: `I've loaded the bill with ${bill.items.length} items totaling ₹${bill.total.toLocaleString('en-IN')}. How would you like to split it?`,
                timestamp: new Date().toISOString(),
            },
        ],
        createdAt: new Date().toISOString(),
    };
}

export function addMessageToSession(
    session: AgentSession,
    role: 'user' | 'agent',
    content: string,
    actions?: AgentAction[]
): AgentSession {
    const message: AgentMessage = {
        id: generateId(),
        role,
        content,
        actions,
        timestamp: new Date().toISOString(),
    };

    return {
        ...session,
        history: [...session.history, message],
    };
}
