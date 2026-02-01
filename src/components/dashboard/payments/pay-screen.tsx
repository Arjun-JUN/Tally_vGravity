"use client"

import { useState, useEffect } from "react"
import { useRouter } from "next/navigation"
import { ArrowLeft, QrCode, Search, User, Check, Smartphone, Building2, Loader2 } from "lucide-react"
import { Card, CardContent } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import { formatCurrency, CATEGORIES } from "@/lib/store"
import { cn } from "@/lib/utils"
import { useAuth } from "@/context/AuthContext"
import { getInteractedUsers, searchUsers } from "@/lib/supabase"
import type { User as DbUser } from "@/lib/supabase/database.types"

type PayStep = "select" | "amount" | "confirm" | "success"

interface ContactDisplay {
    id: number
    name: string
    email: string | null
    phone_no: string | null
}

export function PayScreen() {
    const router = useRouter()
    const { user } = useAuth()
    const [step, setStep] = useState<PayStep>("select")
    const [contacts, setContacts] = useState<ContactDisplay[]>([])
    const [searchResults, setSearchResults] = useState<ContactDisplay[]>([])
    const [isLoading, setIsLoading] = useState(true)
    const [isSearching, setIsSearching] = useState(false)
    const [selectedContact, setSelectedContact] = useState<ContactDisplay | null>(null)
    const [amount, setAmount] = useState("")
    const [note, setNote] = useState("")
    const [selectedCategory, setSelectedCategory] = useState("transfer")
    const [searchQuery, setSearchQuery] = useState("")

    useEffect(() => {
        async function loadContacts() {
            if (!user) return
            setIsLoading(true)
            try {
                const usersData = await getInteractedUsers(user.id)
                // Map to display format and filter out current user
                setContacts(usersData
                    .map(u => ({
                        id: u.id,
                        name: u.name,
                        email: u.email,
                        phone_no: u.phone_no,
                    })))
            } catch (error) {
                console.error('Failed to load contacts:', error)
            } finally {
                setIsLoading(false)
            }
        }
        loadContacts()
    }, [user])

    useEffect(() => {
        const timer = setTimeout(async () => {
            if (searchQuery.length > 2) {
                setIsSearching(true)
                try {
                    const results = await searchUsers(searchQuery)
                    setSearchResults(results
                        .filter(u => u.id !== user?.id)
                        .map(u => ({
                            id: u.id,
                            name: u.name,
                            email: u.email,
                            phone_no: u.phone_no,
                        })))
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
    }, [searchQuery, user])

    const displayedContacts = searchQuery.length > 2 && searchResults.length > 0
        ? searchResults
        : contacts.filter(contact =>
            contact.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
            (contact.email?.toLowerCase().includes(searchQuery.toLowerCase()))
        )

    const handleContactSelect = (contact: ContactDisplay) => {
        setSelectedContact(contact)
        setStep("amount")
    }

    const handleAmountSubmit = () => {
        if (amount && Number.parseFloat(amount) > 0) {
            setStep("confirm")
        }
    }

    const handlePayment = () => {
        setStep("success")
        setTimeout(() => {
            router.push("/home")
        }, 2000)
    }

    const handleBack = () => {
        router.push("/home")
    }

    const quickAmounts = [100, 200, 500, 1000, 2000, 5000]

    if (step === "success") {
        return (
            <div className="flex flex-col items-center justify-center min-h-[80vh] p-4">
                <div className="w-24 h-24 rounded-full bg-success flex items-center justify-center mb-6 animate-in zoom-in duration-300 ios-shadow-lg">
                    <Check className="w-12 h-12 text-success-foreground" strokeWidth={3} />
                </div>
                <h2 className="text-2xl font-bold tracking-tight text-foreground mb-2">Payment Successful!</h2>
                <p className="text-muted-foreground mb-4 text-center">
                    {formatCurrency(Number.parseFloat(amount))} sent to {selectedContact?.name}
                </p>
                <p className="text-sm text-muted-foreground font-mono">TXN{Date.now()}</p>
            </div>
        )
    }

    if (step === "confirm") {
        return (
            <div className="flex flex-col min-h-[80vh] p-4 safe-area-top">
                <button onClick={() => setStep("amount")} className="flex items-center gap-2 text-primary mb-6 ios-press">
                    <ArrowLeft className="w-5 h-5" />
                    <span className="font-medium">Confirm Payment</span>
                </button>

                <div className="flex-1 flex flex-col items-center justify-center">
                    <Avatar className="h-24 w-24 mb-4 ios-shadow-lg">
                        <AvatarFallback className="bg-gradient-to-br from-primary to-primary/80 text-primary-foreground text-2xl font-semibold">
                            {selectedContact?.name.split(' ').map(n => n[0]).join('')}
                        </AvatarFallback>
                    </Avatar>
                    <p className="font-semibold text-xl tracking-tight text-foreground">{selectedContact?.name}</p>
                    <p className="text-muted-foreground text-sm mb-8">{selectedContact?.email || selectedContact?.phone_no || 'No contact info'}</p>

                    <div className="text-center mb-8">
                        <p className="text-muted-foreground text-sm mb-2">Amount</p>
                        <p className="text-5xl font-bold tracking-tight text-foreground tabular-nums">{formatCurrency(Number.parseFloat(amount))}</p>
                        {note && <p className="text-muted-foreground mt-3">Note: {note}</p>}
                    </div>

                    <Card className="w-full mb-6 ios-shadow border-0">
                        <CardContent className="p-4">
                            <div className="flex items-center justify-between">
                                <span className="text-muted-foreground">Category</span>
                                <span className="font-medium text-foreground">
                                    {CATEGORIES.find(c => c.id === selectedCategory)?.name}
                                </span>
                            </div>
                        </CardContent>
                    </Card>
                </div>

                <Button onClick={handlePayment} className="w-full h-14 text-lg font-semibold rounded-2xl ios-press">
                    Pay {formatCurrency(Number.parseFloat(amount))}
                </Button>
            </div>
        )
    }

    if (step === "amount") {
        return (
            <div className="flex flex-col min-h-[80vh] p-4 safe-area-top">
                <button onClick={() => setStep("select")} className="flex items-center gap-2 text-primary mb-6 ios-press">
                    <ArrowLeft className="w-5 h-5" />
                    <span className="font-medium">Enter Amount</span>
                </button>

                <div className="flex items-center gap-3 mb-6 p-3 bg-card rounded-2xl ios-shadow">
                    <Avatar className="h-12 w-12">
                        <AvatarFallback className="bg-gradient-to-br from-primary to-primary/80 text-primary-foreground font-medium">
                            {selectedContact?.name.split(' ').map(n => n[0]).join('')}
                        </AvatarFallback>
                    </Avatar>
                    <div>
                        <p className="font-semibold text-foreground">{selectedContact?.name}</p>
                        <p className="text-sm text-muted-foreground">{selectedContact?.email || selectedContact?.phone_no || ''}</p>
                    </div>
                </div>

                <div className="flex-1">
                    <div className="relative mb-6">
                        <span className="absolute left-4 top-1/2 -translate-y-1/2 text-3xl font-bold text-muted-foreground">₹</span>
                        <Input
                            type="number"
                            placeholder="0"
                            value={amount}
                            onChange={(e) => setAmount(e.target.value)}
                            className="text-center text-4xl font-bold h-20 pl-12 bg-muted border-0 rounded-2xl tabular-nums"
                        />
                    </div>

                    <div className="flex flex-wrap gap-2 mb-6">
                        {quickAmounts.map((amt) => (
                            <Button
                                key={amt}
                                variant="outline"
                                size="sm"
                                onClick={() => setAmount(amt.toString())}
                                className={cn(
                                    "rounded-full h-9 px-4 ios-press border-border/60",
                                    amount === amt.toString() && "bg-primary text-primary-foreground border-primary"
                                )}
                            >
                                ₹{amt}
                            </Button>
                        ))}
                    </div>

                    <Input
                        placeholder="Add a note (optional)"
                        value={note}
                        onChange={(e) => setNote(e.target.value)}
                        className="mb-6 h-12 rounded-xl bg-muted border-0"
                    />

                    <div className="mb-4">
                        <p className="text-sm font-semibold text-foreground mb-3">Category</p>
                        <div className="flex flex-wrap gap-2">
                            {CATEGORIES.slice(0, 6).map((category) => (
                                <Button
                                    key={category.id}
                                    variant="outline"
                                    size="sm"
                                    onClick={() => setSelectedCategory(category.id)}
                                    className={cn(
                                        "rounded-full h-9 px-4 ios-press border-border/60",
                                        selectedCategory === category.id && "bg-primary text-primary-foreground border-primary"
                                    )}
                                >
                                    {category.name}
                                </Button>
                            ))}
                        </div>
                    </div>
                </div>

                <Button
                    onClick={handleAmountSubmit}
                    className="w-full h-14 text-lg font-semibold rounded-2xl ios-press"
                    disabled={!amount || Number.parseFloat(amount) <= 0}
                >
                    Continue
                </Button>
            </div>
        )
    }

    return (
        <div className="flex flex-col gap-5 p-4 safe-area-top">
            {/* Header */}
            <div className="flex items-center gap-3 pt-2">
                <button onClick={handleBack} className="p-2 -ml-2 ios-press">
                    <ArrowLeft className="w-5 h-5 text-primary" />
                </button>
                <h1 className="text-2xl font-semibold tracking-tight text-foreground">Send Money</h1>
            </div>

            {/* iOS Search Bar */}
            <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-muted-foreground" />
                <Input
                    placeholder="Search name or email"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="pl-10 h-11 bg-muted border-0 rounded-xl"
                />
            </div>

            {/* Quick Actions - iOS style */}
            <div className="grid grid-cols-3 gap-3">
                {[
                    { icon: QrCode, label: "Scan QR" },
                    { icon: Smartphone, label: "Self Transfer" },
                    { icon: Building2, label: "Bank Transfer" },
                ].map((action) => (
                    <Card key={action.label} className="ios-shadow border-0 ios-press">
                        <CardContent className="p-4 flex flex-col items-center gap-2">
                            <div className="w-11 h-11 rounded-xl bg-primary/10 flex items-center justify-center">
                                <action.icon className="w-5 h-5 text-primary" />
                            </div>
                            <span className="text-[11px] font-medium text-foreground text-center">{action.label}</span>
                        </CardContent>
                    </Card>
                ))}
            </div>

            {/* Contacts - iOS Grouped List */}
            <div>
                <h3 className="text-lg font-semibold tracking-tight text-foreground mb-3">Contacts</h3>
                <Card className="ios-shadow ios-list-inset border-0">
                    <CardContent className="p-0 divide-y divide-border/50">
                        {isLoading ? (
                            <div className="flex justify-center py-8">
                                <Loader2 className="w-6 h-6 animate-spin text-primary" />
                            </div>
                        ) : (
                            <>
                                {isSearching && searchQuery.length > 2 && (
                                    <div className="flex justify-center py-2 border-b border-border/50">
                                        <Loader2 className="w-4 h-4 animate-spin text-primary" />
                                    </div>
                                )}
                                {displayedContacts.length === 0 ? (
                                    <div className="p-8 text-center text-muted-foreground">
                                        {searchQuery.length > 2 ? "No users found" : "No recent contacts"}
                                    </div>
                                ) : (
                                    displayedContacts.map((contact) => (
                                        <button
                                            key={contact.id}
                                            onClick={() => handleContactSelect(contact)}
                                            className="w-full flex items-center gap-3 p-4 active:bg-muted transition-colors"
                                        >
                                            <Avatar className="h-11 w-11">
                                                <AvatarFallback className="bg-gradient-to-br from-secondary to-muted text-secondary-foreground font-medium">
                                                    {contact.name.split(' ').map((n: string) => n[0]).join('')}
                                                </AvatarFallback>
                                            </Avatar>
                                            <div className="flex-1 text-left">
                                                <p className="font-medium text-foreground">{contact.name}</p>
                                                <p className="text-[13px] text-muted-foreground">{contact.email || contact.phone_no || 'No contact info'}</p>
                                            </div>
                                            <User className="w-5 h-5 text-muted-foreground/50" />
                                        </button>
                                    ))
                                )}
                            </>
                        )}
                    </CardContent>
                </Card>
            </div>
        </div>
    )
}
