
import { createWorker, PSM } from 'tesseract.js';
import * as path from 'path';

// Mock types
interface BillItem {
    id: string;
    name: string;
    quantity: number;
    price: number;
    assignedTo: string[];
    confidence?: number;
}

interface ParsedLine {
    text: string;
    amount: number | null;
    quantity: number;
}

interface ParsedBill {
    items: BillItem[];
    subtotal: number;
    tax: number;
    total: number;
    merchantName?: string;
    date?: string;
    receiptUrl?: string;
}

// Logic copied from ocr.service.ts
function cleanItemName(name: string): string {
    return name
        .replace(/[|!1l]/g, match => {
            if (/\d/.test(match)) return match
            return ''
        })
        .replace(/\s+/g, ' ')
        .replace(/^[-–—•·*]+/, '')
        .replace(/[-–—•·*]+$/, '')
        .trim()
        .replace(/\b\w/g, c => c.toUpperCase())
}

function parseLine(line: string): ParsedLine {
    const patterns = [
        // "2 x Item Name    ₹200"
        /^(\d+)\s*[xX×]\s*(.+?)\s+₹?\s*(\d+(?:\.\d{2})?)\s*$/,
        // "Item Name x2    ₹200"
        /^(.+?)\s*[xX×]\s*(\d+)\s+₹?\s*(\d+(?:\.\d{2})?)\s*$/,
        // "Item Name    200.00"
        /^(.+?)\s{2,}(\d+(?:\.\d{2})?)$/,
        // "Item Name ₹200"
        /^(.+?)\s+₹\s*(\d+(?:\.\d{2})?)\s*$/,
        // "Item Name Rs.200"
        /^(.+?)\s+[Rr][Ss]\.?\s*(\d+(?:\.\d{2})?)\s*$/,
        // "Item Name        200" (multiple spaces then amount)
        /^(.+?)\s{3,}(\d+)\s*$/,
    ]

    for (const pattern of patterns) {
        const match = line.match(pattern)
        if (match) {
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

function parseReceiptText(text: string): BillItem[] {
    const lines = text.split('\n').filter(line => line.trim())
    const items: BillItem[] = []

    for (const line of lines) {
        const parsed = parseLine(line)
        if (parsed.amount !== null && parsed.text.length > 1) {
            items.push({
                id: Math.random().toString(36).substring(7),
                name: cleanItemName(parsed.text),
                quantity: parsed.quantity,
                price: parsed.amount,
                assignedTo: [],
                confidence: 0.7,
            })
        }
    }
    return items
}

function extractTotals(text: string, items: BillItem[]): { subtotal: number; tax: number; total: number } {
    const lines = text.toLowerCase()

    // Adjusted patterns to be more flexible
    const totalPattern = /(?:total|grand\s*total|amount|net\s*total)\s*:?\s*₹?\s*(\d+(?:\.\d{2})?)/i
    const taxPattern = /(?:tax|gst|vat|cgst|sgst|s\.c\.)\s*@?\d*%?\s*:?\s*₹?\s*(\d+(?:\.\d{2})?)/i
    const subtotalPattern = /(?:sub\s*total|subtotal)\s*:?\s*₹?\s*(\d+(?:\.\d{2})?)/i

    // Simple parser for demonstration - just taking first
    const totalMatch = lines.match(totalPattern)
    const taxMatch = lines.match(taxPattern)
    const subtotalMatch = lines.match(subtotalPattern)

    const itemsTotal = items.reduce((sum, item) => sum + item.price * item.quantity, 0)
    const subtotal = subtotalMatch ? parseFloat(subtotalMatch[1]) : itemsTotal
    const tax = taxMatch ? parseFloat(taxMatch[1]) : 0
    // If total found, use it. If not, calc.
    const total = totalMatch ? parseFloat(totalMatch[1]) : (subtotal + tax)

    return { subtotal, tax, total }
}

async function testOCR() {
    console.log("Starting OCR Test on User Image...");
    const imagePath = 'C:/Users/Arjun/.gemini/antigravity/brain/acff23a3-a7ed-4889-8a44-741015f55b40/uploaded_media_1769955440665.jpg'; // User provided image

    try {
        const worker = await createWorker('eng', 1, {
            logger: m => console.log(m)
        });

        // Detect orientation
        console.log("Detecting orientation...");
        const osd = await worker.detect(imagePath);
        console.log("OSD Result:", JSON.stringify(osd, null, 2));

        // PSM 6 usually works for block text like receipts
        await worker.setParameters({
            tessedit_pageseg_mode: PSM.SINGLE_BLOCK,
        });

        const ret = await worker.recognize(imagePath);
        console.log("OCR Recognition Complete.");

        const text = ret.data.text;
        console.log("Extracted Text Preview:\n", text);

        const items = parseReceiptText(text);
        const totals = extractTotals(text, items);

        const result = {
            items,
            ...totals
        };

        console.log("\nParsed Bill Result:");
        console.log(JSON.stringify(result, null, 2));

        await worker.terminate();

    } catch (error) {
        console.error("Test Failed:", error);
    }
}

testOCR();
