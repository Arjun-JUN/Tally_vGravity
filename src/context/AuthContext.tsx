"use client"

import React, { createContext, useContext, useState, useEffect, useCallback } from "react"
import { supabase, isSupabaseConfigured } from "@/lib/supabase/client"
import type { User } from "@/lib/supabase/database.types"
import { getUsers, createUser, getUserById } from "@/lib/supabase/service"

// ============================================
// Types
// ============================================

interface AuthState {
    user: User | null
    isLoading: boolean
    isAuthenticated: boolean
    error: string | null
}

interface AuthContextType extends AuthState {
    login: (email: string, password: string) => Promise<boolean>
    register: (name: string, email: string, phone?: string) => Promise<boolean>
    logout: () => void
    clearError: () => void
}

// ============================================
// Context
// ============================================

const AuthContext = createContext<AuthContextType | null>(null)

export function useAuth() {
    const context = useContext(AuthContext)
    if (!context) {
        throw new Error("useAuth must be used within an AuthProvider")
    }
    return context
}

// ============================================
// Provider
// ============================================

export function AuthProvider({ children }: { children: React.ReactNode }) {
    const [state, setState] = useState<AuthState>({
        user: null,
        isLoading: true,
        isAuthenticated: false,
        error: null,
    })

    // Check for existing session on mount
    useEffect(() => {
        const storedUserId = localStorage.getItem("tally_user_id")
        if (storedUserId) {
            loadUser(parseInt(storedUserId))
        } else {
            setState(prev => ({ ...prev, isLoading: false }))
        }
    }, [])

    const loadUser = async (userId: number) => {
        try {
            const user = await getUserById(userId)
            if (user) {
                setState({
                    user,
                    isLoading: false,
                    isAuthenticated: true,
                    error: null,
                })
            } else {
                localStorage.removeItem("tally_user_id")
                setState(prev => ({ ...prev, isLoading: false }))
            }
        } catch (error) {
            console.error("Failed to load user:", error)
            localStorage.removeItem("tally_user_id")
            setState(prev => ({ ...prev, isLoading: false }))
        }
    }

    const login = useCallback(async (email: string, password: string): Promise<boolean> => {
        setState(prev => ({ ...prev, isLoading: true, error: null }))

        try {
            // For demo: find user by email (in production, use proper auth)
            const users = await getUsers()
            const user = users.find(u => u.email?.toLowerCase() === email.toLowerCase())

            if (user) {
                localStorage.setItem("tally_user_id", user.id.toString())
                setState({
                    user,
                    isLoading: false,
                    isAuthenticated: true,
                    error: null,
                })
                return true
            } else {
                setState(prev => ({
                    ...prev,
                    isLoading: false,
                    error: "User not found. Please check your email or register.",
                }))
                return false
            }
        } catch (error) {
            setState(prev => ({
                ...prev,
                isLoading: false,
                error: "Login failed. Please try again.",
            }))
            return false
        }
    }, [])

    const register = useCallback(async (name: string, email: string, phone?: string): Promise<boolean> => {
        setState(prev => ({ ...prev, isLoading: true, error: null }))

        try {
            // Check if user already exists
            const users = await getUsers()
            const existing = users.find(u => u.email?.toLowerCase() === email.toLowerCase())

            if (existing) {
                setState(prev => ({
                    ...prev,
                    isLoading: false,
                    error: "An account with this email already exists.",
                }))
                return false
            }

            // Create new user
            const newUser = await createUser({
                name,
                email,
                phone_no: phone || null,
            })

            if (newUser) {
                localStorage.setItem("tally_user_id", newUser.id.toString())
                setState({
                    user: newUser,
                    isLoading: false,
                    isAuthenticated: true,
                    error: null,
                })
                return true
            } else {
                setState(prev => ({
                    ...prev,
                    isLoading: false,
                    error: "Failed to create account. Please try again.",
                }))
                return false
            }
        } catch (error) {
            setState(prev => ({
                ...prev,
                isLoading: false,
                error: "Registration failed. Please try again.",
            }))
            return false
        }
    }, [])

    const logout = useCallback(() => {
        localStorage.removeItem("tally_user_id")
        setState({
            user: null,
            isLoading: false,
            isAuthenticated: false,
            error: null,
        })
    }, [])

    const clearError = useCallback(() => {
        setState(prev => ({ ...prev, error: null }))
    }, [])

    return (
        <AuthContext.Provider
            value={{
                ...state,
                login,
                register,
                logout,
                clearError,
            }}
        >
            {children}
        </AuthContext.Provider>
    )
}
