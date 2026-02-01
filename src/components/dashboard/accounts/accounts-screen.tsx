"use client"

import { useState, useEffect } from "react"
import {
    Plus,
    ArrowUpRight,
    ArrowDownLeft,
    Filter,
    Search,
    Calendar,
    ArrowLeft,
    Wallet,
    CreditCard,
    Building2,
    PiggyBank,
    Loader2,
    LogOut
} from "lucide-react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Badge } from "@/components/ui/badge"
import {
    formatCurrency,
    formatDate,
    getCategoryById,
    CATEGORIES,
    generateId,
} from "@/lib/store"
import { cn } from "@/lib/utils"
import { useAuth } from "@/context/AuthContext"
import { getExpenses, createExpense } from "@/lib/supabase"
import type { Expense } from "@/lib/supabase/database.types"

type ViewMode = "overview" | "transactions" | "add-transaction"
type TransactionFilter = "all" | "credit" | "debit"

interface Account {
    id: string
    name: string
    type: "bank" | "wallet" | "card" | "savings"
    balance: number
    icon: typeof Wallet
}

// These are still mock but based more on the user's specific state
// In a real app, these would also come from a DB table like 'accounts'
const ACCOUNTS: Account[] = [
    { id: "1", name: "Main Account", type: "bank", balance: 45250, icon: Building2 },
    { id: "2", name: "PayFlow Wallet", type: "wallet", balance: 2500, icon: Wallet },
    { id: "3", name: "Credit Card", type: "card", balance: -8500, icon: CreditCard },
    { id: "4", name: "Savings", type: "savings", balance: 125000, icon: PiggyBank },
]

