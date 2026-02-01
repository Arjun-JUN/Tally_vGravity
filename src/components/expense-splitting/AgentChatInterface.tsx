"use client"

import React, { useState, useRef, useEffect, useCallback } from "react"
import { Send, Bot, User, CheckCircle2, XCircle, Loader2, Sparkles, RotateCcw } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import { Badge } from "@/components/ui/badge"
import { ScrollArea } from "@/components/ui/scroll-area"
import { cn } from "@/lib/utils"
import type {
    AgentMessage,
    AgentAction,
    ParsedBill,
    GroupMemberInfo,
} from "@/lib/types/expense-splitting"

interface AgentChatInterfaceProps {
    sessionId?: string
    bill: ParsedBill
    members: GroupMemberInfo[]
    onBillUpdate: (bill: ParsedBill) => void
    onClose?: () => void
}

interface ChatMessage extends AgentMessage {
    isLoading?: boolean
}

export function AgentChatInterface({
    sessionId: initialSessionId,
    bill,
    members,
    onBillUpdate,
    onClose,
}: AgentChatInterfaceProps) {
    const [messages, setMessages] = useState<ChatMessage[]>([
        {
            id: "welcome",
            role: "agent",
            content: `I've loaded the bill with ${bill.items.length} items totaling ₹${bill.total.toLocaleString("en-IN")}. How would you like to split it?`,
            timestamp: new Date().toISOString(),
        },
    ])
    const [inputValue, setInputValue] = useState("")
    const [isProcessing, setIsProcessing] = useState(false)
    const [sessionId, setSessionId] = useState(initialSessionId)
    const [suggestedQuestions, setSuggestedQuestions] = useState<string[]>([
        "Split everything equally",
        "Did anyone skip any items?",
    ])
    const scrollAreaRef = useRef<HTMLDivElement>(null)
    const inputRef = useRef<HTMLInputElement>(null)

    // Auto-scroll to bottom when new messages arrive
    useEffect(() => {
        if (scrollAreaRef.current) {
            scrollAreaRef.current.scrollTop = scrollAreaRef.current.scrollHeight
        }
    }, [messages])

    // Initialize session on mount
    useEffect(() => {
        if (!sessionId) {
            initializeSession()
        }
    }, [])

    const initializeSession = async () => {
        try {
            const response = await fetch("/api/agent", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    action: "create_session",
                    groupId: "default",
                    bill,
                    members,
                }),
            })

            if (response.ok) {
                const data = await response.json()
                setSessionId(data.data.sessionId)
            }
        } catch (error) {
            console.error("Failed to initialize agent session:", error)
        }
    }

    const sendMessage = useCallback(async (text: string) => {
        if (!text.trim() || isProcessing) return

        const userMessage: ChatMessage = {
            id: `user-${Date.now()}`,
            role: "user",
            content: text,
            timestamp: new Date().toISOString(),
        }

        // Add user message and loading indicator
        setMessages((prev) => [
            ...prev,
            userMessage,
            {
                id: `loading-${Date.now()}`,
                role: "agent",
                content: "",
                timestamp: new Date().toISOString(),
                isLoading: true,
            },
        ])
        setInputValue("")
        setIsProcessing(true)

        try {
            // Build current assignments from bill
            const currentAssignments: Record<string, string[]> = {}
            bill.items.forEach((item) => {
                currentAssignments[item.id] = item.assignedTo
            })

            const response = await fetch("/api/agent", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    action: "message",
                    sessionId,
                    message: text,
                    context: {
                        bill,
                        members,
                        currentAssignments,
                    },
                }),
            })

            if (response.ok) {
                const data = await response.json()
                const agentResponse = data.data

                // Replace loading message with actual response
                setMessages((prev) => {
                    const filtered = prev.filter((m) => !m.isLoading)
                    return [
                        ...filtered,
                        {
                            id: `agent-${Date.now()}`,
                            role: "agent",
                            content: agentResponse.reply,
                            actions: agentResponse.actions,
                            timestamp: new Date().toISOString(),
                        },
                    ]
                })

                if (agentResponse.suggestedQuestions) {
                    setSuggestedQuestions(agentResponse.suggestedQuestions)
                }
            }
        } catch (error) {
            console.error("Failed to send message:", error)
            // Remove loading indicator on error
            setMessages((prev) => prev.filter((m) => !m.isLoading))
        } finally {
            setIsProcessing(false)
            inputRef.current?.focus()
        }
    }, [bill, members, sessionId, isProcessing])

    const handleActionResponse = async (action: AgentAction, approved: boolean) => {
        try {
            const response = await fetch("/api/agent", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    action: "execute",
                    sessionId,
                    actionId: action.id,
                    approved,
                }),
            })

            if (response.ok) {
                const data = await response.json()

                // Update action status in messages
                setMessages((prev) =>
                    prev.map((msg) => {
                        if (msg.actions) {
                            return {
                                ...msg,
                                actions: msg.actions.map((a) =>
                                    a.id === action.id
                                        ? { ...a, status: approved ? "applied" : "rejected" }
                                        : a
                                ),
                            }
                        }
                        return msg
                    })
                )

                // If approved, update the bill
                if (approved && data.data.updatedBill) {
                    onBillUpdate(data.data.updatedBill)

                    // Add confirmation message
                    setMessages((prev) => [
                        ...prev,
                        {
                            id: `confirm-${Date.now()}`,
                            role: "agent",
                            content: `✓ Done! ${action.description}`,
                            timestamp: new Date().toISOString(),
                        },
                    ])
                } else if (!approved) {
                    setMessages((prev) => [
                        ...prev,
                        {
                            id: `reject-${Date.now()}`,
                            role: "agent",
                            content: "No problem! What else can I help with?",
                            timestamp: new Date().toISOString(),
                        },
                    ])
                }
            }
        } catch (error) {
            console.error("Failed to execute action:", error)
        }
    }

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault()
        sendMessage(inputValue)
    }

    const handleSuggestionClick = (suggestion: string) => {
        sendMessage(suggestion)
    }

    return (
        <Card className="flex flex-col h-full border-0 bg-card/50 backdrop-blur-sm">
            <CardHeader className="flex-none pb-2 border-b border-border/50">
                <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                        <div className="w-8 h-8 rounded-full bg-gradient-to-br from-primary to-purple-500 flex items-center justify-center">
                            <Sparkles className="w-4 h-4 text-white" />
                        </div>
                        <div>
                            <CardTitle className="text-base">Disburser</CardTitle>
                            <p className="text-xs text-muted-foreground">AI Split Assistant</p>
                        </div>
                    </div>
                    {onClose && (
                        <Button variant="ghost" size="sm" onClick={onClose}>
                            <XCircle className="w-4 h-4" />
                        </Button>
                    )}
                </div>
            </CardHeader>

            <CardContent className="flex-1 flex flex-col gap-3 p-3 overflow-hidden">
                {/* Messages */}
                <ScrollArea className="flex-1 pr-2" ref={scrollAreaRef}>
                    <div className="space-y-3">
                        {messages.map((message) => (
                            <MessageBubble
                                key={message.id}
                                message={message}
                                onActionResponse={handleActionResponse}
                            />
                        ))}
                    </div>
                </ScrollArea>

                {/* Suggested questions */}
                {suggestedQuestions.length > 0 && !isProcessing && (
                    <div className="flex-none flex flex-wrap gap-1.5">
                        {suggestedQuestions.map((question) => (
                            <Button
                                key={question}
                                variant="outline"
                                size="sm"
                                className="h-7 text-xs"
                                onClick={() => handleSuggestionClick(question)}
                            >
                                {question}
                            </Button>
                        ))}
                    </div>
                )}

                {/* Input */}
                <form onSubmit={handleSubmit} className="flex-none flex gap-2">
                    <Input
                        ref={inputRef}
                        placeholder="Tell me how to split..."
                        value={inputValue}
                        onChange={(e) => setInputValue(e.target.value)}
                        disabled={isProcessing}
                        className="flex-1"
                    />
                    <Button type="submit" size="icon" disabled={isProcessing || !inputValue.trim()}>
                        {isProcessing ? (
                            <Loader2 className="w-4 h-4 animate-spin" />
                        ) : (
                            <Send className="w-4 h-4" />
                        )}
                    </Button>
                </form>
            </CardContent>
        </Card>
    )
}

