"use client"

import { useState, useEffect } from "react"
import { TrendingUp, TrendingDown, ArrowUpRight, ArrowDownLeft, Loader2 } from "lucide-react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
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
    LineChart,
    Line,
} from "recharts"
import {
    ChartContainer,
    ChartTooltip,
    ChartTooltipContent,
} from "@/components/ui/chart"
import {
    formatCurrency,
    CATEGORIES,
} from "@/lib/store"
import { cn } from "@/lib/utils"
import { useAuth } from "@/context/AuthContext"
import { getExpenses } from "@/lib/supabase"
import type { Expense } from "@/lib/supabase/database.types"

type TimePeriod = "week" | "month" | "year"

const CHART_COLORS = [
    "#6366f1", // primary-like blue
    "#22c55e", // green
    "#f59e0b", // amber
    "#ec4899", // pink
    "#06b6d4", // cyan
]

export function AnalyticsScreen() {
    const { user } = useAuth()
    const [period, setPeriod] = useState<TimePeriod>("month")
    const [expenses, setExpenses] = useState<Expense[]>([])
    const [isLoading, setIsLoading] = useState(true)

    useEffect(() => {
        async function loadExpenses() {
            setIsLoading(true)
            try {
                const data = await getExpenses()
                setExpenses(data)
            } catch (error) {
                console.error("Failed to load expenses for analytics:", error)
            } finally {
                setIsLoading(false)
            }
        }
        loadExpenses()
    }, [])

    const now = new Date()
    const currentMonth = now.getMonth()
    const currentYear = now.getFullYear()

    const monthlyExpenses = expenses.filter(e => {
        const date = new Date(e.created_at)
        return date.getMonth() === currentMonth && date.getFullYear() === currentYear
    })

    const totalSpending = monthlyExpenses
        .filter(e => e.owed_to !== user?.id) // Simplified: if not owed to us, it's spending
        .reduce((sum, e) => sum + e.amount, 0)

    const totalIncome = monthlyExpenses
        .filter(e => e.owed_to === user?.id) // Simplified: if owed to us, it's income
        .reduce((sum, e) => sum + e.amount, 0)

    const monthlyBudget = 50000 // Still hardcoded, could be in user profile
    const budgetUsed = (totalSpending / monthlyBudget) * 100

    // Spending by category
    const categorySpendingMap: Record<string, number> = {}
    monthlyExpenses
        .filter(e => e.owed_to !== user?.id)
        .forEach(e => {
            const cat = e.category || 'other'
            categorySpendingMap[cat] = (categorySpendingMap[cat] || 0) + e.amount
        })

    const pieData = Object.entries(categorySpendingMap).map(([catId, amount], index) => {
        const cat = CATEGORIES.find(c => c.id === catId) || CATEGORIES[CATEGORIES.length - 1]
        return {
            name: cat.name,
            value: amount,
            color: CHART_COLORS[index % CHART_COLORS.length],
        }
    })

    // Daily spending for the current week (mocking days but using real data if available)
    const days = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"]
    const weeklyData = days.map((day, index) => {
        const dayExpenses = monthlyExpenses.filter(e => new Date(e.created_at).getDay() === index)
        const amount = dayExpenses.reduce((sum, e) => sum + e.amount, 0)
        return { day, amount }
    })

    // Monthly trend (mock mixed with real)
    const monthlyTrend = [
        { month: "Oct", spending: 38000, income: 75000 },
        { month: "Nov", spending: 29000, income: 78000 },
        { month: "Dec", spending: 45000, income: 80000 },
        { month: "Jan", spending: totalSpending, income: totalIncome },
    ]

    if (isLoading) {
        return (
            <div className="flex flex-col items-center justify-center min-h-[80vh]">
                <Loader2 className="w-10 h-10 animate-spin text-primary mb-4" />
                <p className="text-muted-foreground">Analysing your finances...</p>
            </div>
        )
    }

    return (
        <div className="flex flex-col gap-5 p-4 safe-area-top">
            <div className="flex items-center justify-between pt-2">
                <h1 className="text-2xl font-semibold tracking-tight text-foreground">Analytics</h1>
                <div className="flex gap-0.5 bg-muted rounded-lg p-1 ios-segment">
                    {(["week", "month", "year"] as const).map((p) => (
                        <Button
                            key={p}
                            variant="ghost"
                            size="sm"
                            onClick={() => setPeriod(p)}
                            className={cn(
                                "rounded-md h-7 px-3 capitalize text-xs font-medium ios-segment-item transition-all",
                                period === p ? "bg-card shadow-sm text-foreground" : "text-muted-foreground hover:bg-transparent"
                            )}
                        >
                            {p}
                        </Button>
                    ))}
                </div>
            </div>

            {/* Summary Cards */}
            <div className="grid grid-cols-2 gap-3">
                <Card className="ios-shadow border-0">
                    <CardContent className="p-4">
                        <div className="flex items-center gap-2 mb-2">
                            <div className="w-9 h-9 rounded-xl bg-destructive/15 flex items-center justify-center">
                                <ArrowUpRight className="w-4 h-4 text-destructive" />
                            </div>
                            <span className="text-sm text-muted-foreground">Spent</span>
                        </div>
                        <p className="text-2xl font-bold text-foreground tabular-nums">{formatCurrency(totalSpending)}</p>
                        <div className="flex items-center gap-1 mt-1">
                            <TrendingUp className="w-3 h-3 text-destructive" />
                            <span className="text-[11px] text-destructive font-medium">+12% vs last month</span>
                        </div>
                    </CardContent>
                </Card>

                <Card className="ios-shadow border-0">
                    <CardContent className="p-4">
                        <div className="flex items-center gap-2 mb-2">
                            <div className="w-9 h-9 rounded-xl bg-success/15 flex items-center justify-center">
                                <ArrowDownLeft className="w-4 h-4 text-success" />
                            </div>
                            <span className="text-sm text-muted-foreground">Income</span>
                        </div>
                        <p className="text-2xl font-bold text-foreground tabular-nums">{formatCurrency(totalIncome)}</p>
                        <div className="flex items-center gap-1 mt-1">
                            <TrendingUp className="w-3 h-3 text-success" />
                            <span className="text-[11px] text-success font-medium">+5% vs last month</span>
                        </div>
                    </CardContent>
                </Card>
            </div>

            {/* Budget Progress */}
            <Card className="ios-shadow border-0">
                <CardContent className="p-4">
                    <div className="flex items-center justify-between mb-3">
                        <div>
                            <p className="text-sm text-muted-foreground">Monthly Budget</p>
                            <p className="text-lg font-semibold text-foreground tabular-nums">
                                {formatCurrency(totalSpending)} / {formatCurrency(monthlyBudget)}
                            </p>
                        </div>
                        <span className={cn(
                            "text-2xl font-bold tabular-nums",
                            budgetUsed > 90 ? "text-destructive" : budgetUsed > 70 ? "text-warning" : "text-success"
                        )}>
                            {budgetUsed.toFixed(0)}%
                        </span>
                    </div>
                    <div className="h-2.5 bg-muted rounded-full overflow-hidden">
                        <div
                            className={cn(
                                "h-full rounded-full transition-all duration-500",
                                budgetUsed > 90 ? "bg-destructive" : budgetUsed > 70 ? "bg-warning" : "bg-success"
                            )}
                            style={{ width: `${Math.min(budgetUsed, 100)}%` }}
                        />
                    </div>
                </CardContent>
            </Card>

            {/* Category Breakdown */}
            <Card className="ios-shadow border-0">
                <CardHeader className="pb-2">
                    <CardTitle className="text-base font-semibold">Spending by Category</CardTitle>
                </CardHeader>
                <CardContent>
                    {pieData.length === 0 ? (
                        <div className="py-10 text-center text-muted-foreground text-sm">No expenses this month</div>
                    ) : (
                        <div className="flex items-center gap-4">
                            <div className="h-[160px] w-[160px]">
                                <ResponsiveContainer width="100%" height="100%">
                                    <PieChart>
                                        <Pie
                                            data={pieData}
                                            cx="50%"
                                            cy="50%"
                                            innerRadius={45}
                                            outerRadius={70}
                                            paddingAngle={2}
                                            dataKey="value"
                                            nameKey="name"
                                        >
                                            {pieData.map((entry, index) => (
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
                                {pieData.slice(0, 4).map((item) => (
                                    <div key={item.name} className="flex items-center gap-2">
                                        <div
                                            className="w-3 h-3 rounded-full"
                                            style={{ backgroundColor: item.color }}
                                        />
                                        <span className="text-xs text-muted-foreground flex-1 truncate">{item.name}</span>
                                        <span className="text-xs font-medium text-foreground">{formatCurrency(item.value)}</span>
                                    </div>
                                ))}
                            </div>
                        </div>
                    )}
                </CardContent>
            </Card>

            {/* Weekly Spending Chart */}
            <Card className="ios-shadow border-0">
                <CardHeader className="pb-2">
                    <CardTitle className="text-base font-semibold">Daily Spending</CardTitle>
                </CardHeader>
                <CardContent>
                    <div className="h-[180px]">
                        <ResponsiveContainer width="100%" height="100%">
                            <BarChart data={weeklyData}>
                                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e5e7eb" />
                                <XAxis
                                    dataKey="day"
                                    axisLine={false}
                                    tickLine={false}
                                    tick={{ fontSize: 12, fill: "#6b7280" }}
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

            {/* Income vs Spending Trend */}
            <Card className="ios-shadow border-0">
                <CardHeader className="pb-2">
                    <CardTitle className="text-base font-semibold">Income vs Spending</CardTitle>
                </CardHeader>
                <CardContent>
                    <div className="h-[180px]">
                        <ResponsiveContainer width="100%" height="100%">
                            <LineChart data={monthlyTrend}>
                                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e5e7eb" />
                                <XAxis
                                    dataKey="month"
                                    axisLine={false}
                                    tickLine={false}
                                    tick={{ fontSize: 12, fill: "#6b7280" }}
                                />
                                <YAxis hide />
                                <ChartTooltip
                                    content={<ChartTooltipContent />}
                                    formatter={(value) => formatCurrency(value as number)}
                                />
                                <Line
                                    type="monotone"
                                    dataKey="income"
                                    stroke="#22c55e"
                                    strokeWidth={2}
                                    dot={{ fill: "#22c55e", r: 4 }}
                                />
                                <Line
                                    type="monotone"
                                    dataKey="spending"
                                    stroke="#ef4444"
                                    strokeWidth={2}
                                    dot={{ fill: "#ef4444", r: 4 }}
                                />
                            </LineChart>
                        </ResponsiveContainer>
                    </div>
                    <div className="flex justify-center gap-6 mt-3">
                        <div className="flex items-center gap-2">
                            <div className="w-3 h-3 rounded-full bg-success" />
                            <span className="text-xs text-muted-foreground">Income</span>
                        </div>
                        <div className="flex items-center gap-2">
                            <div className="w-3 h-3 rounded-full bg-destructive" />
                            <span className="text-xs text-muted-foreground">Spending</span>
                        </div>
                    </div>
                </CardContent>
            </Card>
        </div>
    )
}
