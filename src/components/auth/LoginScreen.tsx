"use client"

import React, { useState } from "react"
import { motion, AnimatePresence } from "framer-motion"
import { useAuth } from "@/context/AuthContext"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card"
import { Loader2, Mail, Lock, User, Phone, ArrowRight, Sparkles } from "lucide-react"
import { cn } from "@/lib/utils"

type AuthMode = "login" | "register"

export function LoginScreen() {
    const { login, register, isLoading, error, clearError } = useAuth()
    const [mode, setMode] = useState<AuthMode>("login")

    // Form state
    const [email, setEmail] = useState("")
    const [password, setPassword] = useState("")
    const [name, setName] = useState("")
    const [phone, setPhone] = useState("")

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault()

        if (mode === "login") {
            await login(email, password)
        } else {
            await register(name, email, phone || undefined)
        }
    }

    const switchMode = () => {
        clearError()
        setMode(mode === "login" ? "register" : "login")
    }

    const isFormValid = mode === "login"
        ? email.length > 0
        : name.length > 0 && email.length > 0

    return (
        <div className="min-h-screen flex flex-col items-center justify-center p-4 bg-gradient-to-br from-background via-background to-primary/5">
            {/* Logo / Branding */}
            <motion.div
                initial={{ opacity: 0, y: -20 }}
                animate={{ opacity: 1, y: 0 }}
                className="mb-8 text-center"
            >
                <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-primary to-purple-500 flex items-center justify-center mx-auto mb-4 shadow-lg">
                    <Sparkles className="w-8 h-8 text-white" />
                </div>
                <h1 className="text-3xl font-bold tracking-tight text-foreground">Tally</h1>
                <p className="text-muted-foreground mt-1">Split expenses with ease</p>
            </motion.div>

            {/* Auth Card */}
            <motion.div
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ delay: 0.1 }}
                className="w-full max-w-sm"
            >
                <Card className="border-0 shadow-xl bg-card/80 backdrop-blur-sm">
                    <CardHeader className="text-center pb-2">
                        <CardTitle className="text-xl">
                            {mode === "login" ? "Welcome back" : "Create account"}
                        </CardTitle>
                        <CardDescription>
                            {mode === "login"
                                ? "Sign in to continue to Tally"
                                : "Get started with Tally"}
                        </CardDescription>
                    </CardHeader>
                    <CardContent>
                        <form onSubmit={handleSubmit} className="space-y-4">
                            <AnimatePresence mode="wait">
                                {mode === "register" && (
                                    <motion.div
                                        initial={{ opacity: 0, height: 0 }}
                                        animate={{ opacity: 1, height: "auto" }}
                                        exit={{ opacity: 0, height: 0 }}
                                        className="space-y-4"
                                    >
                                        {/* Name Input */}
                                        <div className="relative">
                                            <User className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                                            <Input
                                                type="text"
                                                placeholder="Full Name"
                                                value={name}
                                                onChange={(e) => setName(e.target.value)}
                                                className="pl-10 h-12 bg-muted/50 border-0 rounded-xl"
                                                required={mode === "register"}
                                            />
                                        </div>

                                        {/* Phone Input */}
                                        <div className="relative">
                                            <Phone className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                                            <Input
                                                type="tel"
                                                placeholder="Phone Number (optional)"
                                                value={phone}
                                                onChange={(e) => setPhone(e.target.value)}
                                                className="pl-10 h-12 bg-muted/50 border-0 rounded-xl"
                                            />
                                        </div>
                                    </motion.div>
                                )}
                            </AnimatePresence>

                            {/* Email Input */}
                            <div className="relative">
                                <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                                <Input
                                    type="email"
                                    placeholder="Email"
                                    value={email}
                                    onChange={(e) => setEmail(e.target.value)}
                                    className="pl-10 h-12 bg-muted/50 border-0 rounded-xl"
                                    required
                                />
                            </div>

                            {/* Password Input (for login only) */}
                            {mode === "login" && (
                                <div className="relative">
                                    <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                                    <Input
                                        type="password"
                                        placeholder="Password (any for demo)"
                                        value={password}
                                        onChange={(e) => setPassword(e.target.value)}
                                        className="pl-10 h-12 bg-muted/50 border-0 rounded-xl"
                                    />
                                </div>
                            )}

                            {/* Error Message */}
                            <AnimatePresence>
                                {error && (
                                    <motion.div
                                        initial={{ opacity: 0, y: -10 }}
                                        animate={{ opacity: 1, y: 0 }}
                                        exit={{ opacity: 0, y: -10 }}
                                        className="p-3 rounded-xl bg-destructive/10 text-destructive text-sm text-center"
                                    >
                                        {error}
                                    </motion.div>
                                )}
                            </AnimatePresence>

                            {/* Submit Button */}
                            <Button
                                type="submit"
                                className="w-full h-12 text-base font-semibold rounded-xl bg-gradient-to-r from-primary to-purple-500 hover:opacity-90 transition-opacity"
                                disabled={isLoading || !isFormValid}
                            >
                                {isLoading ? (
                                    <Loader2 className="w-5 h-5 animate-spin" />
                                ) : (
                                    <>
                                        {mode === "login" ? "Sign In" : "Create Account"}
                                        <ArrowRight className="w-4 h-4 ml-2" />
                                    </>
                                )}
                            </Button>
                        </form>

                        {/* Toggle Mode */}
                        <div className="mt-6 text-center">
                            <button
                                type="button"
                                onClick={switchMode}
                                className="text-sm text-muted-foreground hover:text-foreground transition-colors"
                            >
                                {mode === "login" ? (
                                    <>Don't have an account? <span className="text-primary font-medium">Sign up</span></>
                                ) : (
                                    <>Already have an account? <span className="text-primary font-medium">Sign in</span></>
                                )}
                            </button>
                        </div>
                    </CardContent>
                </Card>
            </motion.div>

            {/* Demo Note */}
            <motion.p
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ delay: 0.3 }}
                className="mt-6 text-xs text-muted-foreground text-center max-w-xs"
            >
                Demo mode: Register with any email to create an account, or login with an existing email.
            </motion.p>
        </div>
    )
}

export default LoginScreen
