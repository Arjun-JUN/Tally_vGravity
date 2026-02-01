"use client"

import React from "react"
import { useAuth } from "@/context/AuthContext"
import { LoginScreen } from "@/components/auth"
import { Loader2 } from "lucide-react"

interface AuthWrapperProps {
    children: React.ReactNode
}

export function AuthWrapper({ children }: AuthWrapperProps) {
    const { isAuthenticated, isLoading } = useAuth()

    // Show loading screen while checking auth state
    if (isLoading) {
        return (
            <div className="min-h-screen flex items-center justify-center bg-background">
                <div className="flex flex-col items-center gap-4">
                    <Loader2 className="w-8 h-8 animate-spin text-primary" />
                    <p className="text-sm text-muted-foreground">Loading...</p>
                </div>
            </div>
        )
    }

    // Show login screen if not authenticated
    if (!isAuthenticated) {
        return <LoginScreen />
    }

    // Show protected content
    return <>{children}</>
}
