"use client"

import { useState, useEffect } from "react"
import { useRouter } from "next/navigation"
import { ArrowDownLeft, ArrowUpRight, QrCode, History, Smartphone, CreditCard, Zap, Shield, Loader2, LogOut } from "lucide-react"
import { Card, CardContent } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import { formatCurrency, formatDate, getCategoryById } from "@/lib/store"
import { useAuth } from "@/context/AuthContext"
import { getInteractedUsers, getExpenses } from "@/lib/supabase"
import type { User, Expense } from "@/lib/supabase/database.types"

export function HomeScreen() {
    const router = useRouter()
    const { user, logout } = useAuth()
    const [contacts, setContacts] = useState<User[]>([])
    const [transactions, setTransactions] = useState<Expense[]>([])
    const [isLoading, setIsLoading] = useState(true)

    useEffect(() => {
        async function loadData() {
            if (!user) return
            setIsLoading(true)
            try {
                const [usersData, expensesData] = await Promise.all([
                    getInteractedUsers(user.id),
                    getExpenses(),
                ])
                setContacts(usersData)
                setTransactions(expensesData.slice(0, 5))
            } catch (error) {
                console.error('Failed to load data:', error)
            } finally {
                setIsLoading(false)
            }
        }
        loadData()
    }, [user])

    const handlePayClick = () => {
        router.push("/payments")
    }

    return (
        <div className="flex flex-col gap-5 p-4 safe-area-top">
            {/* Header */}
            <div className="flex items-center justify-between pt-2">
                <div>
                    <p className="text-muted-foreground text-sm font-medium">Welcome back,</p>
                    <h1 className="text-2xl font-semibold tracking-tight text-foreground">{user?.name || 'User'}</h1>
                </div>
                <div className="flex items-center gap-3">
                    <Button
                        variant="ghost"
                        size="icon"
                        onClick={logout}
                        className="h-10 w-10 rounded-full text-muted-foreground hover:text-destructive hover:bg-destructive/10 ios-press"
                    >
                        <LogOut className="h-5 w-5" />
                    </Button>
                    <Avatar className="h-11 w-11 ios-shadow">
                        <AvatarFallback className="bg-gradient-to-br from-primary to-primary/80 text-primary-foreground font-semibold">
                            {user?.name?.split(' ').map(n => n[0]).join('') || 'U'}
                        </AvatarFallback>
                    </Avatar>
                </div>
            </div>

            {/* Balance Card - iOS style */}
            <Card className="bg-gradient-to-br from-primary via-primary to-primary/90 text-primary-foreground overflow-hidden relative ios-shadow-lg border-0">
                <div className="absolute top-0 right-0 w-40 h-40 rounded-full bg-white/10 -mr-12 -mt-12 blur-2xl" />
                <div className="absolute bottom-0 left-0 w-32 h-32 rounded-full bg-white/5 -ml-10 -mb-10 blur-xl" />
                <CardContent className="p-6 relative">
                    <p className="text-primary-foreground/70 text-sm font-medium mb-1">Available Balance</p>
                    <h2 className="text-4xl font-bold tracking-tight mb-5">{formatCurrency(0)}</h2>
                    <div className="flex gap-3">
                        <Button
                            variant="secondary"
                            size="default"
                            className="flex-1 bg-white/20 hover:bg-white/30 text-primary-foreground border-0 h-11 rounded-xl ios-press"
                            onClick={handlePayClick}
                        >
                            <ArrowUpRight className="w-4 h-4 mr-2" />
                            Send
                        </Button>
                        <Button
                            variant="secondary"
                            size="default"
                            className="flex-1 bg-white/20 hover:bg-white/30 text-primary-foreground border-0 h-11 rounded-xl ios-press"
                        >
                            <ArrowDownLeft className="w-4 h-4 mr-2" />
                            Request
                        </Button>
                    </div>
                </CardContent>
            </Card>

            {/* Quick Actions - iOS Grid */}
            <div className="grid grid-cols-4 gap-3">
                {[
                    { icon: QrCode, label: "Scan QR", color: "bg-chart-1" },
                    { icon: Smartphone, label: "Mobile", color: "bg-chart-2" },
                    { icon: CreditCard, label: "Cards", color: "bg-chart-3" },
                    { icon: History, label: "History", color: "bg-chart-4" },
                ].map((action) => (
                    <button
                        key={action.label}
                        className="flex flex-col items-center gap-2 p-3 rounded-2xl bg-card ios-shadow ios-press transition-all"
                    >
                        <div className={`w-11 h-11 rounded-xl flex items-center justify-center ${action.color}`}>
                            <action.icon className="w-5 h-5 text-white" />
                        </div>
                        <span className="text-[11px] font-medium text-foreground">{action.label}</span>
                    </button>
                ))}
            </div>

            {/* Recent Contacts - iOS style */}
            <div>
                <div className="flex items-center justify-between mb-3">
                    <h3 className="text-lg font-semibold tracking-tight text-foreground">Recent Contacts</h3>
                    <Button variant="ghost" size="sm" className="text-primary text-sm font-medium h-auto p-0 hover:bg-transparent">
                        See All
                    </Button>
                </div>
                {isLoading ? (
                    <div className="flex justify-center py-4">
                        <Loader2 className="w-6 h-6 animate-spin text-primary" />
                    </div>
                ) : contacts.length === 0 ? (
                    <p className="text-muted-foreground text-center py-4">No contacts yet</p>
                ) : (
                    <div className="flex gap-4 overflow-x-auto pb-2 -mx-4 px-4 scrollbar-hide">
                        {contacts.map((contact) => (
                            <button
                                key={contact.id}
                                onClick={handlePayClick}
                                className="flex flex-col items-center gap-2 min-w-[68px] ios-press"
                            >
                                <Avatar className="h-14 w-14 ios-shadow">
                                    <AvatarFallback className="bg-gradient-to-br from-secondary to-muted text-secondary-foreground font-medium">
                                        {contact.name.split(' ').map(n => n[0]).join('')}
                                    </AvatarFallback>
                                </Avatar>
                                <span className="text-[11px] text-foreground font-medium text-center truncate w-full">
                                    {contact.name.split(' ')[0]}
                                </span>
                            </button>
                        ))}
                    </div>
                )}
            </div>

            {/* Recent Transactions - iOS Grouped List */}
            <div>
                <div className="flex items-center justify-between mb-3">
                    <h3 className="text-lg font-semibold tracking-tight text-foreground">Recent Transactions</h3>
                    <Button
                        variant="ghost"
                        size="sm"
                        className="text-primary text-sm font-medium h-auto p-0 hover:bg-transparent"
                        onClick={() => router.push("/accounts")}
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
                                No transactions yet
                            </div>
                        ) : (
                            transactions.map((tx) => {
                                const isCredit = tx.owed_to === user?.id
                                return (
                                    <div key={tx.id} className="flex items-center gap-3 p-4 ios-press">
                                        <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${isCredit ? 'bg-success/15' : 'bg-muted'}`}>
                                            {isCredit ? (
                                                <ArrowDownLeft className="w-5 h-5 text-success" />
                                            ) : (
                                                <ArrowUpRight className="w-5 h-5 text-muted-foreground" />
                                            )}
                                        </div>
                                        <div className="flex-1 min-w-0">
                                            <p className="font-medium text-foreground truncate">{tx.item}</p>
                                            <p className="text-[13px] text-muted-foreground">{formatDate(tx.created_at)}</p>
                                        </div>
                                        <span className={`font-semibold tabular-nums ${isCredit ? 'text-success' : 'text-foreground'}`}>
                                            {isCredit ? '+' : '-'}{formatCurrency(tx.amount)}
                                        </span>
                                    </div>
                                )
                            })
                        )}
                    </CardContent>
                </Card>
            </div>

            {/* Promo Banner - iOS style */}
            <Card className="bg-gradient-to-br from-accent to-accent/85 text-accent-foreground ios-shadow border-0">
                <CardContent className="p-4 flex items-center gap-4">
                    <div className="w-12 h-12 rounded-2xl bg-white/20 flex items-center justify-center">
                        <Shield className="w-6 h-6" />
                    </div>
                    <div className="flex-1">
                        <p className="font-semibold tracking-tight">Your payments are secured</p>
                        <p className="text-[13px] text-accent-foreground/70">256-bit encryption enabled</p>
                    </div>
                    <Zap className="w-5 h-5 text-accent-foreground/60" />
                </CardContent>
            </Card>
        </div>
    )
}
