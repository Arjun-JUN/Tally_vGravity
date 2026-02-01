import React from "react"
import type { Metadata } from 'next'
import { ThemeProvider } from "@/components/theme-provider"
import { Quicksand, Jost } from 'next/font/google'
import './globals.css'

const quicksand = Quicksand({
    subsets: ['latin'],
    weight: ['300', '400', '500', '600', '700'],
    variable: '--font-quicksand',
})

const jost = Jost({
    subsets: ['latin'],
    weight: ['400', '500', '600', '700', '800'],
    variable: '--font-jost',
})

export const metadata: Metadata = {
    title: 'PayFlow - UPI Payments & Expense Manager',
    description: 'Smart UPI payments, expense splitting, and personal finance tracking',
}

export default function RootLayout({
    children,
}: Readonly<{
    children: React.ReactNode
}>) {
    return (
        <html lang="en" suppressHydrationWarning>
            <body className={`${quicksand.variable} ${jost.variable} font-sans antialiased`}>
                <ThemeProvider
                    attribute="class"
                    defaultTheme="dark"
                    enableSystem={false}
                    disableTransitionOnChange
                >
                    {children}
                </ThemeProvider>
            </body>
        </html>
    )
}
