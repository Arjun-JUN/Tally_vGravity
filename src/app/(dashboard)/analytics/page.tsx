"use client"

import Link from "next/link"
import { User, Users, ArrowRight, TrendingUp, PieChart, BarChart3 } from "lucide-react"
import { Card, CardContent } from "@/components/ui/card"
import { cn } from "@/lib/utils"

const analyticsOptions = [
    {
        id: "personal",
        title: "Personal Analytics",
        description: "Track your individual spending patterns and budget",
        icon: User,
        href: "/analytics/personal",
        color: "from-blue-500 to-indigo-600",
        stats: "₹45,250 balance",
    },
    {
        id: "group",
        title: "Group Analytics",
        description: "View group expenses, balances, and settlements",
        icon: Users,
        href: "/analytics/group",
        color: "from-purple-500 to-pink-600",
        stats: "2 active groups",
    },
]

export default function AnalyticsPage() {
    return (
        <div className="flex flex-col gap-5 p-4 safe-area-top">
            {/* Header */}
            <div className="pt-2">
                <h1 className="text-2xl font-semibold tracking-tight text-foreground">Analytics</h1>
                <p className="text-muted-foreground text-sm mt-1">
                    Insights into your financial activity
                </p>
            </div>

            {/* Quick Stats */}
            <div className="grid grid-cols-3 gap-3">
                <Card className="ios-shadow border-0">
                    <CardContent className="p-3 text-center">
                        <TrendingUp className="w-5 h-5 mx-auto text-success mb-1" />
                        <p className="text-lg font-semibold">23%</p>
                        <p className="text-[10px] text-muted-foreground">Under Budget</p>
                    </CardContent>
                </Card>
                <Card className="ios-shadow border-0">
                    <CardContent className="p-3 text-center">
                        <PieChart className="w-5 h-5 mx-auto text-primary mb-1" />
                        <p className="text-lg font-semibold">₹11.6K</p>
                        <p className="text-[10px] text-muted-foreground">This Month</p>
                    </CardContent>
                </Card>
                <Card className="ios-shadow border-0">
                    <CardContent className="p-3 text-center">
                        <BarChart3 className="w-5 h-5 mx-auto text-chart-3 mb-1" />
                        <p className="text-lg font-semibold">42</p>
                        <p className="text-[10px] text-muted-foreground">Transactions</p>
                    </CardContent>
                </Card>
            </div>

            {/* Analytics Options */}
            <div className="space-y-3">
                <h2 className="text-lg font-semibold tracking-tight">Choose Analytics View</h2>

                {analyticsOptions.map((option) => {
                    const Icon = option.icon
                    return (
                        <Link key={option.id} href={option.href}>
                            <Card className="ios-shadow border-0 ios-press overflow-hidden">
                                <CardContent className="p-0">
                                    <div className="flex items-center gap-4 p-4">
                                        <div className={cn(
                                            "w-14 h-14 rounded-2xl flex items-center justify-center bg-gradient-to-br",
                                            option.color
                                        )}>
                                            <Icon className="w-7 h-7 text-white" />
                                        </div>
                                        <div className="flex-1 min-w-0">
                                            <h3 className="font-semibold text-foreground">{option.title}</h3>
                                            <p className="text-sm text-muted-foreground truncate">
                                                {option.description}
                                            </p>
                                            <p className="text-xs text-primary mt-1">{option.stats}</p>
                                        </div>
                                        <ArrowRight className="w-5 h-5 text-muted-foreground" />
                                    </div>
                                </CardContent>
                            </Card>
                        </Link>
                    )
                })}
            </div>

            {/* Recent Activity Preview */}
            <Card className="ios-shadow border-0">
                <CardContent className="p-4">
                    <h3 className="font-semibold mb-3">Top Spending Categories</h3>
                    <div className="space-y-3">
                        {[
                            { name: "Food & Dining", amount: 5200, percent: 45, color: "bg-chart-1" },
                            { name: "Transport", amount: 2300, percent: 20, color: "bg-chart-2" },
                            { name: "Shopping", amount: 2100, percent: 18, color: "bg-chart-3" },
                        ].map((category) => (
                            <div key={category.name} className="space-y-1">
                                <div className="flex justify-between text-sm">
                                    <span className="text-muted-foreground">{category.name}</span>
                                    <span className="font-medium">₹{category.amount.toLocaleString()}</span>
                                </div>
                                <div className="h-2 bg-muted rounded-full overflow-hidden">
                                    <div
                                        className={cn("h-full rounded-full", category.color)}
                                        style={{ width: `${category.percent}%` }}
                                    />
                                </div>
                            </div>
                        ))}
                    </div>
                </CardContent>
            </Card>
        </div>
    )
}
