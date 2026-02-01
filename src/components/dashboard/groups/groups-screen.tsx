"use client"

import { useState, useEffect } from "react"
import { Plus, Users, ArrowRight, ArrowLeft, Check, X, ChevronRight, ScanLine, Sparkles, Loader2, Search, UserPlus } from "lucide-react"
import { BillScanner } from "@/components/dashboard/shared/bill-scanner"
import { AgentChatInterface } from "@/components/expense-splitting"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import { Badge } from "@/components/ui/badge"
import {
    ExpenseGroup,
    GroupExpense,
    formatCurrency,
    formatDate,
    calculateGroupBalances,
    getCategoryById,
    generateId,
    CATEGORIES,
} from "@/lib/store"
import { cn } from "@/lib/utils"
import type { ParsedBill, GroupMemberInfo } from "@/lib/types/expense-splitting"
import { useAuth } from "@/context/AuthContext"
import { getGroups, searchUsers, addMembersToGroup, createGroup as createGroupInDB, createExpense as createExpenseInDB, isSupabaseConfigured } from "@/lib/supabase"
import type { User, Group } from "@/lib/supabase/database.types"

type ViewMode = "list" | "detail" | "add-expense" | "create-group" | "add-member" | "bill-scanner" | "agent-chat"

export function GroupsScreen() {
    const { user } = useAuth()
    const [groups, setGroups] = useState<ExpenseGroup[]>([])
    const [searchResults, setSearchResults] = useState<User[]>([])
    const [searchQuery, setSearchQuery] = useState("")
    const [isSearching, setIsSearching] = useState(false)
    const [isLoading, setIsLoading] = useState(true)
    const [viewMode, setViewMode] = useState<ViewMode>("list")
    const [selectedGroup, setSelectedGroup] = useState<ExpenseGroup | null>(null)

    // Add expense form state
    const [expenseDesc, setExpenseDesc] = useState("")
    const [expenseAmount, setExpenseAmount] = useState("")
    const [expensePaidBy, setExpensePaidBy] = useState("self")
    const [expenseCategory, setExpenseCategory] = useState("food")
    const [selectedMembers, setSelectedMembers] = useState<string[]>([])

    // Create group form state
    const [newGroupName, setNewGroupName] = useState("")

    // Agent chat state
    const [agentBill, setAgentBill] = useState<ParsedBill | null>(null)
    const [newGroupMembers, setNewGroupMembers] = useState<string[]>([])

    // Fetch data on mount
    useEffect(() => {
        async function loadData() {
            setIsLoading(true)
            try {
                // Fetch groups from Supabase
                const groupsData = await getGroups()

                // Convert Supabase groups to ExpenseGroup format
                const convertedGroups: ExpenseGroup[] = groupsData.map(g => {
                    const userIds = Array.isArray(g.user_ids) ? g.user_ids as number[] : []
                    const members = userIds.map(uid => {
                        return {
                            id: uid === user?.id ? 'self' : String(uid),
                            name: uid === user?.id ? 'You' : `User ${uid}`,
                        }
                    })

                    return {
                        id: String(g.id),
                        name: `Group ${g.id}`,
                        members,
                        expenses: [],
                        createdAt: new Date().toISOString().split('T')[0],
                    }
                })

                setGroups(convertedGroups)
            } catch (error) {
                console.error('Failed to load data:', error)
            } finally {
                setIsLoading(false)
            }
        }

        loadData()
    }, [user])

    useEffect(() => {
        const timer = setTimeout(async () => {
            if (searchQuery.length > 1) {
                setIsSearching(true)
                try {
                    const results = await searchUsers(searchQuery)
                    setSearchResults(results)
                } catch (error) {
                    console.error("Search failed:", error)
                } finally {
                    setIsSearching(false)
                }
            } else {
                setSearchResults([])
            }
        }, 300)

        return () => clearTimeout(timer)
    }, [searchQuery])

    const handleGroupClick = (group: ExpenseGroup) => {
        setSelectedGroup(group)
        setViewMode("detail")
    }

    const handleAddExpense = () => {
        if (!selectedGroup || !expenseDesc || !expenseAmount) return

        const newExpense: GroupExpense = {
            id: generateId(),
            description: expenseDesc,
            amount: Number.parseFloat(expenseAmount),
            paidBy: expensePaidBy,
            splitAmong: selectedMembers.length > 0 ? selectedMembers : selectedGroup.members.map(m => m.id),
            date: new Date().toISOString().split('T')[0],
            category: expenseCategory,
        }

        const updatedGroups = groups.map(g =>
            g.id === selectedGroup.id
                ? { ...g, expenses: [...g.expenses, newExpense] }
                : g
        )
        setGroups(updatedGroups)
        setSelectedGroup({ ...selectedGroup, expenses: [...selectedGroup.expenses, newExpense] })

        // Reset form
        setExpenseDesc("")
        setExpenseAmount("")
        setExpensePaidBy("self")
        setSelectedMembers([])
        setViewMode("detail")
    }

    const handleCreateGroup = () => {
        if (!newGroupName || newGroupMembers.length === 0 || !user) return

        const members = [
            { id: 'self', name: 'You' },
            ...newGroupMembers.map(id => {
                const contact = searchResults.find(u => String(u.id) === id)
                return { id, name: contact?.name || 'Unknown' }
            })
        ]

        const newGroup: ExpenseGroup = {
            id: generateId(),
            name: newGroupName,
            members,
            expenses: [],
            createdAt: new Date().toISOString().split('T')[0],
        }

        setGroups([newGroup, ...groups])
        setNewGroupName("")
        setNewGroupMembers([])
        setViewMode("list")
    }

    const handleAddMembers = async () => {
        if (!selectedGroup || newGroupMembers.length === 0) return

        setIsLoading(true)
        try {
            const newUserIds = newGroupMembers.map(id => parseInt(id))
            const success = await addMembersToGroup(parseInt(selectedGroup.id), newUserIds)

            if (success) {
                // Update local state
                const addedMembers = newGroupMembers.map(id => {
                    const contact = searchResults.find(u => String(u.id) === id)
                    return { id, name: contact?.name || 'Unknown' }
                })

                const updatedGroup = {
                    ...selectedGroup,
                    members: [...selectedGroup.members, ...addedMembers]
                }

                setGroups(groups.map(g => g.id === selectedGroup.id ? updatedGroup : g))
                setSelectedGroup(updatedGroup)
                setNewGroupMembers([])
                setViewMode("detail")
            }
        } catch (error) {
            console.error("Failed to add members:", error)
        } finally {
            setIsLoading(false)
        }
    }

    const toggleMember = (memberId: string) => {
        setSelectedMembers(prev =>
            prev.includes(memberId)
                ? prev.filter(id => id !== memberId)
                : [...prev, memberId]
        )
    }

    const toggleNewGroupMember = (memberId: string) => {
        setNewGroupMembers(prev =>
            prev.includes(memberId)
                ? prev.filter(id => id !== memberId)
                : [...prev, memberId]
        )
    }

    const handleBillSplitComplete = (expenses: Array<{
        description: string
        amount: number
        paidBy: string
        splitAmong: string[]
        category: string
    }>) => {
        if (!selectedGroup) return

        const newExpenses = expenses.map(exp => ({
            id: generateId(),
            ...exp,
            date: new Date().toISOString().split('T')[0],
        }))

        const updatedGroups = groups.map(g =>
            g.id === selectedGroup.id
                ? { ...g, expenses: [...g.expenses, ...newExpenses] }
                : g
        )
        setGroups(updatedGroups)
        setSelectedGroup({ ...selectedGroup, expenses: [...selectedGroup.expenses, ...newExpenses] })
        setViewMode("detail")
    }

    // Helper to convert group members to agent format
    const getAgentMembers = (group: ExpenseGroup): GroupMemberInfo[] => {
        return group.members.map(m => ({
            id: m.id,
            name: m.name,
        }))
    }

    // Handle bill update from agent
    const handleAgentBillUpdate = (updatedBill: ParsedBill) => {
        setAgentBill(updatedBill)
    }

    // Launch agent with a demo bill (for testing)
    const launchAgentWithDemoBill = () => {
        const demoBill: ParsedBill = {
            items: [
                { id: generateId(), name: 'Paneer Tikka', quantity: 1, price: 320, assignedTo: [] },
                { id: generateId(), name: 'Butter Naan', quantity: 2, price: 120, assignedTo: [] },
                { id: generateId(), name: 'Kingfisher Beer', quantity: 3, price: 600, assignedTo: [] },
                { id: generateId(), name: 'Dal Makhani', quantity: 1, price: 280, assignedTo: [] },
                { id: generateId(), name: 'Gulab Jamun', quantity: 2, price: 150, assignedTo: [] },
            ],
            subtotal: 1470,
            tax: 74,
            total: 1544,
            merchantName: 'Demo Restaurant',
            date: new Date().toISOString().split('T')[0],
        }
        setAgentBill(demoBill)
        setViewMode('agent-chat')
    }

    // Agent Chat View
    if (viewMode === "agent-chat" && selectedGroup && agentBill) {
        return (
            <div className="flex flex-col h-screen safe-area-top">
                <div className="flex items-center gap-3 p-4 border-b border-border/50">
                    <button onClick={() => setViewMode("detail")} className="p-2 -ml-2 ios-press">
                        <ArrowLeft className="w-5 h-5 text-primary" />
                    </button>
                    <h1 className="text-lg font-semibold tracking-tight text-foreground">Split: {selectedGroup.name}</h1>
                </div>
                <div className="flex-1 overflow-hidden">
                    <AgentChatInterface
                        bill={agentBill}
                        members={getAgentMembers(selectedGroup)}
                        onBillUpdate={handleAgentBillUpdate}
                        onClose={() => setViewMode("detail")}
                    />
                </div>
            </div>
        )
    }

    // Bill Scanner View
    if (viewMode === "bill-scanner" && selectedGroup) {
        return (
            <BillScanner
                group={selectedGroup}
                onClose={() => setViewMode("detail")}
                onSplitComplete={handleBillSplitComplete}
            />
        )
    }

    // Create Group View
    if (viewMode === "create-group") {
        return (
            <div className="flex flex-col gap-5 p-4 safe-area-top">
                <div className="flex items-center gap-3 pt-2">
                    <button onClick={() => setViewMode("list")} className="p-2 -ml-2 ios-press">
                        <ArrowLeft className="w-5 h-5 text-primary" />
                    </button>
                    <h1 className="text-2xl font-semibold tracking-tight text-foreground">Create Group</h1>
                </div>

                <Input
                    placeholder="Group Name"
                    value={newGroupName}
                    onChange={(e) => setNewGroupName(e.target.value)}
                    className="text-lg h-12 bg-muted border-0 rounded-xl"
                />

                <div className="flex flex-col gap-3">
                    <p className="text-lg font-semibold tracking-tight text-foreground">Add Members</p>
                    <div className="relative">
                        <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-muted-foreground" />
                        <Input
                            placeholder="Search by name, phone or email..."
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                            className="pl-12 h-12 bg-muted border-0 rounded-xl"
                        />
                    </div>

                    {isSearching ? (
                        <div className="flex justify-center py-4">
                            <Loader2 className="w-6 h-6 animate-spin text-primary" />
                        </div>
                    ) : searchQuery.length > 1 && searchResults.length === 0 ? (
                        <p className="text-center text-muted-foreground py-4">No users found</p>
                    ) : searchResults.length > 0 ? (
                        <Card className="ios-shadow ios-list-inset border-0">
                            <CardContent className="p-0 divide-y divide-border/50">
                                {searchResults.filter(u => u.id !== user?.id).map((contact) => (
                                    <button
                                        key={contact.id}
                                        onClick={() => toggleNewGroupMember(String(contact.id))}
                                        className="w-full flex items-center gap-3 p-4 active:bg-muted transition-colors"
                                    >
                                        <Avatar className="h-11 w-11">
                                            <AvatarFallback className="bg-gradient-to-br from-secondary to-muted text-secondary-foreground font-medium">
                                                {contact.name.split(' ').map((n: string) => n[0]).join('')}
                                            </AvatarFallback>
                                        </Avatar>
                                        <div className="flex-1 text-left">
                                            <p className="font-medium text-foreground">{contact.name}</p>
                                            <p className="text-xs text-muted-foreground">{contact.phone_no || contact.email || "No contact info"}</p>
                                        </div>
                                        <div className={cn(
                                            "w-6 h-6 rounded-full border-2 flex items-center justify-center transition-all",
                                            newGroupMembers.includes(String(contact.id))
                                                ? "bg-primary border-primary scale-110"
                                                : "border-border/60"
                                        )}>
                                            {newGroupMembers.includes(String(contact.id)) && (
                                                <Check className="w-4 h-4 text-primary-foreground" />
                                            )}
                                        </div>
                                    </button>
                                ))}
                            </CardContent>
                        </Card>
                    ) : null}

                    {newGroupMembers.length > 0 && (
                        <div className="mt-2">
                            <p className="text-sm font-medium text-muted-foreground mb-2">Selected Members ({newGroupMembers.length})</p>
                            <div className="flex flex-wrap gap-2">
                                {newGroupMembers.map(id => {
                                    // Try to find the name in search results or current groups (simplified)
                                    const contact = searchResults.find(u => String(u.id) === id)
                                    return (
                                        <Badge key={id} variant="secondary" className="pl-1 pr-2 py-1 gap-1 h-8 rounded-full">
                                            <Avatar className="h-6 w-6">
                                                <AvatarFallback className="text-[10px]">{contact?.name[0] || '?'}</AvatarFallback>
                                            </Avatar>
                                            <span className="max-w-[100px] truncate">{contact?.name || 'User ' + id}</span>
                                            <button onClick={() => toggleNewGroupMember(id)} className="ml-1 ios-press">
                                                <X className="w-3 h-3" />
                                            </button>
                                        </Badge>
                                    )
                                })}
                            </div>
                        </div>
                    )}
                </div>

                <Button
                    onClick={handleCreateGroup}
                    className="w-full h-12 text-base font-semibold rounded-xl ios-press"
                    disabled={!newGroupName || newGroupMembers.length === 0}
                >
                    Create Group
                </Button>
            </div>
        )
    }

    // Add Member View
    if (viewMode === "add-member" && selectedGroup) {
        return (
            <div className="flex flex-col gap-5 p-4 safe-area-top">
                <div className="flex items-center gap-3 pt-2">
                    <button onClick={() => {
                        setNewGroupMembers([])
                        setViewMode("detail")
                    }} className="p-2 -ml-2 ios-press">
                        <ArrowLeft className="w-5 h-5 text-primary" />
                    </button>
                    <h1 className="text-2xl font-semibold tracking-tight text-foreground">Add Members</h1>
                </div>

                <div className="flex flex-col gap-3">
                    <div className="relative">
                        <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-muted-foreground" />
                        <Input
                            placeholder="Search by name, phone or email..."
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                            className="pl-12 h-12 bg-muted border-0 rounded-xl"
                        />
                    </div>

                    {isSearching ? (
                        <div className="flex justify-center py-4">
                            <Loader2 className="w-6 h-6 animate-spin text-primary" />
                        </div>
                    ) : searchQuery.length > 1 && searchResults.length === 0 ? (
                        <p className="text-center text-muted-foreground py-4">No users found</p>
                    ) : searchResults.length > 0 ? (
                        <Card className="ios-shadow ios-list-inset border-0">
                            <CardContent className="p-0 divide-y divide-border/50">
                                {searchResults
                                    .filter(u => !selectedGroup.members.some(m => m.id === String(u.id)))
                                    .map((contact) => (
                                        <button
                                            key={contact.id}
                                            onClick={() => toggleNewGroupMember(String(contact.id))}
                                            className="w-full flex items-center gap-3 p-4 active:bg-muted transition-colors"
                                        >
                                            <Avatar className="h-11 w-11">
                                                <AvatarFallback className="bg-gradient-to-br from-secondary to-muted text-secondary-foreground font-medium">
                                                    {contact.name.split(' ').map((n: string) => n[0]).join('')}
                                                </AvatarFallback>
                                            </Avatar>
                                            <div className="flex-1 text-left">
                                                <p className="font-medium text-foreground">{contact.name}</p>
                                                <p className="text-xs text-muted-foreground">{contact.phone_no || contact.email || "No contact info"}</p>
                                            </div>
                                            <div className={cn(
                                                "w-6 h-6 rounded-full border-2 flex items-center justify-center transition-all",
                                                newGroupMembers.includes(String(contact.id))
                                                    ? "bg-primary border-primary scale-110"
                                                    : "border-border/60"
                                            )}>
                                                {newGroupMembers.includes(String(contact.id)) && (
                                                    <Check className="w-4 h-4 text-primary-foreground" />
                                                )}
                                            </div>
                                        </button>
                                    ))}
                            </CardContent>
                        </Card>
                    ) : null}

                    {newGroupMembers.length > 0 && (
                        <div className="mt-2">
                            <p className="text-sm font-medium text-muted-foreground mb-2">New Members ({newGroupMembers.length})</p>
                            <div className="flex flex-wrap gap-2">
                                {newGroupMembers.map(id => {
                                    const contact = searchResults.find(u => String(u.id) === id)
                                    return (
                                        <Badge key={id} variant="secondary" className="pl-1 pr-2 py-1 gap-1 h-8 rounded-full">
                                            <Avatar className="h-6 w-6">
                                                <AvatarFallback className="text-[10px]">{contact?.name[0] || '?'}</AvatarFallback>
                                            </Avatar>
                                            <span className="max-w-[100px] truncate">{contact?.name || 'User ' + id}</span>
                                            <button onClick={() => toggleNewGroupMember(id)} className="ml-1 ios-press">
                                                <X className="w-3 h-3" />
                                            </button>
                                        </Badge>
                                    )
                                })}
                            </div>
                        </div>
                    )}
                </div>

                <Button
                    onClick={handleAddMembers}
                    className="w-full h-12 text-base font-semibold rounded-xl ios-press"
                    disabled={newGroupMembers.length === 0 || isLoading}
                >
                    {isLoading ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : null}
                    Add to Group
                </Button>
            </div>
        )
    }

    // Add Expense View
    if (viewMode === "add-expense" && selectedGroup) {
        return (
            <div className="flex flex-col gap-5 p-4 safe-area-top">
                <div className="flex items-center gap-3 pt-2">
                    <button onClick={() => setViewMode("detail")} className="p-2 -ml-2 ios-press">
                        <ArrowLeft className="w-5 h-5 text-primary" />
                    </button>
                    <h1 className="text-2xl font-semibold tracking-tight text-foreground">Add Expense</h1>
                </div>

                <Input
                    placeholder="What's it for?"
                    value={expenseDesc}
                    onChange={(e) => setExpenseDesc(e.target.value)}
                    className="h-12 bg-muted border-0 rounded-xl"
                />

                <div className="relative">
                    <span className="absolute left-4 top-1/2 -translate-y-1/2 text-xl font-semibold text-muted-foreground">₹</span>
                    <Input
                        type="number"
                        placeholder="0"
                        value={expenseAmount}
                        onChange={(e) => setExpenseAmount(e.target.value)}
                        className="pl-10 text-3xl font-bold h-16 bg-muted border-0 rounded-xl tabular-nums"
                    />
                </div>

                <div>
                    <p className="font-semibold text-foreground mb-3">Paid by</p>
                    <div className="flex flex-wrap gap-2">
                        {selectedGroup.members.map((member) => (
                            <Button
                                key={member.id}
                                variant="outline"
                                size="sm"
                                onClick={() => setExpensePaidBy(member.id)}
                                className={cn(
                                    "rounded-full h-9 px-4 ios-press border-border/60",
                                    expensePaidBy === member.id && "bg-primary text-primary-foreground border-primary"
                                )}
                            >
                                {member.name}
                            </Button>
                        ))}
                    </div>
                </div>

                <div>
                    <p className="font-semibold text-foreground mb-3">Split among</p>
                    <div className="flex flex-wrap gap-2">
                        {selectedGroup.members.map((member) => (
                            <Button
                                key={member.id}
                                variant="outline"
                                size="sm"
                                onClick={() => toggleMember(member.id)}
                                className={cn(
                                    "rounded-full h-9 px-4 ios-press border-border/60",
                                    (selectedMembers.length === 0 || selectedMembers.includes(member.id)) && "bg-primary text-primary-foreground border-primary"
                                )}
                            >
                                {member.name}
                            </Button>
                        ))}
                    </div>
                    <p className="text-[13px] text-muted-foreground mt-2">
                        {selectedMembers.length === 0 ? "Split equally among all" : `Split among ${selectedMembers.length} people`}
                    </p>
                </div>

                <div>
                    <p className="font-semibold text-foreground mb-3">Category</p>
                    <div className="flex flex-wrap gap-2">
                        {CATEGORIES.slice(0, 6).map((category) => (
                            <Button
                                key={category.id}
                                variant="outline"
                                size="sm"
                                onClick={() => setExpenseCategory(category.id)}
                                className={cn(
                                    "rounded-full h-9 px-4 ios-press border-border/60",
                                    expenseCategory === category.id && "bg-primary text-primary-foreground border-primary"
                                )}
                            >
                                {category.name}
                            </Button>
                        ))}
                    </div>
                </div>

                <Button
                    onClick={handleAddExpense}
                    className="w-full h-12 text-base font-semibold rounded-xl ios-press"
                    disabled={!expenseDesc || !expenseAmount}
                >
                    Add Expense
                </Button>
            </div>
        )
    }

    // Group Detail View
    if (viewMode === "detail" && selectedGroup) {
        const balances = calculateGroupBalances(selectedGroup)
        const totalExpenses = selectedGroup.expenses.reduce((sum, e) => sum + e.amount, 0)

        return (
            <div className="flex flex-col gap-5 p-4 safe-area-top">
                <div className="flex items-center gap-3 pt-2">
                    <button onClick={() => setViewMode("list")} className="p-2 -ml-2 ios-press">
                        <ArrowLeft className="w-5 h-5 text-primary" />
                    </button>
                    <h1 className="text-2xl font-semibold tracking-tight text-foreground">{selectedGroup.name}</h1>
                </div>

                {/* Scan Bill Button - iOS style */}
                <div className="flex gap-2">
                    <Button
                        className="flex-1 gap-2 h-12 rounded-xl bg-transparent ios-shadow ios-press"
                        variant="outline"
                        onClick={() => setViewMode("bill-scanner")}
                    >
                        <ScanLine className="w-5 h-5" />
                        Scan Bill
                    </Button>
                    <Button
                        className="flex-1 gap-2 h-12 rounded-xl ios-shadow ios-press bg-gradient-to-r from-primary to-purple-500"
                        onClick={launchAgentWithDemoBill}
                    >
                        <Sparkles className="w-5 h-5" />
                        AI Split
                    </Button>
                </div>

                {/* Summary Card - iOS style */}
                <Card className="bg-gradient-to-br from-primary via-primary to-primary/90 text-primary-foreground ios-shadow-lg border-0">
                    <CardContent className="p-5">
                        <p className="text-primary-foreground/70 text-sm font-medium">Total Expenses</p>
                        <p className="text-4xl font-bold tracking-tight tabular-nums">{formatCurrency(totalExpenses)}</p>
                        <div className="flex flex-wrap gap-2 mt-4">
                            <div className="flex -space-x-2">
                                {selectedGroup.members.slice(0, 5).map((member, i) => (
                                    <Avatar key={member.id} className="h-8 w-8 border-2 border-primary">
                                        <AvatarFallback className="bg-primary-foreground/20 text-primary-foreground text-[10px] font-semibold">
                                            {member.name[0]}
                                        </AvatarFallback>
                                    </Avatar>
                                ))}
                                {selectedGroup.members.length > 5 && (
                                    <div className="h-8 w-8 rounded-full bg-primary-foreground/20 border-2 border-primary flex items-center justify-center text-primary-foreground text-[10px] font-bold">
                                        +{selectedGroup.members.length - 5}
                                    </div>
                                )}
                            </div>
                            <Button
                                variant="ghost"
                                size="sm"
                                className="h-8 rounded-full bg-primary-foreground/10 text-primary-foreground hover:bg-primary-foreground/20 ios-press px-2 ml-1"
                                onClick={() => setViewMode("add-member")}
                            >
                                <UserPlus className="w-3.5 h-3.5 mr-1.5" />
                                Add
                            </Button>
                        </div>
                    </CardContent>
                </Card>

                {/* Balances - iOS Grouped List */}
                <div>
                    <h3 className="text-lg font-semibold tracking-tight text-foreground mb-3">Balances</h3>
                    <Card className="ios-shadow ios-list-inset border-0">
                        <CardContent className="p-0 divide-y divide-border/50">
                            {balances.map((balance) => (
                                <div key={balance.memberId} className="flex items-center gap-3 p-4">
                                    <Avatar className="h-11 w-11">
                                        <AvatarFallback className="bg-gradient-to-br from-secondary to-muted text-secondary-foreground font-medium">
                                            {balance.memberName[0]}
                                        </AvatarFallback>
                                    </Avatar>
                                    <div className="flex-1">
                                        <p className="font-medium text-foreground">{balance.memberName}</p>
                                    </div>
                                    <div className="text-right">
                                        <p className={cn(
                                            "font-semibold tabular-nums",
                                            balance.amount > 0 ? "text-success" : balance.amount < 0 ? "text-destructive" : "text-muted-foreground"
                                        )}>
                                            {balance.amount > 0 ? "owes you " : balance.amount < 0 ? "you owe " : ""}
                                            {formatCurrency(Math.abs(balance.amount))}
                                        </p>
                                    </div>
                                </div>
                            ))}
                        </CardContent>
                    </Card>
                </div>

                {/* Expenses List - iOS Grouped List */}
                <div>
                    <div className="flex items-center justify-between mb-3">
                        <h3 className="text-lg font-semibold tracking-tight text-foreground">Expenses</h3>
                        <Button
                            size="sm"
                            className="h-8 rounded-full ios-press"
                            onClick={() => {
                                setSelectedMembers([])
                                setViewMode("add-expense")
                            }}
                        >
                            <Plus className="w-4 h-4 mr-1" />
                            Add
                        </Button>
                    </div>
                    <Card className="ios-shadow ios-list-inset border-0">
                        <CardContent className="p-0 divide-y divide-border/50">
                            {selectedGroup.expenses.length === 0 ? (
                                <div className="p-8 text-center text-muted-foreground">
                                    No expenses yet. Add one to get started!
                                </div>
                            ) : (
                                selectedGroup.expenses.map((expense) => {
                                    const payer = selectedGroup.members.find(m => m.id === expense.paidBy)
                                    const category = getCategoryById(expense.category)
                                    return (
                                        <div key={expense.id} className="flex items-center gap-3 p-4">
                                            <div className="w-10 h-10 rounded-xl flex items-center justify-center bg-muted">
                                                <span className="text-base font-medium text-muted-foreground">{category.name[0]}</span>
                                            </div>
                                            <div className="flex-1 min-w-0">
                                                <p className="font-medium text-foreground truncate">{expense.description}</p>
                                                <p className="text-[13px] text-muted-foreground">
                                                    {payer?.name} paid • {formatDate(expense.date)}
                                                </p>
                                            </div>
                                            <span className="font-semibold text-foreground tabular-nums">{formatCurrency(expense.amount)}</span>
                                        </div>
                                    )
                                })
                            )}
                        </CardContent>
                    </Card>
                </div>
            </div>
        )
    }

    // Groups List View
    return (
        <div className="flex flex-col gap-5 p-4 safe-area-top">
            <div className="flex items-center justify-between pt-2">
                <h1 className="text-2xl font-semibold tracking-tight text-foreground">Expense Groups</h1>
                <Button size="sm" className="h-8 rounded-full ios-press" onClick={() => setViewMode("create-group")}>
                    <Plus className="w-4 h-4 mr-1" />
                    New Group
                </Button>
            </div>

            {isLoading ? (
                <div className="flex flex-col items-center justify-center py-16">
                    <Loader2 className="w-10 h-10 animate-spin text-primary mb-4" />
                    <p className="text-muted-foreground">Loading groups...</p>
                </div>
            ) : groups.length === 0 ? (
                <Card className="ios-shadow border-0">
                    <CardContent className="p-8 text-center">
                        <div className="w-16 h-16 rounded-2xl bg-muted flex items-center justify-center mx-auto mb-4">
                            <Users className="w-8 h-8 text-muted-foreground" />
                        </div>
                        <p className="text-muted-foreground mb-4">No groups yet</p>
                        <Button className="rounded-xl ios-press" onClick={() => setViewMode("create-group")}>
                            Create your first group
                        </Button>
                    </CardContent>
                </Card>
            ) : (
                <div className="flex flex-col gap-3">
                    {groups.map((group) => {
                        const balances = calculateGroupBalances(group)
                        const youOwe = balances.filter(b => b.amount < 0).reduce((sum, b) => sum + Math.abs(b.amount), 0)
                        const owedToYou = balances.filter(b => b.amount > 0).reduce((sum, b) => sum + b.amount, 0)

                        return (
                            <Card
                                key={group.id}
                                className="ios-shadow border-0 ios-press"
                                onClick={() => handleGroupClick(group)}
                            >
                                <CardContent className="p-4">
                                    <div className="flex items-center gap-3">
                                        <div className="w-12 h-12 rounded-2xl bg-primary/10 flex items-center justify-center">
                                            <Users className="w-6 h-6 text-primary" />
                                        </div>
                                        <div className="flex-1 min-w-0">
                                            <p className="font-semibold text-foreground">{group.name}</p>
                                            <p className="text-[13px] text-muted-foreground">
                                                {group.members.length} members • {group.expenses.length} expenses
                                            </p>
                                        </div>
                                        <ChevronRight className="w-5 h-5 text-muted-foreground/50" />
                                    </div>
                                    {(youOwe > 0 || owedToYou > 0) && (
                                        <div className="flex gap-3 mt-3 pt-3 border-t border-border/50">
                                            {owedToYou > 0 && (
                                                <Badge variant="secondary" className="bg-success/15 text-success border-0 font-medium rounded-full">
                                                    You get {formatCurrency(owedToYou)}
                                                </Badge>
                                            )}
                                            {youOwe > 0 && (
                                                <Badge variant="secondary" className="bg-destructive/15 text-destructive border-0 font-medium rounded-full">
                                                    You owe {formatCurrency(youOwe)}
                                                </Badge>
                                            )}
                                        </div>
                                    )}
                                </CardContent>
                            </Card>
                        )
                    })}
                </div>
            )}
        </div>
    )
}
