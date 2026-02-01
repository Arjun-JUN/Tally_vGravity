"use client"

import React from "react"

// Web Speech API type declarations
interface SpeechRecognitionEvent {
    results: SpeechRecognitionResultList
}

interface SpeechRecognitionResultList {
    [index: number]: SpeechRecognitionResult
}

interface SpeechRecognitionResult {
    [index: number]: SpeechRecognitionAlternative
}

interface SpeechRecognitionAlternative {
    transcript: string
    confidence: number
}

interface SpeechRecognitionInstance {
    continuous: boolean
    interimResults: boolean
    lang: string
    onresult: ((event: SpeechRecognitionEvent) => void) | null
    onerror: (() => void) | null
    onend: (() => void) | null
    start: () => void
    stop: () => void
}

declare global {
    interface Window {
        SpeechRecognition?: new () => SpeechRecognitionInstance
        webkitSpeechRecognition?: new () => SpeechRecognitionInstance
    }
}

import { useState, useRef, useCallback, useEffect } from "react"
import {
    Camera,
    Upload,
    X,
    ArrowLeft,
    Mic,
    MicOff,
    Send,
    Users,
    Check,
    Loader2,
    Receipt,
    SplitSquareHorizontal,
    MessageCircle,
    Plus,
    Minus,
    Edit2,
} from "lucide-react"
import { Card, CardContent } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import { Badge } from "@/components/ui/badge"
import {
    type ExpenseGroup,
    type GroupMember,
    CATEGORIES,
    formatCurrency,
    generateId,
} from "@/lib/store"
import { cn } from "@/lib/utils"
import type { BillItem, ParsedBill } from "@/lib/types/expense-splitting"
import { processReceiptImage } from "@/lib/services/ocr.service"

interface SplitSessionProps {
    group: ExpenseGroup
    onClose: () => void
    onSplitComplete: (expenses: Array<{
        description: string
        amount: number
        paidBy: string
        splitAmong: string[]
        category: string
    }>) => void
}

interface ChatMessage {
    id: string
    type: "user" | "system"
    content: string
    timestamp: Date
}

// OCR processing is now handled by ocr.service.ts

// Voice recognition hook
function useVoiceRecognition(onResult: (text: string) => void) {
    const [isListening, setIsListening] = useState(false)
    const [isSupported, setIsSupported] = useState(false)
    const recognitionRef = useRef<SpeechRecognitionInstance | null>(null)

    useEffect(() => {
        if (typeof window !== "undefined") {
            const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition
            if (SpeechRecognition) {
                setIsSupported(true)
                recognitionRef.current = new SpeechRecognition()
                recognitionRef.current.continuous = false
                recognitionRef.current.interimResults = false
                recognitionRef.current.lang = "en-IN"

                recognitionRef.current.onresult = (event) => {
                    const transcript = event.results[0][0].transcript
                    onResult(transcript)
                    setIsListening(false)
                }

                recognitionRef.current.onerror = () => {
                    setIsListening(false)
                }

                recognitionRef.current.onend = () => {
                    setIsListening(false)
                }
            }
        }
    }, [onResult])

    const startListening = useCallback(() => {
        if (recognitionRef.current && !isListening) {
            setIsListening(true)
            recognitionRef.current.start()
        }
    }, [isListening])

    const stopListening = useCallback(() => {
        if (recognitionRef.current && isListening) {
            recognitionRef.current.stop()
            setIsListening(false)
        }
    }, [isListening])

    return { isListening, isSupported, startListening, stopListening }
}

