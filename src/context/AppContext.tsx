"use client";

import React, { createContext, useContext, useState, useEffect } from 'react';

// --- Types ---

export interface User {
    id: string;
    name: string;
    avatar: string;
    upiId: string;
}

export interface Split {
    userId: string;
    amount: number;
    status: 'pending' | 'settled';
}

export interface Expense {
    id: string;
    amount: number;
    description: string;
    category: string;
    date: string; // ISO string
    paidBy: string; // userId
    splitWith?: Split[]; // If null/empty, personal expense
    groupId?: string;
    receiptUrl?: string; // For OCR images
    type: 'manual' | 'ocr' | 'voice' | 'upi';
}

export interface Group {
    id: string;
    name: string;
    members: User[];
    totalExpense: number;
}

interface AppContextType {
    currentUser: User;
    expenses: Expense[];
    groups: Group[];
    friends: User[];
    addExpense: (expense: Expense) => void;
    getGroup: (id: string) => Group | undefined;
    getUser: (id: string) => User | undefined;
}

// --- Mock Data ---

const MOCK_USER: User = {
    id: 'u1',
    name: 'Amit',
    avatar: 'https://ui-avatars.com/api/?name=Amit&background=8B5CF6&color=fff',
    upiId: 'amit@upi',
};

const MOCK_FRIENDS: User[] = [
    { id: 'u2', name: 'Rahul', avatar: 'https://ui-avatars.com/api/?name=Rahul&background=EC4899&color=fff', upiId: 'rahul@upi' },
    { id: 'u3', name: 'Priya', avatar: 'https://ui-avatars.com/api/?name=Priya&background=10B981&color=fff', upiId: 'priya@upi' },
    { id: 'u4', name: 'Yash', avatar: 'https://ui-avatars.com/api/?name=Yash&background=F59E0B&color=fff', upiId: 'yash@upi' },
];

const MOCK_GROUPS: Group[] = [
    { id: 'g1', name: 'Flatmates', members: [MOCK_USER, MOCK_FRIENDS[0], MOCK_FRIENDS[1]], totalExpense: 15400 },
    { id: 'g2', name: 'Goa Trip', members: [MOCK_USER, MOCK_FRIENDS[0], MOCK_FRIENDS[2]], totalExpense: 8500 },
];

const MOCK_EXPENSES: Expense[] = [
    {
        id: 'e1',
        amount: 350,
        description: 'Starbucks Coffee',
        category: 'Food & Drink',
        date: new Date(Date.now() - 1000 * 60 * 60 * 2).toISOString(), // 2 hours ago
        paidBy: 'u1',
        type: 'upi',
    },
    {
        id: 'e2',
        amount: 1200,
        description: 'Grocery Run',
        category: 'Groceries',
        date: new Date(Date.now() - 1000 * 60 * 60 * 24).toISOString(), // Yesterday
        paidBy: 'u1',
        splitWith: [
            { userId: 'u1', amount: 400, status: 'settled' },
            { userId: 'u2', amount: 400, status: 'pending' }, // Rahul owes
            { userId: 'u3', amount: 400, status: 'pending' }, // Priya owes
        ],
        groupId: 'g1',
        type: 'manual',
    },
    {
        id: 'e3',
        amount: 150,
        description: 'Auto to Work',
        category: 'Transport',
        date: new Date(Date.now() - 1000 * 60 * 60 * 48).toISOString(), // 2 days ago
        paidBy: 'u1',
        type: 'voice',
    },
];

// --- Context ---

const AppContext = createContext<AppContextType | undefined>(undefined);

export function AppProvider({ children }: { children: React.ReactNode }) {
    const [expenses, setExpenses] = useState<Expense[]>(MOCK_EXPENSES);
    const [groups, setGroups] = useState<Group[]>(MOCK_GROUPS);

    // Load from local storage on mount (simulated persistence for MVP)
    useEffect(() => {
        const saved = localStorage.getItem('crystal-kepler-data');
        if (saved) {
            try {
                const parsed = JSON.parse(saved);
                if (parsed.expenses) setExpenses(parsed.expenses);
                if (parsed.groups) setGroups(parsed.groups);
            } catch (e) {
                console.error("Failed to load data", e);
            }
        }
    }, []);

    // Save to local storage on change
    useEffect(() => {
        localStorage.setItem('crystal-kepler-data', JSON.stringify({ expenses, groups }));
    }, [expenses, groups]);

    const addExpense = (expense: Expense) => {
        setExpenses(prev => [expense, ...prev]);
        // Also update group total if applicable (mock logic)
        if (expense.groupId) {
            setGroups(prev => prev.map(g =>
                g.id === expense.groupId
                    ? { ...g, totalExpense: g.totalExpense + expense.amount }
                    : g
            ));
        }
    };

    const getGroup = (id: string) => groups.find(g => g.id === id);
    const getUser = (id: string) => {
        if (id === MOCK_USER.id) return MOCK_USER;
        return MOCK_FRIENDS.find(u => u.id === id);
    };

    return (
        <AppContext.Provider value={{
            currentUser: MOCK_USER,
            friends: MOCK_FRIENDS,
            expenses,
            groups,
            addExpense,
            getGroup,
            getUser
        }}>
            {children}
        </AppContext.Provider>
    );
}

export function useApp() {
    const context = useContext(AppContext);
    if (context === undefined) {
        throw new Error('useApp must be used within an AppProvider');
    }
    return context;
}