// Message bubble component
function MessageBubble({
    message,
    onActionResponse,
}: {
    message: ChatMessage
    onActionResponse: (action: AgentAction, approved: boolean) => void
}) {
    const isUser = message.role === "user"
    const isSystem = message.role === "system"

    if (message.isLoading) {
        return (
            <div className="flex items-start gap-2">
                <Avatar className="w-7 h-7 flex-none">
                    <AvatarFallback className="bg-gradient-to-br from-primary to-purple-500">
                        <Bot className="w-3.5 h-3.5 text-white" />
                    </AvatarFallback>
                </Avatar>
                <div className="flex items-center gap-1 px-3 py-2 rounded-2xl bg-secondary">
                    <div className="w-1.5 h-1.5 rounded-full bg-foreground/50 animate-bounce" style={{ animationDelay: "0ms" }} />
                    <div className="w-1.5 h-1.5 rounded-full bg-foreground/50 animate-bounce" style={{ animationDelay: "150ms" }} />
                    <div className="w-1.5 h-1.5 rounded-full bg-foreground/50 animate-bounce" style={{ animationDelay: "300ms" }} />
                </div>
            </div>
        )
    }

    return (
        <div className={cn("flex items-start gap-2", isUser && "flex-row-reverse")}>
            <Avatar className="w-7 h-7 flex-none">
                <AvatarFallback
                    className={cn(
                        isUser
                            ? "bg-secondary"
                            : "bg-gradient-to-br from-primary to-purple-500"
                    )}
                >
                    {isUser ? (
                        <User className="w-3.5 h-3.5" />
                    ) : (
                        <Bot className="w-3.5 h-3.5 text-white" />
                    )}
                </AvatarFallback>
            </Avatar>

            <div className={cn("flex flex-col gap-1.5 max-w-[80%]", isUser && "items-end")}>
                <div
                    className={cn(
                        "px-3 py-2 rounded-2xl text-sm",
                        isUser
                            ? "bg-primary text-primary-foreground rounded-tr-sm"
                            : "bg-secondary rounded-tl-sm",
                        isSystem && "bg-muted/50 text-muted-foreground text-xs"
                    )}
                >
                    {message.content}
                </div>

                {/* Action buttons */}
                {message.actions && message.actions.length > 0 && (
                    <div className="flex flex-col gap-1.5 w-full">
                        {message.actions.map((action) => (
                            <ActionCard
                                key={action.id}
                                action={action}
                                onResponse={onActionResponse}
                            />
                        ))}
                    </div>
                )}
            </div>
        </div>
    )
}

