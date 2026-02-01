// OCR Service using Tesseract.js
// Local-first OCR processing for receipt scanning

import { createWorker, Worker } from 'tesseract.js'
import { generateId } from '@/lib/store'
import type { BillItem, ParsedBill } from '@/lib/types/expense-splitting'

// ============================================
// Types
// ============================================

interface OCRResult {
    text: string
    confidence: number
    processingTime: number
}

interface ParsedLine {
    text: string
    amount: number | null
    quantity: number
}

// ============================================
// Tesseract Worker Management
// ============================================

let worker: Worker | null = null

async function getWorker(): Promise<Worker> {
    if (!worker) {
        worker = await createWorker('eng', 1, {
            // Use CDN for faster loading
            workerPath: 'https://cdn.jsdelivr.net/npm/tesseract.js@5/dist/worker.min.js',
            corePath: 'https://cdn.jsdelivr.net/npm/tesseract.js-core@5/tesseract-core.wasm.js',
        })
    }
    return worker
}

export async function terminateOCRWorker(): Promise<void> {
    if (worker) {
        await worker.terminate()
        worker = null
    }
}

// ============================================
// OCR Processing
// ============================================

/**
 * Perform OCR on an image using Tesseract.js
 */
export async function performOCR(imageSource: string | File | Blob): Promise<OCRResult> {
    const startTime = Date.now()

    try {
        const ocrWorker = await getWorker()
        const result = await ocrWorker.recognize(imageSource)

        return {
            text: result.data.text,
            confidence: result.data.confidence / 100, // Normalize to 0-1
            processingTime: Date.now() - startTime,
        }
    } catch (error) {
        console.error('OCR processing error:', error)
        return {
            text: '',
            confidence: 0,
            processingTime: Date.now() - startTime,
        }
    }
}

// ============================================
// Receipt Parsing
// ============================================

/**
 * Parse raw OCR text into bill items
 */
export function parseReceiptText(text: string): BillItem[] {
    const lines = text.split('\n').filter(line => line.trim())
    const items: BillItem[] = []

    for (const line of lines) {
        const parsed = parseLine(line)
        if (parsed.amount !== null && parsed.text.length > 1) {
            items.push({
                id: generateId(),
                name: cleanItemName(parsed.text),
                quantity: parsed.quantity,
                price: parsed.amount,
                assignedTo: [],
                confidence: 0.7, // Base confidence for parsed items
            })
        }
    }

    return items
}

/**
 * Parse a single line to extract item name, quantity, and price
 */
function parseLine(line: string): ParsedLine {
    // Common receipt patterns
    const patterns = [
        // "2 x Item Name    ₹200"
        /^(\d+)\s*[xX×]\s*(.+?)\s+₹?\s*(\d+(?:\.\d{2})?)\s*$/,
        // "Item Name x2    ₹200"
        /^(.+?)\s*[xX×]\s*(\d+)\s+₹?\s*(\d+(?:\.\d{2})?)\s*$/,
        // "Item Name    200.00"
        /^(.+?)\s{2,}(\d+(?:\.\d{2})?)$/,
        // "Item Name ₹200"
        /^(.+?)\s+₹\s*(\d+(?:\.\d{2})?)\s*$/,
        // "Item Name Rs.200" or "Item Name Rs 200"
        /^(.+?)\s+[Rr][Ss]\.?\s*(\d+(?:\.\d{2})?)\s*$/,
        // "Item Name 1 199 199" (Item Qty Rate Amount)
        // Capture Item, Qty, Amount (ignoring Rate in middle)
        /^(.+?)\s+(\d+)\s+\d+(?:[.,]\d+)?\s+(\d+(?:[.,]\d+)?)$/,
        // "Item Name        200" (multiple spaces then amount)
        /^(.+?)\s{3,}(\d+)\s*$/,
    ]

    for (const pattern of patterns) {
        const match = line.match(pattern)
        if (match) {
            // Check if first group is quantity or item name
            if (pattern.source.startsWith('^(\\d+)')) {
                return {
                    quantity: parseInt(match[1]),
                    text: match[2].trim(),
                    amount: parseFloat(match[3]),
                }
            } else if (match.length === 4) {
                return {
                    text: match[1].trim(),
                    quantity: parseInt(match[2]),
                    amount: parseFloat(match[3]),
                }
            } else {
                return {
                    quantity: 1,
                    text: match[1].trim(),
                    amount: parseFloat(match[2]),
                }
            }
        }
    }

    return { text: line.trim(), amount: null, quantity: 1 }
}

