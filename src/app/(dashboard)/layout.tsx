"use client"

import React from "react"
import { Home, Users, Send, PieChart, Wallet } from "lucide-react"
import { usePathname, useRouter } from "next/navigation"
import { cn } from "@/lib/utils"
import { AuthProvider } from "@/context/AuthContext"
import { AuthWrapper } from "@/components/auth"

const tabs = [
    { id: "home", label: "Home", icon: Home, path: "/home" },
    { id: "groups", label: "Groups", icon: Users, path: "/groups" },
    { id: "pay", label: "Pay", icon: Send, path: "/payments" },
    { id: "analytics", label: "Analytics", icon: PieChart, path: "/analytics" },
    { id: "accounts", label: "Accounts", icon: Wallet, path: "/accounts" },
]

function DashboardContent({ children }: { children: React.ReactNode }) {
    const pathname = usePathname()
    const router = useRouter()

    const getActiveTab = () => {
        for (const tab of tabs) {
            if (pathname.startsWith(tab.path)) return tab.id
        }
        return "home"
    }

    const activeTab = getActiveTab()

    return (
        <div className="flex flex-col min-h-screen max-w-md mx-auto bg-background">
            {/* Main content area */}
            <main className="flex-1 overflow-y-auto pb-24">
                {children}
            </main>

            {/* iOS-style Bottom Tab Bar */}
            <nav className="fixed bottom-0 left-0 right-0 ios-blur-light border-t border-border/50 max-w-md mx-auto safe-area-bottom">
                <div className="flex items-center justify-around py-2">
                    {tabs.map((tab) => {
                        const Icon = tab.icon
                        const isActive = activeTab === tab.id
                        const isPay = tab.id === "pay"

                        return (
                            <button
                                key={tab.id}
                                onClick={() => router.push(tab.path)}
                                className={cn(
                                    "flex flex-col items-center gap-0.5 px-4 py-1 transition-all ios-press",
                                    isPay && "relative -mt-5",
                                    isActive && !isPay && "text-primary",
                                    !isActive && !isPay && "text-muted-foreground"
                                )}
                            >
                                {isPay ? (
                                    <div className={cn(
                                        "w-14 h-14 rounded-full flex items-center justify-center ios-shadow-lg transition-all",
                                        "bg-gradient-to-b from-primary to-primary/90"
                                    )}>
                                        <Icon className="w-6 h-6 text-primary-foreground" />
                                    </div>
                                ) : (
                                    <>
                                        <Icon className={cn(
                                            "w-6 h-6 transition-transform",
                                            isActive && "scale-105"
                                        )} strokeWidth={isActive ? 2.5 : 1.5} />
                                        <span className={cn(
                                            "text-[10px] font-medium tracking-tight",
                                            isActive ? "text-primary" : "text-muted-foreground"
                                        )}>
                                            {tab.label}
                                        </span>
                                    </>
                                )}
                            </button>
                        )
                    })}
                </div>
            </nav>
        </div>
    )
}

export default function DashboardLayout({
    children,
}: {
    children: React.ReactNode
}) {
    return (
        <AuthProvider>
            <AuthWrapper>
                <DashboardContent>{children}</DashboardContent>
            </AuthWrapper>
        </AuthProvider>
    )
}