// Action confirmation card
function ActionCard({
    action,
    onResponse,
}: {
    action: AgentAction
    onResponse: (action: AgentAction, approved: boolean) => void
}) {
    const isPending = action.status === "pending"
    const isApplied = action.status === "applied"
    const isRejected = action.status === "rejected"

    return (
        <div
            className={cn(
                "p-2 rounded-lg border text-xs",
                isPending && "border-primary/50 bg-primary/5",
                isApplied && "border-green-500/50 bg-green-500/5",
                isRejected && "border-muted bg-muted/30"
            )}
        >
            <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5">
                    {isApplied && <CheckCircle2 className="w-3.5 h-3.5 text-green-500" />}
                    {isRejected && <XCircle className="w-3.5 h-3.5 text-muted-foreground" />}
                    <span className={cn(isRejected && "text-muted-foreground line-through")}>
                        {action.description}
                    </span>
                </div>

                {isPending && (
                    <div className="flex gap-1">
                        <Button
                            size="sm"
                            variant="default"
                            className="h-6 text-xs px-2"
                            onClick={() => onResponse(action, true)}
                        >
                            <CheckCircle2 className="w-3 h-3 mr-1" />
                            Apply
                        </Button>
                        <Button
                            size="sm"
                            variant="ghost"
                            className="h-6 text-xs px-2"
                            onClick={() => onResponse(action, false)}
                        >
                            <XCircle className="w-3 h-3 mr-1" />
                            No
                        </Button>
                    </div>
                )}

                {isApplied && (
                    <Badge variant="outline" className="text-green-500 border-green-500/50">
                        Applied
                    </Badge>
                )}
            </div>
        </div>
    )
}

export default AgentChatInterface