// Natural language command processor
function processCommand(
    command: string,
    bill: ParsedBill,
    members: GroupMember[]
): { action: string; result: ParsedBill | null; message: string } {
    const lowerCommand = command.toLowerCase()

    // Split equally
    if (lowerCommand.includes("split equal") || lowerCommand.includes("divide equal") || lowerCommand.includes("share equal")) {
        const updatedItems = bill.items.map(item => ({
            ...item,
            assignedTo: members.map(m => m.id),
        }))
        return {
            action: "split_equal",
            result: { ...bill, items: updatedItems },
            message: "Got it! I've split all items equally among everyone.",
        }
    }

    // Assign specific item to person
    const assignMatch = lowerCommand.match(/(?:assign|give)\s+(.+?)\s+to\s+(\w+)/i)
    if (assignMatch) {
        const itemName = assignMatch[1].toLowerCase()
        const personName = assignMatch[2].toLowerCase()
        const member = members.find(m => m.name.toLowerCase().includes(personName))

        if (member) {
            const updatedItems = bill.items.map(item => {
                if (item.name.toLowerCase().includes(itemName)) {
                    return {
                        ...item,
                        assignedTo: [...new Set([...item.assignedTo, member.id])],
                    }
                }
                return item
            })
            return {
                action: "assign_item",
                result: { ...bill, items: updatedItems },
                message: `Assigned "${itemName}" to ${member.name}.`,
            }
        }
    }

    // Split item among people
    const splitMatch = lowerCommand.match(/split\s+(.+?)\s+(?:among|between)\s+(.+)/i)
    if (splitMatch) {
        const itemName = splitMatch[1].toLowerCase()
        const peopleStr = splitMatch[2].toLowerCase()
        const mentionedMembers = members.filter(m =>
            peopleStr.includes(m.name.toLowerCase()) ||
            (m.id === 'self' && (peopleStr.includes('me') || peopleStr.includes('myself')))
        )

        if (mentionedMembers.length > 0) {
            const updatedItems = bill.items.map(item => {
                if (item.name.toLowerCase().includes(itemName)) {
                    return {
                        ...item,
                        assignedTo: mentionedMembers.map(m => m.id),
                    }
                }
                return item
            })
            return {
                action: "split_item",
                result: { ...bill, items: updatedItems },
                message: `Split "${itemName}" among ${mentionedMembers.map(m => m.name).join(', ')}.`,
            }
        }
    }

    // Drinks shared
    if (lowerCommand.includes("drinks") && (lowerCommand.includes("share") || lowerCommand.includes("everyone"))) {
        const updatedItems = bill.items.map(item => {
            if (item.name.toLowerCase().includes("drink") || item.name.toLowerCase().includes("beverage")) {
                return {
                    ...item,
                    assignedTo: members.map(m => m.id),
                }
            }
            return item
        })
        return {
            action: "share_drinks",
            result: { ...bill, items: updatedItems },
            message: "Drinks will be shared equally among everyone.",
        }
    }

    return {
        action: "unknown",
        result: null,
        message: "I didn't quite understand that. Try commands like 'split equally', 'assign butter chicken to Priya', or 'split dessert among me and Amit'.",
    }
}