/**
 * Clean up item name from OCR artifacts
 */
function cleanItemName(name: string): string {
    return name
        // Remove common OCR artifacts
        .replace(/[|!1l]/g, match => {
            // Context-aware replacement
            if (/\d/.test(match)) return match
            return ''
        })
        .replace(/\s+/g, ' ')
        .replace(/^[-–—•·*]+/, '')
        .replace(/[-–—•·*]+$/, '')
        .trim()
        // Capitalize first letter of each word
        .replace(/\b\w/g, c => c.toUpperCase())
}

// ============================================
// Full Bill Processing
// ============================================

/**
 * Process an image and return a parsed bill
 */
export async function processReceiptImage(
    imageSource: string | File | Blob
): Promise<{ bill: ParsedBill; ocrResult: OCRResult }> {
    const ocrResult = await performOCR(imageSource)

    if (!ocrResult.text || ocrResult.confidence < 0.3) {
        // Return empty bill if OCR failed
        return {
            bill: {
                items: [],
                subtotal: 0,
                tax: 0,
                total: 0,
                merchantName: 'Unknown',
                date: new Date().toISOString().split('T')[0],
            },
            ocrResult,
        }
    }

    const items = parseReceiptText(ocrResult.text)

    // Extract additional info
    const merchantName = extractMerchantName(ocrResult.text)
    const { subtotal, tax, total } = extractTotals(ocrResult.text, items)

    return {
        bill: {
            items,
            subtotal,
            tax,
            total,
            merchantName,
            date: new Date().toISOString().split('T')[0],
        },
        ocrResult,
    }
}

/**
 * Try to extract merchant name from receipt text
 */
function extractMerchantName(text: string): string {
    const lines = text.split('\n').filter(l => l.trim())

    // Usually the merchant name is in the first few lines
    for (let i = 0; i < Math.min(3, lines.length); i++) {
        const line = lines[i].trim()
        // Skip lines that look like addresses or phone numbers
        if (!/\d{5,}/.test(line) && line.length > 3 && line.length < 40) {
            return line
        }
    }

    return 'Receipt'
}

/**
 * Extract subtotal, tax, and total from receipt text
 */
function extractTotals(
    text: string,
    items: BillItem[]
): { subtotal: number; tax: number; total: number } {
    const lines = text.toLowerCase()

    // Try to find explicit totals
    const totalPattern = /(?:total|grand\s*total|amount)\s*:?\s*₹?\s*(\d+(?:\.\d{2})?)/i
    const taxPattern = /(?:tax|gst|vat|cgst|sgst)\s*:?\s*₹?\s*(\d+(?:\.\d{2})?)/i
    const subtotalPattern = /(?:sub\s*total|subtotal)\s*:?\s*₹?\s*(\d+(?:\.\d{2})?)/i

    const totalMatch = lines.match(totalPattern)
    const taxMatch = lines.match(taxPattern)
    const subtotalMatch = lines.match(subtotalPattern)

    // Calculate from items if not found
    const itemsTotal = items.reduce((sum, item) => sum + item.price * item.quantity, 0)

    const subtotal = subtotalMatch ? parseFloat(subtotalMatch[1]) : itemsTotal
    const tax = taxMatch ? parseFloat(taxMatch[1]) : Math.round(itemsTotal * 0.05 * 100) / 100
    const total = totalMatch ? parseFloat(totalMatch[1]) : subtotal + tax

    return { subtotal, tax, total }
}