export function AccountsScreen() {
    const { user, logout } = useAuth()
    const [viewMode, setViewMode] = useState<ViewMode>("overview")
    const [transactions, setTransactions] = useState<Expense[]>([])
    const [isLoading, setIsLoading] = useState(true)
    const [filter, setFilter] = useState<TransactionFilter>("all")
    const [searchQuery, setSearchQuery] = useState("")
    const [selectedCategory, setSelectedCategory] = useState<string | null>(null)

    // ... (rest of the state and effects)

    // Add transaction form state
    const [transactionType, setTransactionType] = useState<"credit" | "debit">("debit")
    const [amount, setAmount] = useState("")
    const [description, setDescription] = useState("")
    const [category, setCategory] = useState("food")

    useEffect(() => {
        async function loadTransactions() {
            setIsLoading(true)
            try {
                const data = await getExpenses()
                setTransactions(data)
            } catch (error) {
                console.error("Failed to load transactions:", error)
            } finally {
                setIsLoading(false)
            }
        }
        loadTransactions()
    }, [])

    const totalBalance = ACCOUNTS.reduce((sum, acc) => sum + acc.balance, 0)

    const filteredTransactions = transactions
        .filter(t => {
            const isCredit = t.owed_to === user?.id
            const type = isCredit ? "credit" : "debit"
            return filter === "all" || type === filter
        })
        .filter(t => !selectedCategory || t.category === selectedCategory)
        .filter(t =>
            t.item.toLowerCase().includes(searchQuery.toLowerCase()) ||
            t.category?.toLowerCase().includes(searchQuery.toLowerCase())
        )

    const handleAddTransaction = async () => {
        if (!amount || !description || !user) return

        setIsLoading(true)
        try {
            const newTx = await createExpense({
                amount: Number.parseFloat(amount),
                item: description,
                category,
                owed_by: user.id,
                owed_to: transactionType === "credit" ? user.id : 0, // Simplified for personal transactions
                group_id: null,
                is_settled: false,
                split_data: {}
            })

            if (newTx) {
                setTransactions([newTx, ...transactions])
                setAmount("")
                setDescription("")
                setCategory("food")
                setViewMode("transactions")
            }
        } catch (error) {
            console.error("Failed to add transaction:", error)
        } finally {
            setIsLoading(false)
        }
    }

    // Group transactions by date
    const groupedTransactions = filteredTransactions.reduce((groups, transaction) => {
        const date = new Date(transaction.created_at).toLocaleDateString('en-IN', {
            day: 'numeric',
            month: 'long',
            year: 'numeric'
        })
        if (!groups[date]) {
            groups[date] = []
        }
        groups[date].push(transaction)
        return groups
    }, {} as Record<string, Expense[]>)

    // Add Transaction View
    if (viewMode === "add-transaction") {
        return (
            <div className="flex flex-col gap-5 p-4 safe-area-top">
                <div className="flex items-center gap-3 pt-2">
                    <button onClick={() => setViewMode("transactions")} className="p-2 -ml-2 ios-press">
                        <ArrowLeft className="w-5 h-5 text-primary" />
                    </button>
                    <h1 className="text-2xl font-semibold tracking-tight text-foreground">Add Transaction</h1>
                </div>

                {/* Transaction Type Toggle - iOS Segmented Control */}
                <div className="flex gap-1 p-1 bg-muted rounded-xl ios-segment">
                    <Button
                        variant="ghost"
                        className={cn(
                            "flex-1 rounded-lg h-10 ios-press",
                            transactionType === "debit" ? "bg-destructive text-destructive-foreground shadow-sm" : "text-muted-foreground hover:bg-transparent"
                        )}
                        onClick={() => setTransactionType("debit")}
                    >
                        <ArrowUpRight className="w-4 h-4 mr-2" />
                        Expense
                    </Button>
                    <Button
                        variant="ghost"
                        className={cn(
                            "flex-1 rounded-lg h-10 ios-press",
                            transactionType === "credit" ? "bg-success text-success-foreground shadow-sm" : "text-muted-foreground hover:bg-transparent"
                        )}
                        onClick={() => setTransactionType("credit")}
                    >
                        <ArrowDownLeft className="w-4 h-4 mr-2" />
                        Income
                    </Button>
                </div>

                <div className="relative">
                    <span className="absolute left-4 top-1/2 -translate-y-1/2 text-2xl font-bold text-muted-foreground">₹</span>
                    <Input
                        type="number"
                        placeholder="0"
                        value={amount}
                        onChange={(e) => setAmount(e.target.value)}
                        className="text-center text-4xl font-bold h-20 pl-12 bg-muted border-0 rounded-2xl tabular-nums"
                    />
                </div>

                <Input
                    placeholder="Description (e.g., Coffee at Starbucks)"
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    className="h-12 bg-muted border-0 rounded-xl"
                />

                <div>
                    <p className="font-semibold text-foreground mb-3">Category</p>
                    <div className="flex flex-wrap gap-2">
                        {CATEGORIES.map((cat) => (
                            <Button
                                key={cat.id}
                                variant="outline"
                                size="sm"
                                onClick={() => setCategory(cat.id)}
                                className={cn(
                                    "rounded-full h-9 px-4 ios-press border-border/60",
                                    category === cat.id && "bg-primary text-primary-foreground border-primary"
                                )}
                            >
                                {cat.name}
                            </Button>
                        ))}
                    </div>
                </div>

                <Button
                    onClick={handleAddTransaction}
                    className="w-full h-14 text-lg font-semibold rounded-2xl ios-press mt-4"
                    disabled={!amount || !description || isLoading}
                >
                    {isLoading ? <Loader2 className="w-5 h-5 animate-spin mr-2" /> : null}
                    Add {transactionType === "credit" ? "Income" : "Expense"}
                </Button>
            </div>
        )
    }

    // Transactions View
    if (viewMode === "transactions") {
        return (
            <div className="flex flex-col gap-5 p-4 safe-area-top">
                <div className="flex items-center gap-3 pt-2">
                    <button onClick={() => setViewMode("overview")} className="p-2 -ml-2 ios-press">
                        <ArrowLeft className="w-5 h-5 text-primary" />
                    </button>
                    <h1 className="text-2xl font-semibold tracking-tight text-foreground">All Transactions</h1>
                </div>

                {/* iOS Search Bar */}
                <div className="flex gap-2">
                    <div className="relative flex-1">
                        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                        <Input
                            placeholder="Search transactions"
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                            className="pl-9 h-11 bg-muted border-0 rounded-xl"
                        />
                    </div>
                    <Button variant="outline" size="icon" className="h-11 w-11 rounded-xl border-border/60 ios-press bg-transparent">
                        <Calendar className="w-4 h-4" />
                    </Button>
                </div>

                {/* Filter Chips - iOS style */}
                <div className="flex gap-2 overflow-x-auto pb-2 -mx-4 px-4 scrollbar-hide">
                    {(["all", "debit", "credit"] as const).map((f) => (
                        <Button
                            key={f}
                            variant="outline"
                            size="sm"
                            onClick={() => setFilter(f)}
                            className={cn(
                                "rounded-full shrink-0 capitalize h-8 px-4 ios-press border-border/60",
                                filter === f && "bg-primary text-primary-foreground border-primary"
                            )}
                        >
                            {f === "all" ? "All" : f === "debit" ? "Expenses" : "Income"}
                        </Button>
                    ))}
                    {CATEGORIES.slice(0, 4).map((cat) => (
                        <Button
                            key={cat.id}
                            variant="outline"
                            size="sm"
                            onClick={() => setSelectedCategory(selectedCategory === cat.id ? null : cat.id)}
                            className={cn(
                                "rounded-full shrink-0 h-8 px-4 ios-press border-border/60",
                                selectedCategory === cat.id && "bg-primary text-primary-foreground border-primary"
                            )}
                        >
                            {cat.name}
                        </Button>
                    ))}
                </div>

                {/* Transactions List - iOS Grouped List */}
                <div className="flex flex-col gap-4">
                    {isLoading ? (
                        <div className="flex flex-col items-center justify-center py-20">
                            <Loader2 className="w-10 h-10 animate-spin text-primary mb-4" />
                            <p className="text-muted-foreground">Loading transactions...</p>
                        </div>
                    ) : filteredTransactions.length === 0 ? (
                        <div className="text-center py-20 text-muted-foreground">
                            No transactions found
                        </div>
                    ) : (
                        Object.entries(groupedTransactions).map(([date, txns]) => (
                            <div key={date}>
                                <p className="text-sm font-medium text-muted-foreground mb-2 px-1">{date}</p>
                                <Card className="ios-shadow ios-list-inset border-0">
                                    <CardContent className="p-0 divide-y divide-border/50">
                                        {txns.map((transaction) => {
                                            const cat = CATEGORIES.find(c => c.id === transaction.category) || CATEGORIES[0]
                                            const isCredit = transaction.owed_to === user?.id
                                            return (
                                                <div key={transaction.id} className="flex items-center gap-3 p-4">
                                                    <div className={cn(
                                                        "w-10 h-10 rounded-xl flex items-center justify-center",
                                                        isCredit ? "bg-success/15" : "bg-muted"
                                                    )}>
                                                        {isCredit ? (
                                                            <ArrowDownLeft className="w-5 h-5 text-success" />
                                                        ) : (
                                                            <ArrowUpRight className="w-5 h-5 text-muted-foreground" />
                                                        )}
                                                    </div>
                                                    <div className="flex-1 min-w-0">
                                                        <p className="font-medium text-foreground truncate">{transaction.item}</p>
                                                        <p className="text-[13px] text-muted-foreground">{cat.name}</p>
                                                    </div>
                                                    <span className={cn(
                                                        "font-semibold tabular-nums",
                                                        isCredit ? "text-success" : "text-foreground"
                                                    )}>
                                                        {isCredit ? '+' : '-'}{formatCurrency(transaction.amount)}
                                                    </span>
                                                </div>
                                            )
                                        })}
                                    </CardContent>
                                </Card>
                            </div>
                        ))
                    )}
                </div>

                {/* Floating Add Button - iOS style */}
                <Button
                    onClick={() => setViewMode("add-transaction")}
                    className="fixed bottom-28 right-4 w-14 h-14 rounded-full ios-shadow-lg ios-press"
                >
                    <Plus className="w-6 h-6" />
                </Button>
            </div>
        )
    }

    // Overview View
    return (
        <div className="flex flex-col gap-5 p-4 safe-area-top">
            <div className="flex items-center justify-between pt-2">
                <h1 className="text-2xl font-semibold tracking-tight text-foreground">Accounts</h1>
                <Button
                    variant="ghost"
                    size="icon"
                    onClick={logout}
                    className="h-10 w-10 rounded-full text-muted-foreground hover:text-destructive hover:bg-destructive/10 ios-press"
                >
                    <LogOut className="h-5 w-5" />
                </Button>
            </div>

            {/* Total Balance - iOS style */}
            <Card className="bg-gradient-to-br from-primary via-primary to-primary/90 text-primary-foreground overflow-hidden relative ios-shadow-lg border-0">
                <div className="absolute top-0 right-0 w-40 h-40 rounded-full bg-white/10 -mr-12 -mt-12 blur-2xl" />
                <CardContent className="p-6 relative">
                    <p className="text-primary-foreground/70 text-sm font-medium mb-1">Total Balance</p>
                    <h2 className="text-4xl font-bold tracking-tight mb-2 tabular-nums">{formatCurrency(totalBalance)}</h2>
                    <p className="text-primary-foreground/60 text-sm">Across {ACCOUNTS.length} accounts</p>
                </CardContent>
            </Card>

            {/* Account Cards - iOS style */}
            <div>
                <h3 className="text-lg font-semibold tracking-tight text-foreground mb-3">Your Accounts</h3>
                <div className="flex flex-col gap-3">
                    {ACCOUNTS.map((account) => {
                        const Icon = account.icon
                        return (
                            <Card key={account.id} className="ios-shadow border-0 ios-press">
                                <CardContent className="p-4 flex items-center gap-4">
                                    <div className={cn(
                                        "w-12 h-12 rounded-2xl flex items-center justify-center",
                                        account.type === "bank" && "bg-chart-1/15 text-chart-1",
                                        account.type === "wallet" && "bg-chart-2/15 text-chart-2",
                                        account.type === "card" && "bg-chart-4/15 text-chart-4",
                                        account.type === "savings" && "bg-chart-3/15 text-chart-3",
                                    )}>
                                        <Icon className="w-6 h-6" />
                                    </div>
                                    <div className="flex-1">
                                        <p className="font-medium text-foreground">{account.name}</p>
                                        <p className="text-[13px] text-muted-foreground capitalize">{account.type}</p>
                                    </div>
                                    <p className={cn(
                                        "font-semibold text-lg tabular-nums",
                                        account.balance < 0 ? "text-destructive" : "text-foreground"
                                    )}>
                                        {formatCurrency(account.balance)}
                                    </p>
                                </CardContent>
                            </Card>
                        )
                    })}
                </div>
            </div>

            {/* Quick Stats - iOS style */}
            <div className="grid grid-cols-2 gap-3">
                <Card className="ios-shadow border-0">
                    <CardContent className="p-4">
                        <p className="text-sm text-muted-foreground mb-1">Total Debt</p>
                        <p className="text-xl font-semibold text-destructive tabular-nums">
                            {formatCurrency(transactions.filter(t => t.owed_to !== user?.id).reduce((s, t) => s + t.amount, 0))}
                        </p>
                        <p className="text-[11px] text-muted-foreground">to others</p>
                    </CardContent>
                </Card>
                <Card className="ios-shadow border-0">
                    <CardContent className="p-4">
                        <p className="text-sm text-muted-foreground mb-1">Savings Rate</p>
                        <p className="text-xl font-semibold text-success tabular-nums">32%</p>
                        <p className="text-[11px] text-muted-foreground">estimated</p>
                    </CardContent>
                </Card>
            </div>

            {/* Recent Activity - iOS Grouped List */}
            <div>
                <div className="flex items-center justify-between mb-3">
                    <h3 className="text-lg font-semibold tracking-tight text-foreground">Recent Activity</h3>
                    <Button
                        variant="ghost"
                        size="sm"
                        className="text-primary text-sm font-medium h-auto p-0 hover:bg-transparent"
                        onClick={() => setViewMode("transactions")}
                    >
                        See All
                    </Button>
                </div>
                <Card className="ios-shadow ios-list-inset border-0">
                    <CardContent className="p-0 divide-y divide-border/50">
                        {isLoading ? (
                            <div className="flex justify-center py-8">
                                <Loader2 className="w-6 h-6 animate-spin text-primary" />
                            </div>
                        ) : transactions.length === 0 ? (
                            <div className="p-8 text-center text-muted-foreground">
                                No activity yet
                            </div>
                        ) : (
                            transactions.slice(0, 4).map((transaction) => {
                                const cat = CATEGORIES.find(c => c.id === transaction.category) || CATEGORIES[0]
                                const isCredit = transaction.owed_to === user?.id
                                return (
                                    <div key={transaction.id} className="flex items-center gap-3 p-4">
                                        <div className={cn(
                                            "w-10 h-10 rounded-xl flex items-center justify-center",
                                            isCredit ? "bg-success/15" : "bg-muted"
                                        )}>
                                            {isCredit ? (
                                                <ArrowDownLeft className="w-5 h-5 text-success" />
                                            ) : (
                                                <ArrowUpRight className="w-5 h-5 text-muted-foreground" />
                                            )}
                                        </div>
                                        <div className="flex-1 min-w-0">
                                            <p className="font-medium text-foreground truncate">{transaction.item}</p>
                                            <p className="text-[13px] text-muted-foreground">{formatDate(transaction.created_at)}</p>
                                        </div>
                                        <span className={cn(
                                            "font-semibold tabular-nums",
                                            isCredit ? "text-success" : "text-foreground"
                                        )}>
                                            {isCredit ? '+' : '-'}{formatCurrency(transaction.amount)}
                                        </span>
                                    </div>
                                )
                            })
                        )}
                    </CardContent>
                </Card>
            </div>

            {/* Add Transaction Button - iOS style */}
            <Button
                className="w-full h-12 rounded-xl font-semibold ios-press"
                onClick={() => setViewMode("add-transaction")}
            >
                <Plus className="w-4 h-4 mr-2" />
                Add Transaction
            </Button>
        </div>
    )
}