export function BillScanner({ group, onClose, onSplitComplete }: SplitSessionProps) {
    const [stage, setStage] = useState<"upload" | "processing" | "review" | "split-session">("upload")
    const [uploadedImage, setUploadedImage] = useState<string | null>(null)
    const [parsedBill, setParsedBill] = useState<ParsedBill | null>(null)
    const [chatMessages, setChatMessages] = useState<ChatMessage[]>([])
    const [textInput, setTextInput] = useState("")
    const [paidBy, setPaidBy] = useState("self")
    const [editingItem, setEditingItem] = useState<string | null>(null)

    const fileInputRef = useRef<HTMLInputElement>(null)
    const chatEndRef = useRef<HTMLDivElement>(null)

    const handleVoiceResult = useCallback((text: string) => {
        if (parsedBill) {
            setTextInput(text)
            handleSendMessage(text)
        }
    }, [parsedBill])

    const { isListening, isSupported, startListening, stopListening } = useVoiceRecognition(handleVoiceResult)

    useEffect(() => {
        chatEndRef.current?.scrollIntoView({ behavior: "smooth" })
    }, [chatMessages])

    const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0]
        if (!file) return

        const reader = new FileReader()
        reader.onload = async (event) => {
            const imageData = event.target?.result as string
            setUploadedImage(imageData)
            setStage("processing")

            try {
                const { bill } = await processReceiptImage(imageData)
                setParsedBill(bill)
                setStage("review")
            } catch (error) {
                console.error("OCR processing failed:", error)
                setStage("upload")
            }
        }
        reader.readAsDataURL(file)
    }

    const handleStartSplitSession = () => {
        setStage("split-session")
        setChatMessages([
            {
                id: generateId(),
                type: "system",
                content: `I've scanned the bill from ${parsedBill?.merchantName || 'the restaurant'}. Total: ${formatCurrency(parsedBill?.total || 0)}. How would you like to split it? You can say things like "split equally", "assign butter chicken to Priya", or "split dessert among me and Amit".`,
                timestamp: new Date(),
            },
        ])
    }

    const handleSendMessage = (text?: string) => {
        const message = text || textInput
        if (!message.trim() || !parsedBill) return

        const userMessage: ChatMessage = {
            id: generateId(),
            type: "user",
            content: message,
            timestamp: new Date(),
        }

        const { result, message: responseMessage } = processCommand(message, parsedBill, group.members)

        if (result) {
            setParsedBill(result)
        }

        const systemMessage: ChatMessage = {
            id: generateId(),
            type: "system",
            content: responseMessage,
            timestamp: new Date(),
        }

        setChatMessages(prev => [...prev, userMessage, systemMessage])
        setTextInput("")
    }

    const handleToggleItemAssignment = (itemId: string, memberId: string) => {
        if (!parsedBill) return

        const updatedItems = parsedBill.items.map(item => {
            if (item.id === itemId) {
                const isAssigned = item.assignedTo.includes(memberId)
                return {
                    ...item,
                    assignedTo: isAssigned
                        ? item.assignedTo.filter(id => id !== memberId)
                        : [...item.assignedTo, memberId],
                }
            }
            return item
        })

        setParsedBill({ ...parsedBill, items: updatedItems })
    }

    const handleUpdateItemPrice = (itemId: string, newPrice: number) => {
        if (!parsedBill) return

        const updatedItems = parsedBill.items.map(item =>
            item.id === itemId ? { ...item, price: newPrice } : item
        )

        const newSubtotal = updatedItems.reduce((sum, item) => sum + item.price, 0)
        const newTax = Math.round(newSubtotal * 0.05)

        setParsedBill({
            ...parsedBill,
            items: updatedItems,
            subtotal: newSubtotal,
            tax: newTax,
            total: newSubtotal + newTax,
        })
        setEditingItem(null)
    }

    const handleCompleteSplit = () => {
        if (!parsedBill) return

        // Group items by assigned members
        const memberTotals: Record<string, number> = {}

        parsedBill.items.forEach(item => {
            if (item.assignedTo.length === 0) {
                // Unassigned items split equally
                const perPerson = item.price / group.members.length
                group.members.forEach(m => {
                    memberTotals[m.id] = (memberTotals[m.id] || 0) + perPerson
                })
            } else {
                const perPerson = item.price / item.assignedTo.length
                item.assignedTo.forEach(memberId => {
                    memberTotals[memberId] = (memberTotals[memberId] || 0) + perPerson
                })
            }
        })

        // Add tax proportionally
        const taxPerPerson = parsedBill.tax / group.members.length
        Object.keys(memberTotals).forEach(id => {
            memberTotals[id] += taxPerPerson
        })

        // Create expense entries
        const expenses = Object.entries(memberTotals)
            .filter(([_, amount]) => amount > 0)
            .map(([memberId, amount]) => ({
                description: `${parsedBill.merchantName || 'Bill'} - ${group.members.find(m => m.id === memberId)?.name}'s share`,
                amount: Math.round(amount),
                paidBy,
                splitAmong: [memberId],
                category: 'food',
            }))

        onSplitComplete(expenses)
    }

    const getItemAssignmentSummary = (item: BillItem): string => {
        if (item.assignedTo.length === 0) return "Split equally"
        if (item.assignedTo.length === group.members.length) return "Everyone"
        return item.assignedTo
            .map(id => group.members.find(m => m.id === id)?.name || "")
            .filter(Boolean)
            .join(", ")
    }

    const calculateMemberTotal = (memberId: string): number => {
        if (!parsedBill) return 0

        let total = 0
        parsedBill.items.forEach(item => {
            if (item.assignedTo.length === 0) {
                total += item.price / group.members.length
            } else if (item.assignedTo.includes(memberId)) {
                total += item.price / item.assignedTo.length
            }
        })

        // Add proportional tax
        total += parsedBill.tax / group.members.length

        return Math.round(total)
    }

    // Upload Stage
    if (stage === "upload") {
        return (
            <div className="flex flex-col h-full bg-background">
                <div className="flex items-center gap-3 p-4 border-b border-border">
                    <button onClick={onClose} className="p-2 -ml-2">
                        <ArrowLeft className="w-5 h-5 text-foreground" />
                    </button>
                    <h1 className="text-xl font-semibold text-foreground">Scan Bill</h1>
                </div>

                <div className="flex-1 flex flex-col items-center justify-center p-6 gap-6">
                    <div className="w-24 h-24 rounded-full bg-primary/10 flex items-center justify-center">
                        <Receipt className="w-12 h-12 text-primary" />
                    </div>

                    <div className="text-center">
                        <h2 className="text-xl font-semibold text-foreground mb-2">Upload a Receipt</h2>
                        <p className="text-muted-foreground">
                            Take a photo or upload an image of your bill to automatically extract items and amounts
                        </p>
                    </div>

                    <div className="flex flex-col gap-3 w-full max-w-xs">
                        <input
                            type="file"
                            accept="image/*"
                            capture="environment"
                            ref={fileInputRef}
                            onChange={handleFileUpload}
                            className="hidden"
                        />

                        <Button
                            size="lg"
                            className="w-full gap-2"
                            onClick={() => fileInputRef.current?.click()}
                        >
                            <Camera className="w-5 h-5" />
                            Take Photo
                        </Button>

                        <Button
                            size="lg"
                            variant="outline"
                            className="w-full gap-2 bg-transparent"
                            onClick={() => {
                                const input = document.createElement('input')
                                input.type = 'file'
                                input.accept = 'image/*'
                                input.onchange = (e) => handleFileUpload(e as unknown as React.ChangeEvent<HTMLInputElement>)
                                input.click()
                            }}
                        >
                            <Upload className="w-5 h-5" />
                            Upload from Gallery
                        </Button>
                    </div>
                </div>
            </div>
        )
    }

    // Processing Stage
    if (stage === "processing") {
        return (
            <div className="flex flex-col h-full bg-background">
                <div className="flex items-center gap-3 p-4 border-b border-border">
                    <button onClick={() => setStage("upload")} className="p-2 -ml-2">
                        <ArrowLeft className="w-5 h-5 text-foreground" />
                    </button>
                    <h1 className="text-xl font-semibold text-foreground">Processing</h1>
                </div>

                <div className="flex-1 flex flex-col items-center justify-center p-6 gap-6">
                    {uploadedImage && (
                        <div className="w-48 h-64 rounded-xl overflow-hidden border border-border shadow-lg">
                            <img src={uploadedImage || "/placeholder.svg"} alt="Uploaded bill" className="w-full h-full object-cover" />
                        </div>
                    )}

                    <div className="flex flex-col items-center gap-3">
                        <Loader2 className="w-8 h-8 text-primary animate-spin" />
                        <p className="text-muted-foreground">Scanning your receipt...</p>
                    </div>
                </div>
            </div>
        )
    }

    // Review Stage
    if (stage === "review" && parsedBill) {
        return (
            <div className="flex flex-col h-full bg-background">
                <div className="flex items-center gap-3 p-4 border-b border-border">
                    <button onClick={() => setStage("upload")} className="p-2 -ml-2">
                        <ArrowLeft className="w-5 h-5 text-foreground" />
                    </button>
                    <h1 className="text-xl font-semibold text-foreground">Review Bill</h1>
                </div>

                <div className="flex-1 overflow-y-auto p-4">
                    {parsedBill.merchantName && (
                        <div className="text-center mb-4">
                            <h2 className="text-lg font-semibold text-foreground">{parsedBill.merchantName}</h2>
                            {parsedBill.date && (
                                <p className="text-sm text-muted-foreground">{parsedBill.date}</p>
                            )}
                        </div>
                    )}

                    <Card className="mb-4">
                        <CardContent className="p-0 divide-y divide-border">
                            {parsedBill.items.map((item) => (
                                <div key={item.id} className="flex items-center justify-between p-4">
                                    <div className="flex-1 min-w-0">
                                        <p className="font-medium text-foreground">{item.name}</p>
                                        <p className="text-sm text-muted-foreground">Qty: {item.quantity}</p>
                                    </div>
                                    {editingItem === item.id ? (
                                        <div className="flex items-center gap-2">
                                            <Input
                                                type="number"
                                                defaultValue={item.price}
                                                className="w-24 h-8 text-right"
                                                onBlur={(e) => handleUpdateItemPrice(item.id, Number(e.target.value))}
                                                onKeyDown={(e) => {
                                                    if (e.key === 'Enter') {
                                                        handleUpdateItemPrice(item.id, Number((e.target as HTMLInputElement).value))
                                                    }
                                                }}
                                                autoFocus
                                            />
                                        </div>
                                    ) : (
                                        <button
                                            onClick={() => setEditingItem(item.id)}
                                            className="flex items-center gap-2"
                                        >
                                            <span className="font-semibold text-foreground">{formatCurrency(item.price)}</span>
                                            <Edit2 className="w-3 h-3 text-muted-foreground" />
                                        </button>
                                    )}
                                </div>
                            ))}
                        </CardContent>
                    </Card>

                    <Card>
                        <CardContent className="p-4 space-y-2">
                            <div className="flex justify-between text-sm">
                                <span className="text-muted-foreground">Subtotal</span>
                                <span className="text-foreground">{formatCurrency(parsedBill.subtotal)}</span>
                            </div>
                            <div className="flex justify-between text-sm">
                                <span className="text-muted-foreground">Tax</span>
                                <span className="text-foreground">{formatCurrency(parsedBill.tax)}</span>
                            </div>
                            <div className="flex justify-between text-lg font-semibold pt-2 border-t border-border">
                                <span className="text-foreground">Total</span>
                                <span className="text-foreground">{formatCurrency(parsedBill.total)}</span>
                            </div>
                        </CardContent>
                    </Card>
                </div>

                <div className="p-4 border-t border-border">
                    <Button className="w-full gap-2" size="lg" onClick={handleStartSplitSession}>
                        <SplitSquareHorizontal className="w-5 h-5" />
                        Start Split Session
                    </Button>
                </div>
            </div>
        )
    }

    // Split Session Stage
    if (stage === "split-session" && parsedBill) {
        return (
            <div className="flex flex-col h-full bg-background">
                <div className="flex items-center gap-3 p-4 border-b border-border">
                    <button onClick={() => setStage("review")} className="p-2 -ml-2">
                        <ArrowLeft className="w-5 h-5 text-foreground" />
                    </button>
                    <h1 className="text-xl font-semibold text-foreground">Split Session</h1>
                </div>

                <div className="flex-1 overflow-y-auto">
                    {/* Bill Items with Assignment */}
                    <div className="p-4 border-b border-border">
                        <h3 className="font-semibold text-foreground mb-3">Bill Items</h3>
                        <div className="space-y-3">
                            {parsedBill.items.map((item) => (
                                <Card key={item.id} className="overflow-hidden">
                                    <CardContent className="p-3">
                                        <div className="flex items-center justify-between mb-2">
                                            <span className="font-medium text-foreground">{item.name}</span>
                                            <span className="font-semibold text-foreground">{formatCurrency(item.price)}</span>
                                        </div>
                                        <div className="flex flex-wrap gap-2">
                                            {group.members.map((member) => (
                                                <button
                                                    key={member.id}
                                                    onClick={() => handleToggleItemAssignment(item.id, member.id)}
                                                    className={cn(
                                                        "flex items-center gap-1 px-2 py-1 rounded-full text-xs font-medium transition-colors",
                                                        item.assignedTo.includes(member.id)
                                                            ? "bg-primary text-primary-foreground"
                                                            : "bg-secondary text-secondary-foreground"
                                                    )}
                                                >
                                                    {item.assignedTo.includes(member.id) ? (
                                                        <Check className="w-3 h-3" />
                                                    ) : (
                                                        <Plus className="w-3 h-3" />
                                                    )}
                                                    {member.name}
                                                </button>
                                            ))}
                                        </div>
                                        <p className="text-xs text-muted-foreground mt-2">
                                            {getItemAssignmentSummary(item)}
                                        </p>
                                    </CardContent>
                                </Card>
                            ))}
                        </div>
                    </div>

                    {/* Member Totals */}
                    <div className="p-4 border-b border-border">
                        <h3 className="font-semibold text-foreground mb-3">Each Person Owes</h3>
                        <div className="grid grid-cols-2 gap-2">
                            {group.members.map((member) => (
                                <Card key={member.id} className="bg-secondary/50">
                                    <CardContent className="p-3">
                                        <div className="flex items-center gap-2">
                                            <Avatar className="h-8 w-8">
                                                <AvatarFallback className="bg-primary/10 text-primary text-xs">
                                                    {member.name[0]}
                                                </AvatarFallback>
                                            </Avatar>
                                            <div>
                                                <p className="text-sm font-medium text-foreground">{member.name}</p>
                                                <p className="text-lg font-bold text-primary">
                                                    {formatCurrency(calculateMemberTotal(member.id))}
                                                </p>
                                            </div>
                                        </div>
                                    </CardContent>
                                </Card>
                            ))}
                        </div>
                    </div>

                    {/* Paid By */}
                    <div className="p-4 border-b border-border">
                        <h3 className="font-semibold text-foreground mb-3">Who Paid?</h3>
                        <div className="flex flex-wrap gap-2">
                            {group.members.map((member) => (
                                <Button
                                    key={member.id}
                                    variant="outline"
                                    size="sm"
                                    onClick={() => setPaidBy(member.id)}
                                    className={cn(
                                        "rounded-full",
                                        paidBy === member.id && "bg-primary text-primary-foreground"
                                    )}
                                >
                                    {member.name}
                                </Button>
                            ))}
                        </div>
                    </div>

                    {/* Chat Section */}
                    <div className="p-4">
                        <h3 className="font-semibold text-foreground mb-3 flex items-center gap-2">
                            <MessageCircle className="w-4 h-4" />
                            Voice / Text Commands
                        </h3>
                        <Card>
                            <CardContent className="p-3 max-h-48 overflow-y-auto space-y-3">
                                {chatMessages.map((msg) => (
                                    <div
                                        key={msg.id}
                                        className={cn(
                                            "max-w-[85%] p-3 rounded-xl text-sm",
                                            msg.type === "user"
                                                ? "ml-auto bg-primary text-primary-foreground rounded-br-sm"
                                                : "bg-secondary text-secondary-foreground rounded-bl-sm"
                                        )}
                                    >
                                        {msg.content}
                                    </div>
                                ))}
                                <div ref={chatEndRef} />
                            </CardContent>
                        </Card>
                    </div>
                </div>

                {/* Input Area */}
                <div className="p-4 border-t border-border bg-card">
                    <div className="flex items-center gap-2">
                        {isSupported && (
                            <Button
                                variant={isListening ? "destructive" : "outline"}
                                size="icon"
                                onClick={isListening ? stopListening : startListening}
                                className="shrink-0"
                            >
                                {isListening ? (
                                    <MicOff className="w-5 h-5" />
                                ) : (
                                    <Mic className="w-5 h-5" />
                                )}
                            </Button>
                        )}
                        <Input
                            placeholder="Type a command..."
                            value={textInput}
                            onChange={(e) => setTextInput(e.target.value)}
                            onKeyDown={(e) => e.key === 'Enter' && handleSendMessage()}
                            className="flex-1"
                        />
                        <Button size="icon" onClick={() => handleSendMessage()}>
                            <Send className="w-5 h-5" />
                        </Button>
                    </div>
                    {isListening && (
                        <div className="flex items-center justify-center gap-2 mt-3 text-destructive">
                            <div className="w-2 h-2 bg-destructive rounded-full animate-pulse" />
                            <span className="text-sm">Listening...</span>
                        </div>
                    )}

                    <Button
                        className="w-full mt-4 gap-2"
                        size="lg"
                        onClick={handleCompleteSplit}
                    >
                        <Check className="w-5 h-5" />
                        Complete Split
                    </Button>
                </div>
            </div>
        )
    }

    return null
}
