// Expense Splitting Types
// Extended type definitions for the expense splitting feature

// ============================================
// Bill & Item Types
// ============================================

export interface BillItem {
    id: string;
    name: string;
    quantity: number;
    price: number;
    assignedTo: string[];
    confidence?: number; // OCR confidence score (0-1)
}

export interface ParsedBill {
    items: BillItem[];
    subtotal: number;
    tax: number;
    total: number;
    merchantName?: string;
    date?: string;
    receiptUrl?: string;
}

export interface CapturedBill {
    type: 'camera' | 'gallery' | 'voice';
    imageData?: string; // Base64 for images
    transcript?: string; // For voice input
    rawItems?: BillItem[];
}

// ============================================
// Split Session Types
// ============================================

export type SplitSessionState =
    | 'capturing'      // Taking photo/voice
    | 'processing'     // OCR/parsing
    | 'reviewing'      // User editing items
    | 'assigning'      // Assigning items to members
    | 'agent_suggest'  // Agent making suggestions
    | 'confirming'     // Final confirmation
    | 'complete';      // Done

export interface SplitSession {
    id: string;
    groupId: string;
    status: 'active' | 'completed' | 'cancelled';
    state: SplitSessionState;
    bill: ParsedBill;
    assignments: ItemAssignment[];
    agentHistory: AgentMessage[];
    createdAt: string;
    completedAt?: string;
}

export interface ItemAssignment {
    itemId: string;
    memberIds: string[];
    splitType: 'equal' | 'exact' | 'percentage';
    amounts?: Record<string, number>; // memberId -> amount for exact splits
    percentages?: Record<string, number>; // memberId -> percentage
}

// ============================================
// Settlement Types
// ============================================

export interface Settlement {
    id: string;
    groupId: string;
    fromMemberId: string;
    toMemberId: string;
    amount: number;
    method: 'upi' | 'cash' | 'other';
    status: 'pending' | 'completed' | 'cancelled';
    createdAt: string;
    completedAt?: string;
    transactionId?: string;
    note?: string;
}

export interface MemberBalance {
    memberId: string;
    memberName: string;
    totalPaid: number;
    totalOwed: number;
    netBalance: number; // positive = others owe them
}

export interface SimplifiedDebt {
    from: string;
    fromName: string;
    to: string;
    toName: string;
    amount: number;
}

export interface SettlementSuggestion {
    debts: SimplifiedDebt[];
    totalTransactions: number;
    originalTransactions: number;
}

// ============================================
// Disburser Agent Types
// ============================================

export type AgentState =
    | 'idle'              // Waiting for input
    | 'processing'        // Analyzing user intent
    | 'suggesting'        // Proposing an action
    | 'awaiting_confirm'  // Waiting for user confirmation
    | 'executing'         // Applying changes
    | 'learning';         // Updating preferences

export interface AgentMessage {
    id: string;
    role: 'user' | 'agent' | 'system';
    content: string;
    actions?: AgentAction[];
    timestamp: string;
}

export type AgentActionType =
    | 'assign_item'
    | 'split_equally'
    | 'split_by_items'
    | 'adjust_amount'
    | 'add_item'
    | 'remove_item'
    | 'exclude_member'
    | 'include_member';

export interface AgentAction {
    id: string;
    type: AgentActionType;
    payload: AgentActionPayload;
    status: 'pending' | 'applied' | 'rejected';
    description: string;
}

export interface AgentActionPayload {
    itemId?: string;
    itemName?: string;
    memberIds?: string[];
    memberId?: string;
    amount?: number;
    newPrice?: number;
}

export interface AgentContext {
    sessionId: string;
    groupId: string;
    bill: ParsedBill;
    members: GroupMemberInfo[];
    assignments: Map<string, string[]>;
    history: AgentMessage[];
    userPreferences?: UserSplitPreference;
}

export interface GroupMemberInfo {
    id: string;
    name: string;
    avatar?: string;
}

// ============================================
// User Preferences
// ============================================

export interface UserSplitPreference {
    userId: string;
    groupId: string;
    excludeCategories?: string[]; // e.g., ['alcohol', 'non-veg']
    defaultSplitType: 'equal' | 'items';
    commonExclusions: string[]; // Items user usually skips
    updatedAt: string;
}

// ============================================
// API Request/Response Types
// ============================================

export interface ParseBillRequest {
    type: 'image' | 'voice';
    data: string; // Base64 image or transcript
    groupId: string;
    useCloudOCR?: boolean; // Force cloud OCR
}

export interface ParseBillResponse {
    success: boolean;
    bill: ParsedBill;
    processingMethod: 'local' | 'cloud' | 'voice';
    warnings?: string[];
}

export interface AgentMessageRequest {
    sessionId: string;
    message: string;
    context: {
        bill: ParsedBill;
        members: GroupMemberInfo[];
        currentAssignments: Record<string, string[]>;
    };
}

export interface AgentMessageResponse {
    reply: string;
    actions: AgentAction[];
    suggestedQuestions?: string[];
    confidence: number;
}

export interface CreateExpenseDTO {
    groupId: string;
    description: string;
    amount: number;
    category: string;
    paidBy: string;
    splitType: 'equal' | 'exact' | 'percentage' | 'items';
    splits: SplitInput[];
    receiptUrl?: string;
}

export interface SplitInput {
    memberId: string;
    amount?: number; // For exact split
    percentage?: number; // For percentage split
    items?: string[]; // For item-based split
}

export interface UpdateExpenseDTO {
    description?: string;
    amount?: number;
    category?: string;
    paidBy?: string;
    splits?: SplitInput[];
}

// ============================================
// Validation Types
// ============================================

export interface ValidationResult {
    isValid: boolean;
    errors: ValidationError[];
    warnings: ValidationWarning[];
}

export interface ValidationError {
    field: string;
    message: string;
    code: string;
}

export interface ValidationWarning {
    field: string;
    message: string;
    suggestion?: string;
}
