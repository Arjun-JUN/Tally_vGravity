"use client"

import { useState, useEffect } from "react"
import { useRouter } from "next/navigation"
import { ArrowLeft, Users, TrendingUp, ArrowUpRight, ArrowDownLeft, ChevronRight, Loader2 } from "lucide-react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import { Badge } from "@/components/ui/badge"
import {
    PieChart,
    Pie,
    Cell,
    ResponsiveContainer,
    BarChart,
    Bar,
    XAxis,
    YAxis,
    CartesianGrid,
} from "recharts"
import {
    ChartContainer,
    ChartTooltip,
    ChartTooltipContent,
} from "@/components/ui/chart"
import {
    formatCurrency,
} from "@/lib/store"
import { cn } from "@/lib/utils"
import { useAuth } from "@/context/AuthContext"
import { getGroups, getExpenses, getUsers } from "@/lib/supabase"
import type { Group, Expense, User } from "@/lib/supabase/database.types"

const CHART_COLORS = [
    "#6366f1",
    "#22c55e",
    "#f59e0b",
    "#ec4899",
    "#06b6d4",
]

interface GroupWithStats extends Group {
    expenses: Expense[]
    youOwe: number
    owedToYou: number
}

export function GroupAnalyticsScreen() {
    const router = useRouter()
    const { user } = useAuth()
    const [isLoading, setIsLoading] = useState(true)
    const [groupsData, setGroupsData] = useState<GroupWithStats[]>([])
    const [allUsers, setAllUsers] = useState<User[]>([])

    useEffect(() => {
        async function loadData() {
            if (!user) return
            setIsLoading(true)
            try {
                const [groups, users] = await Promise.all([
                    getGroups(),
                    getUsers()
                ])
                setAllUsers(users)

                const enrichedGroups = await Promise.all(groups.map(async (group) => {
                    const expenses = await getExpenses(group.id)

                    // Simple balance calculation (similar to groups-screen)
                    let youOwe = 0
                    let owedToYou = 0

                    expenses.forEach((exp: Expense) => {
                        const splitData = exp.split_data as Record<string, number> || {}
                        const yourShare = splitData[user.id] || 0

                        if (exp.owed_to === user.id) {
                            // You paid, others owe you
                            owedToYou += (exp.amount - yourShare)
                        } else if (yourShare > 0) {
                            // Someone else paid, you owe them
                            youOwe += yourShare
                        }
                    })

                    return {
                        ...group,
                        expenses,
                        youOwe,
                        owedToYou
                    }
                }))

                setGroupsData(enrichedGroups)
            } catch (error) {
                console.error("Failed to load group analytics:", error)
            } finally {
                setIsLoading(false)
            }
        }
        loadData()
    }, [user])

    const totalOwedToYou = groupsData.reduce((sum, g) => sum + g.owedToYou, 0)
    const totalYouOwe = groupsData.reduce((sum, g) => sum + g.youOwe, 0)
    const totalGroupExpenses = groupsData.reduce((sum, g) => sum + g.expenses.reduce((s, e) => s + e.amount, 0), 0)

    const groupExpenseData = groupsData.map((group, index) => ({
        name: `Group ${group.id}`,
        value: group.expenses.reduce((sum, exp) => sum + exp.amount, 0),
        color: CHART_COLORS[index % CHART_COLORS.length],
    })).filter(g => g.value > 0)

    // Monthly group spending (mocking trend but using real current total)
    const monthlyGroupSpending = [
        { month: "Oct", amount: 12000 },
        { month: "Nov", amount: 6800 },
        { month: "Dec", amount: 15500 },
        { month: "Jan", amount: totalGroupExpenses },
    ]

    if (isLoading) {
        return (
            <div className="flex flex-col items-center justify-center min-h-[80vh]">
                <Loader2 className="w-10 h-10 animate-spin text-primary mb-4" />
                <p className="text-muted-foreground">Calculating group balances...</p>
            </div>
        )
    }

    return (
        <div className="flex flex-col gap-5 p-4 safe-area-top">
            <div className="flex items-center gap-3 pt-2">
                <button onClick={() => router.push("/analytics")} className="p-2 -ml-2 ios-press">
                    <ArrowLeft className="w-5 h-5 text-primary" />
                </button>
                <h1 className="text-2xl font-semibold tracking-tight text-foreground">Group Analytics</h1>
            </div>

            <div className="grid grid-cols-2 gap-3">
                <Card className="ios-shadow border-0">
                    <CardContent className="p-4">
                        <div className="flex items-center gap-2 mb-2">
                            <div className="w-9 h-9 rounded-xl bg-success/15 flex items-center justify-center">
                                <ArrowDownLeft className="w-4 h-4 text-success" />
                            </div>
                            <span className="text-sm text-muted-foreground">Owed to you</span>
                        </div>
                        <p className="text-2xl font-bold text-success tabular-nums">{formatCurrency(totalOwedToYou)}</p>
                    </CardContent>
                </Card>

                <Card className="ios-shadow border-0">
                    <CardContent className="p-4">
                        <div className="flex items-center gap-2 mb-2">
                            <div className="w-9 h-9 rounded-xl bg-destructive/15 flex items-center justify-center">
                                <ArrowUpRight className="w-4 h-4 text-destructive" />
                            </div>
                            <span className="text-sm text-muted-foreground">You owe</span>
                        </div>
                        <p className="text-2xl font-bold text-destructive tabular-nums">{formatCurrency(totalYouOwe)}</p>
                    </CardContent>
                </Card>
            </div>

            <Card className="bg-gradient-to-br from-primary via-primary to-primary/90 text-primary-foreground ios-shadow-lg border-0">
                <CardContent className="p-5">
                    <p className="text-primary-foreground/70 text-sm font-medium">Net Balance</p>
                    <p className="text-4xl font-bold tracking-tight tabular-nums">
                        {totalOwedToYou - totalYouOwe >= 0 ? "+" : ""}{formatCurrency(totalOwedToYou - totalYouOwe)}
                    </p>
                    <p className="text-primary-foreground/60 text-sm mt-2">
                        {totalOwedToYou - totalYouOwe >= 0 ? "You're in good standing!" : "You have some pending dues"}
                    </p>
                </CardContent>
            </Card>

            {groupExpenseData.length > 0 && (
                <Card className="ios-shadow border-0">
                    <CardHeader className="pb-2">
                        <CardTitle className="text-base font-semibold">Expenses by Group</CardTitle>
                    </CardHeader>
                    <CardContent>
                        <div className="flex items-center gap-4">
                            <div className="h-[140px] w-[140px]">
                                <ResponsiveContainer width="100%" height="100%">
                                    <PieChart>
                                        <Pie
                                            data={groupExpenseData}
                                            cx="50%"
                                            cy="50%"
                                            innerRadius={40}
                                            outerRadius={60}
                                            paddingAngle={2}
                                            dataKey="value"
                                            nameKey="name"
                                        >
                                            {groupExpenseData.map((entry, index) => (
                                                <Cell key={`cell-${index}`} fill={entry.color} />
                                            ))}
                                        </Pie>
                                        <ChartTooltip
                                            content={<ChartTooltipContent nameKey="name" />}
                                            formatter={(value) => formatCurrency(value as number)}
                                        />
                                    </PieChart>
                                </ResponsiveContainer>
                            </div>
                            <div className="flex-1 flex flex-col gap-2">
                                {groupExpenseData.map((item) => (
                                    <div key={item.name} className="flex items-center gap-2">
                                        <div
                                            className="w-2.5 h-2.5 rounded-full"
                                            style={{ backgroundColor: item.color }}
                                        />
                                        <span className="text-[11px] text-muted-foreground flex-1 truncate">{item.name}</span>
                                        <span className="text-[11px] font-medium text-foreground">{formatCurrency(item.value)}</span>
                                    </div>
                                ))}
                            </div>
                        </div>
                    </CardContent>
                </Card>
            )}

            <Card className="ios-shadow border-0">
                <CardHeader className="pb-2">
                    <CardTitle className="text-base font-semibold">Monthly Group Expenses</CardTitle>
                </CardHeader>
                <CardContent>
                    <div className="h-[160px]">
                        <ResponsiveContainer width="100%" height="100%">
                            <BarChart data={monthlyGroupSpending}>
                                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e5e7eb" />
                                <XAxis
                                    dataKey="month"
                                    axisLine={false}
                                    tickLine={false}
                                    tick={{ fontSize: 11, fill: "#6b7280" }}
                                />
                                <YAxis hide />
                                <ChartTooltip
                                    content={<ChartTooltipContent />}
                                    formatter={(value) => formatCurrency(value as number)}
                                />
                                <Bar
                                    dataKey="amount"
                                    fill="#6366f1"
                                    radius={[4, 4, 0, 0]}
                                />
                            </BarChart>
                        </ResponsiveContainer>
                    </div>
                </CardContent>
            </Card>

            <div>
                <h3 className="text-lg font-semibold tracking-tight text-foreground mb-3">Your Groups</h3>
                <div className="flex flex-col gap-3">
                    {groupsData.length === 0 ? (
                        <Card className="ios-shadow border-0 border-dashed border-2 bg-transparent">
                            <CardContent className="p-8 text-center text-muted-foreground">
                                No active groups found
                            </CardContent>
                        </Card>
                    ) : (
                        groupsData.map((group) => {
                            const totalExpenses = group.expenses.reduce((sum, e) => sum + e.amount, 0)

                            return (
                                <Card
                                    key={group.id}
                                    className="ios-shadow border-0 ios-press"
                                    onClick={() => router.push("/groups")}
                                >
                                    <CardContent className="p-4">
                                        <div className="flex items-center gap-3 mb-3">
                                            <div className="w-11 h-11 rounded-2xl bg-primary/10 flex items-center justify-center">
                                                <Users className="w-5 h-5 text-primary" />
                                            </div>
                                            <div className="flex-1 min-w-0">
                                                <p className="font-semibold text-foreground">Group {group.id}</p>
                                                <p className="text-[13px] text-muted-foreground">
                                                    {group.expenses.length} expenses
                                                </p>
                                            </div>
                                            <ChevronRight className="w-5 h-5 text-muted-foreground/50" />
                                        </div>

                                        <div className="flex gap-3">
                                            <div className="flex-1 bg-muted/50 rounded-lg p-2">
                                                <p className="text-[11px] text-muted-foreground">Total</p>
                                                <p className="text-sm font-semibold text-foreground">{formatCurrency(totalExpenses)}</p>
                                            </div>
                                            {group.owedToYou > 0 && (
                                                <div className="flex-1 bg-success/10 rounded-lg p-2">
                                                    <p className="text-[11px] text-success">You get</p>
                                                    <p className="text-sm font-semibold text-success">{formatCurrency(group.owedToYou)}</p>
                                                </div>
                                            )}
                                            {group.youOwe > 0 && (
                                                <div className="flex-1 bg-destructive/10 rounded-lg p-2">
                                                    <p className="text-[11px] text-destructive">You owe</p>
                                                    <p className="text-sm font-semibold text-destructive">{formatCurrency(group.youOwe)}</p>
                                                </div>
                                            )}
                                        </div>
                                    </CardContent>
                                </Card>
                            )
                        })
                    )}
                </div>
            </div>
        </div>
    )
}
