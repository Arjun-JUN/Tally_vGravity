// API Route: Parse bill from image or voice
import { NextRequest, NextResponse } from 'next/server';
import { generateId } from '@/lib/store';
import type { ParseBillRequest, ParseBillResponse, BillItem } from '@/lib/types/expense-splitting';

/**
 * Process voice transcript into bill items
 * Handles commands like:
 * - "add chicken biryani 350"
 * - "paneer tikka 320"
 * - "2 butter naan 120"
 */
function parseVoiceTranscript(transcript: string): BillItem[] {
    const items: BillItem[] = [];
    const lines = transcript.split(/[,\n;]+/).map(s => s.trim()).filter(Boolean);

    for (const line of lines) {
        // Pattern: [quantity] [item name] [price]
        const pattern = /^(?:add\s+)?(\d+)?\s*(.+?)\s+(?:for\s+)?(?:₹)?(\d+)$/i;
        const match = line.match(pattern);

        if (match) {
            const quantity = match[1] ? parseInt(match[1]) : 1;
            const name = match[2].trim();
            const price = parseInt(match[3]);

            if (name && !isNaN(price)) {
                items.push({
                    id: generateId(),
                    name: name.charAt(0).toUpperCase() + name.slice(1),
                    quantity,
                    price,
                    assignedTo: [],
                    confidence: 0.9,
                });
            }
        }
    }

    return items;
}

/**
 * Simulate OCR parsing (returns mock data)
 * In production, this would call Google Vision API or Tesseract.js
 */
function simulateOCRParsing(imageData: string): BillItem[] {
    // Generate a consistent mock bill based on image hash
    const hash = imageData.length % 5;

    const mockBills = [
        // Restaurant bill
        [
            { id: generateId(), name: 'Paneer Tikka', quantity: 1, price: 320, assignedTo: [], confidence: 0.92 },
            { id: generateId(), name: 'Butter Naan', quantity: 2, price: 120, assignedTo: [], confidence: 0.88 },
            { id: generateId(), name: 'Dal Makhani', quantity: 1, price: 280, assignedTo: [], confidence: 0.95 },
            { id: generateId(), name: 'Gulab Jamun', quantity: 2, price: 150, assignedTo: [], confidence: 0.85 },
        ],
        // Coffee shop
        [
            { id: generateId(), name: 'Cappuccino', quantity: 2, price: 350, assignedTo: [], confidence: 0.94 },
            { id: generateId(), name: 'Cold Brew', quantity: 1, price: 280, assignedTo: [], confidence: 0.91 },
            { id: generateId(), name: 'Croissant', quantity: 3, price: 420, assignedTo: [], confidence: 0.87 },
        ],
        // Bar/Pub
        [
            { id: generateId(), name: 'Kingfisher Beer', quantity: 3, price: 600, assignedTo: [], confidence: 0.93 },
            { id: generateId(), name: 'French Fries', quantity: 2, price: 280, assignedTo: [], confidence: 0.89 },
            { id: generateId(), name: 'Chicken Wings', quantity: 1, price: 450, assignedTo: [], confidence: 0.86 },
            { id: generateId(), name: 'Mocktail', quantity: 2, price: 380, assignedTo: [], confidence: 0.90 },
        ],
        // Grocery store
        [
            { id: generateId(), name: 'Milk 1L', quantity: 2, price: 120, assignedTo: [], confidence: 0.96 },
            { id: generateId(), name: 'Bread', quantity: 1, price: 45, assignedTo: [], confidence: 0.94 },
            { id: generateId(), name: 'Eggs (12)', quantity: 1, price: 85, assignedTo: [], confidence: 0.92 },
            { id: generateId(), name: 'Vegetables', quantity: 1, price: 180, assignedTo: [], confidence: 0.78 },
        ],
        // Movie theater
        [
            { id: generateId(), name: 'Movie Ticket', quantity: 4, price: 1200, assignedTo: [], confidence: 0.97 },
            { id: generateId(), name: 'Large Popcorn', quantity: 2, price: 500, assignedTo: [], confidence: 0.91 },
            { id: generateId(), name: 'Soft Drink', quantity: 4, price: 400, assignedTo: [], confidence: 0.88 },
        ],
    ];

    return mockBills[hash];
}

export async function POST(request: NextRequest) {
    try {
        const body: ParseBillRequest = await request.json();

        if (!body.type || !body.data || !body.groupId) {
            return NextResponse.json(
                { success: false, error: 'Missing required fields: type, data, groupId' },
                { status: 400 }
            );
        }

        let items: BillItem[] = [];
        let processingMethod: 'local' | 'cloud' | 'voice' = 'local';
        const warnings: string[] = [];

        if (body.type === 'voice') {
            // Voice input processing
            processingMethod = 'voice';
            items = parseVoiceTranscript(body.data);

            if (items.length === 0) {
                warnings.push('Could not parse any items from voice input. Try: "add item name price"');
            }
        } else if (body.type === 'image') {
            // Image OCR processing
            if (body.useCloudOCR) {
                // Would call Google Vision API here
                processingMethod = 'cloud';
                items = simulateOCRParsing(body.data);
                warnings.push('Note: Using simulated OCR. Connect Google Vision API for production.');
            } else {
                // Try local first, fallback to cloud if confidence is low
                processingMethod = 'local';
                items = simulateOCRParsing(body.data);

                const avgConfidence = items.reduce((sum, i) => sum + (i.confidence || 0), 0) / items.length;
                if (avgConfidence < 0.7) {
                    warnings.push('Low confidence OCR result. Consider using cloud OCR for better accuracy.');
                }
            }
        }

        // Calculate totals
        const subtotal = items.reduce((sum, item) => sum + item.price * item.quantity, 0);
        const tax = Math.round(subtotal * 0.05); // 5% GST estimate
        const total = subtotal + tax;

        const response: ParseBillResponse = {
            success: true,
            bill: {
                items,
                subtotal,
                tax,
                total,
                merchantName: processingMethod === 'voice' ? 'Voice Entry' : 'Scanned Receipt',
                date: new Date().toISOString().split('T')[0],
            },
            processingMethod,
            warnings: warnings.length > 0 ? warnings : undefined,
        };

        return NextResponse.json(response);
    } catch (error) {
        console.error('Parse error:', error);
        return NextResponse.json(
            { success: false, error: 'Failed to parse bill' },
            { status: 500 }
        );
    }
}
