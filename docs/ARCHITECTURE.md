# PayFlow - Architecture & Code Documentation

> **PayFlow** is a mobile-first UPI Payments & Expense Management application built with Next.js 16, React 19, and TypeScript.

---

## 🏗️ High-Level Architecture

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                              PAYFLOW APP                                     │
├─────────────────────────────────────────────────────────────────────────────┤
│                                                                              │
│  ┌────────────────────────────────────────────────────────────────────────┐ │
│  │                         PRESENTATION LAYER                              │ │
│  │  ┌──────────┐ ┌──────────┐ ┌──────────┐ ┌──────────┐ ┌──────────┐     │ │
│  │  │   Home   │ │  Groups  │ │   Pay    │ │Analytics │ │ Accounts │     │ │
│  │  │  Screen  │ │  Screen  │ │  Screen  │ │  Screen  │ │  Screen  │     │ │
│  │  └────┬─────┘ └────┬─────┘ └────┬─────┘ └────┬─────┘ └────┬─────┘     │ │
│  │       │            │            │            │            │            │ │
│  │       └────────────┴────────────┴────────────┴────────────┘            │ │
│  │                              │                                          │ │
│  │                    ┌─────────▼─────────┐                               │ │
│  │                    │   Mobile Shell    │                               │ │
│  │                    │  (Tab Navigation) │                               │ │
│  │                    └───────────────────┘                               │ │
│  └────────────────────────────────────────────────────────────────────────┘ │
│                                                                              │
│  ┌────────────────────────────────────────────────────────────────────────┐ │
│  │                         UI COMPONENT LIBRARY                            │ │
│  │  ┌────────┐ ┌────────┐ ┌────────┐ ┌────────┐ ┌────────┐ ┌────────┐   │ │
│  │  │ Button │ │  Card  │ │ Avatar │ │ Dialog │ │ Drawer │ │ Charts │   │ │
│  │  └────────┘ └────────┘ └────────┘ └────────┘ └────────┘ └────────┘   │ │
│  │          ... and 50+ more Radix-based components                       │ │
│  └────────────────────────────────────────────────────────────────────────┘ │
│                                                                              │
│  ┌────────────────────────────────────────────────────────────────────────┐ │
│  │                         STATE & DATA LAYER                              │ │
│  │  ┌─────────────────────┐         ┌─────────────────────────────────┐  │ │
│  │  │     lib/store.ts    │         │     context/AppContext.tsx      │  │ │
│  │  │   (Sample Data &    │         │   (React Context for state)     │  │ │
│  │  │    Utilities)       │         │   + localStorage persistence    │  │ │
│  │  └─────────────────────┘         └─────────────────────────────────┘  │ │
│  └────────────────────────────────────────────────────────────────────────┘ │
│                                                                              │
│  ┌────────────────────────────────────────────────────────────────────────┐ │
│  │                         INFRASTRUCTURE                                  │ │
│  │  Next.js 16 (App Router) │ React 19 │ TypeScript │ Tailwind CSS v4    │ │
│  └────────────────────────────────────────────────────────────────────────┘ │
└─────────────────────────────────────────────────────────────────────────────┘
```

---

## 📁 Project Structure

```
src/
├── app/                          # Next.js App Router
│   ├── layout.tsx               # Root layout with ThemeProvider
│   ├── page.tsx                 # Main entry point (PayFlowApp)
│   ├── globals.css              # Global styles & Tailwind config
│   ├── animate.css              # Custom animations
│   ├── expenses/                # Expenses route (unused currently)
│   ├── groups/                  # Groups route (unused currently)
│   ├── insights/                # Insights route (unused currently)
│   └── pay/                     # Pay route (unused currently)
│
├── components/
│   ├── mobile-shell.tsx         # Mobile container with tab bar
│   ├── Navigation.tsx           # Alternate navigation component
│   ├── bill-scanner.tsx         # OCR + Voice bill scanning
│   ├── theme-provider.tsx       # Dark/light theme support
│   ├── screens/                 # Main application screens
│   │   ├── home-screen.tsx
│   │   ├── pay-screen.tsx
│   │   ├── groups-screen.tsx
│   │   ├── analytics-screen.tsx
│   │   └── accounts-screen.tsx
│   │
│   └── ui/                      # 57 reusable UI components
│       ├── button.tsx
│       ├── card.tsx
│       ├── dialog.tsx
│       ├── chart.tsx
│       └── ... (50+ more)
│
├── context/
│   └── AppContext.tsx           # Global app state (React Context)
│
├── hooks/
│   ├── use-mobile.ts            # Mobile detection hook
│   └── use-toast.ts             # Toast notifications hook
│
└── lib/
    ├── store.ts                 # Data types, sample data, utilities
    └── utils.ts                 # CN classname utility
```

---

## 🔄 Data Flow Architecture

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                            DATA FLOW DIAGRAM                                 │
└─────────────────────────────────────────────────────────────────────────────┘

                    ┌─────────────────────────────────┐
                    │         User Interaction        │
                    │   (Tap, Input, Scan, Voice)     │
                    └────────────────┬────────────────┘
                                     │
                                     ▼
┌────────────────────────────────────────────────────────────────────────────┐
│                              SCREENS                                        │
│                                                                             │
│   ┌─────────────┐    ┌─────────────┐    ┌─────────────┐    ┌────────────┐ │
│   │ HomeScreen  │    │  PayScreen  │    │GroupsScreen │    │ Analytics  │ │
│   │             │    │             │    │             │    │  Screen    │ │
│   │ • Balance   │    │ • UPI Pay   │    │ • Groups    │    │            │ │
│   │ • Contacts  │    │ • QR Scan   │    │ • Expenses  │    │ • Charts   │ │
│   │ • History   │    │ • Amount    │    │ • Splitting │    │ • Stats    │ │
│   └──────┬──────┘    └──────┬──────┘    └──────┬──────┘    └─────┬──────┘ │
│          │                  │                  │                  │        │
└──────────┼──────────────────┼──────────────────┼──────────────────┼────────┘
           │                  │                  │                  │
           ▼                  ▼                  ▼                  ▼
┌─────────────────────────────────────────────────────────────────────────────┐
│                            lib/store.ts                                      │
│                                                                              │
│   ┌─────────────────┐  ┌─────────────────┐  ┌─────────────────────────────┐ │
│   │   SAMPLE_USER   │  │   SAMPLE_       │  │      UTILITY FUNCTIONS      │ │
│   │   SAMPLE_       │  │   TRANSACTIONS  │  │                             │ │
│   │   CONTACTS      │  │   SAMPLE_GROUPS │  │  • formatCurrency()         │ │
│   │   CATEGORIES    │  │                 │  │  • formatDate()             │ │
│   └─────────────────┘  └─────────────────┘  │  • calculateGroupBalances() │ │
│                                              │  • getSpendingByCategory()  │ │
│                                              │  • generateId()             │ │
│                                              └─────────────────────────────┘ │
└─────────────────────────────────────────────────────────────────────────────┘
                                     │
                                     ▼
┌─────────────────────────────────────────────────────────────────────────────┐
│                        context/AppContext.tsx                                │
│                                                                              │
│   ┌─────────────────────────────────────────────────────────────────────┐   │
│   │                         AppProvider                                  │   │
│   │                                                                      │   │
│   │   State:                           Actions:                          │   │
│   │   ┌─────────────────┐             ┌─────────────────────────────┐   │   │
│   │   │ • currentUser   │             │ • addExpense(expense)       │   │   │
│   │   │ • expenses[]    │───────────▶│ • getGroup(id)              │   │   │
│   │   │ • groups[]      │             │ • getUser(id)               │   │   │
│   │   │ • friends[]     │             └─────────────────────────────┘   │   │
│   │   └─────────────────┘                                                │   │
│   │            │                                                         │   │
│   │            ▼                                                         │   │
│   │   ┌─────────────────────────────────────────────────────────────┐   │   │
│   │   │           localStorage Persistence                          │   │   │
│   │   │     Key: 'crystal-kepler-data' → { expenses, groups }       │   │   │
│   │   └─────────────────────────────────────────────────────────────┘   │   │
│   └─────────────────────────────────────────────────────────────────────┘   │
└─────────────────────────────────────────────────────────────────────────────┘
```

---

## 🖥️ Screen Navigation Flow

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                         NAVIGATION ARCHITECTURE                              │
└─────────────────────────────────────────────────────────────────────────────┘

                              ┌─────────────┐
                              │   page.tsx  │
                              │ PayFlowApp  │
                              └──────┬──────┘
                                     │
                        ┌────────────┴────────────┐
                        │                         │
                        ▼                         ▼
              ┌─────────────────┐       ┌─────────────────┐
              │   activeTab     │       │   MobileShell   │
              │     state       │◀─────▶│ (Tab Bar UI)    │
              └─────────────────┘       └─────────────────┘
                        │
      ┌─────────────────┼─────────────────┐
      ▼                 ▼                 ▼
┌───────────┐    ┌───────────┐    ┌───────────┐
│  "home"   │    │  "groups" │    │   "pay"   │
│           │    │           │    │           │
│ HomeScreen│    │GroupsScr. │    │ PayScreen │
└───────────┘    └───────────┘    └───────────┘
      │
      │ onPayClick()
      │
      ▼                 ▼                 ▼
┌───────────┐    ┌───────────┐    ┌───────────┐
│"analytics"│    │ "accounts"│    │  setActive│
│           │    │           │    │ Tab("pay")│
│AnalyticsSc│    │AccountsSc.│    └───────────┘
└───────────┘    └───────────┘


                    ┌─────────────────────────────┐
                    │      BOTTOM TAB BAR         │
                    │                             │
                    │  ┌─────┐ ┌─────┐ ┌─────┐   │
                    │  │Home │ │Group│ │ PAY │   │
                    │  └─────┘ └─────┘ └─────┘   │
                    │  ┌─────────┐ ┌─────────┐   │
                    │  │Analytics│ │Accounts │   │
                    │  └─────────┘ └─────────┘   │
                    │                             │
                    └─────────────────────────────┘
```

---

## 📱 Screen Components Deep Dive

### 1️⃣ Home Screen

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                            HOME SCREEN                                       │
├─────────────────────────────────────────────────────────────────────────────┤
│                                                                              │
│  ┌────────────────────────────────────────────────────────────────────────┐ │
│  │  HEADER                                                                 │ │
│  │  "Welcome back, Rahul Sharma"                          [Avatar]        │ │
│  └────────────────────────────────────────────────────────────────────────┘ │
│                                                                              │
│  ┌────────────────────────────────────────────────────────────────────────┐ │
│  │  BALANCE CARD (Gradient: primary)                                       │ │
│  │  ┌────────────────────────────────────────────────────────────────┐    │ │
│  │  │  Available Balance                                              │    │ │
│  │  │  ₹45,250                                                        │    │ │
│  │  │                                                                  │    │ │
│  │  │  ┌─────────────┐  ┌─────────────┐                               │    │ │
│  │  │  │ ↗ Send      │  │ ↙ Request   │                               │    │ │
│  │  │  └─────────────┘  └─────────────┘                               │    │ │
│  │  └────────────────────────────────────────────────────────────────┘    │ │
│  └────────────────────────────────────────────────────────────────────────┘ │
│                                                                              │
│  ┌────────────────────────────────────────────────────────────────────────┐ │
│  │  QUICK ACTIONS (4-column grid)                                          │ │
│  │  ┌──────┐  ┌──────┐  ┌──────┐  ┌──────┐                                │ │
│  │  │Scan  │  │Mobile│  │Cards │  │History│                               │ │
│  │  │QR    │  │      │  │      │  │      │                                │ │
│  │  └──────┘  └──────┘  └──────┘  └──────┘                                │ │
│  └────────────────────────────────────────────────────────────────────────┘ │
│                                                                              │
│  ┌────────────────────────────────────────────────────────────────────────┐ │
│  │  RECENT CONTACTS (Horizontal scroll)                                    │ │
│  │  [Priya] [Amit] [Sneha] [Vikram] [Anita] →                             │ │
│  └────────────────────────────────────────────────────────────────────────┘ │
│                                                                              │
│  ┌────────────────────────────────────────────────────────────────────────┐ │
│  │  RECENT TRANSACTIONS                                                    │ │
│  │  ┌──────────────────────────────────────────────────────────────────┐  │ │
│  │  │ ↗  Swiggy Order          Today              -₹450                │  │ │
│  │  │ ↗  Uber Ride             Yesterday          -₹1,200              │  │ │
│  │  │ ↙  From Amit Kumar       Yesterday          +₹5,000 (green)      │  │ │
│  │  │ ↗  Amazon Purchase       2 days ago         -₹2,500              │  │ │
│  │  │ ↗  Netflix               3 days ago         -₹899                │  │ │
│  │  └──────────────────────────────────────────────────────────────────┘  │ │
│  └────────────────────────────────────────────────────────────────────────┘ │
│                                                                              │
│  ┌────────────────────────────────────────────────────────────────────────┐ │
│  │  PROMO BANNER                                                           │ │
│  │  [🛡] Your payments are secured - 256-bit encryption                   │ │
│  └────────────────────────────────────────────────────────────────────────┘ │
└─────────────────────────────────────────────────────────────────────────────┘
```

### 2️⃣ Pay Screen

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                            PAY SCREEN                                        │
├─────────────────────────────────────────────────────────────────────────────┤
│                                                                              │
│           STEP 1: SELECT               STEP 2: AMOUNT              STEP 3   │
│           ─────────────                ─────────────               ────────  │
│           Select Contact               Enter Amount                Confirm   │
│                                                                              │
│  ┌─────────────────────────────────────────────────────────────────────────┐│
│  │                      STATE MACHINE FLOW                                  ││
│  │                                                                          ││
│  │   ┌──────────────┐    ┌──────────────┐    ┌──────────────┐              ││
│  │   │              │    │              │    │   SUCCESS    │              ││
│  │   │   SELECT     │───▶│   AMOUNT     │───▶│              │              ││
│  │   │   CONTACT    │    │   INPUT      │    │   ✓ ₹500     │              ││
│  │   │              │    │              │    │   sent to    │              ││
│  │   │ [Search Bar] │    │ [₹ Input]    │    │   Priya      │              ││
│  │   │ [Contact     │    │ [Category]   │    │              │              ││
│  │   │  List]       │    │ [Note]       │    │ [Done]       │              ││
│  │   └──────────────┘    └──────────────┘    └──────────────┘              ││
│  │         │                    │                    │                      ││
│  │         │ select             │ submit             │ complete             ││
│  │         │ contact            │ amount             │                      ││
│  │         ▼                    ▼                    ▼                      ││
│  │   selectedContact       handleAmount         handlePayment               ││
│  │   set                   Submit               → simulate                  ││
│  └─────────────────────────────────────────────────────────────────────────┘│
│                                                                              │
│  PAYMENT FLOW SIMULATION:                                                    │
│  1. User selects contact from SAMPLE_CONTACTS                                │
│  2. User enters amount and optional note                                     │
│  3. Simulated 2s delay for "processing"                                      │
│  4. Success screen with animation                                            │
└─────────────────────────────────────────────────────────────────────────────┘
```

### 3️⃣ Groups Screen

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                            GROUPS SCREEN                                     │
├─────────────────────────────────────────────────────────────────────────────┤
│                                                                              │
│  VIEW MODES:                                                                 │
│  ┌──────────────┐  ┌──────────────┐  ┌──────────────┐  ┌──────────────┐    │
│  │    LIST      │  │   DETAIL     │  │    ADD       │  │   CREATE     │    │
│  │              │  │              │  │   EXPENSE    │  │   GROUP      │    │
│  └──────┬───────┘  └──────┬───────┘  └──────┬───────┘  └──────┬───────┘    │
│         │                 │                 │                 │             │
│         ▼                 ▼                 ▼                 ▼             │
│  ┌──────────────────────────────────────────────────────────────────────┐  │
│  │                                                                       │  │
│  │  LIST VIEW:                                                           │  │
│  │  ┌────────────────────────────────────────────────────────────────┐  │  │
│  │  │  Goa Trip 2026           │  4 members  │  ₹22,400 total        │  │  │
│  │  │      Balance: Priya owes you ₹2,200                            │  │  │
│  │  ├────────────────────────────────────────────────────────────────┤  │  │
│  │  │  Flatmates               │  3 members  │  ₹9,000 total         │  │  │
│  │  │      Balance: You owe Vikram ₹500                              │  │  │
│  │  └────────────────────────────────────────────────────────────────┘  │  │
│  │                                                                       │  │
│  │  DETAIL VIEW (Single Group):                                          │  │
│  │  ┌────────────────────────────────────────────────────────────────┐  │  │
│  │  │  [←] Goa Trip 2026                        [📷 Scan Bill]       │  │  │
│  │  ├────────────────────────────────────────────────────────────────┤  │  │
│  │  │  BALANCES:                                                      │  │  │
│  │  │  • Priya owes you ₹2,200                                       │  │  │
│  │  │  • Amit owes you ₹1,000                                        │  │  │
│  │  │  • Sneha: settled                                               │  │  │
│  │  ├────────────────────────────────────────────────────────────────┤  │  │
│  │  │  EXPENSES:                                                      │  │  │
│  │  │  • Hotel Booking    ₹12,000   by You                           │  │  │
│  │  │  • Dinner          ₹3,200    by Priya                          │  │  │
│  │  │  • Water Sports    ₹4,800    by Amit                           │  │  │
│  │  └────────────────────────────────────────────────────────────────┘  │  │
│  │                                                                       │  │
│  └──────────────────────────────────────────────────────────────────────┘  │
│                                                                              │
│  FEATURES:                                                                   │
│  • Create new groups with selected members                                   │
│  • Add expenses with category, payer, and split selection                    │
│  • Bill Scanner integration for OCR-based expense entry                      │
│  • Automatic balance calculation using calculateGroupBalances()              │
└─────────────────────────────────────────────────────────────────────────────┘
```

### 4️⃣ Bill Scanner Component

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                            BILL SCANNER                                      │
├─────────────────────────────────────────────────────────────────────────────┤
│                                                                              │
│  INPUT METHODS:                                                              │
│  ┌──────────────┐  ┌──────────────┐  ┌──────────────┐                       │
│  │   📷 Camera  │  │   📁 Upload  │  │   🎤 Voice   │                       │
│  │              │  │              │  │              │                       │
│  │  Capture     │  │  Select      │  │  Speak to    │                       │
│  │  bill photo  │  │  image file  │  │  add items   │                       │
│  └──────────────┘  └──────────────┘  └──────────────┘                       │
│         │                 │                 │                                │
│         └────────────────┬┴─────────────────┘                                │
│                          ▼                                                   │
│  ┌───────────────────────────────────────────────────────────────────────┐  │
│  │                    simulateOCR() Function                              │  │
│  │                                                                        │  │
│  │   Input: Image Data (base64)                                           │  │
│  │   Output: ParsedBill {                                                 │  │
│  │     items: BillItem[],                                                 │  │
│  │     subtotal: number,                                                  │  │
│  │     tax: number,                                                       │  │
│  │     total: number,                                                     │  │
│  │     merchantName?: string                                              │  │
│  │   }                                                                    │  │
│  │                                                                        │  │
│  │   Note: Currently returns mock data; replace with                      │  │
│  │         Tesseract.js or cloud OCR in production                        │  │
│  └───────────────────────────────────────────────────────────────────────┘  │
│                          │                                                   │
│                          ▼                                                   │
│  ┌───────────────────────────────────────────────────────────────────────┐  │
│  │                    SPLIT SESSION UI                                    │  │
│  │                                                                        │  │
│  │   ┌─────────────────────────────────────────────────────────────────┐ │  │
│  │   │  ITEM LIST                                                       │ │  │
│  │   │  ┌───────────────────────────────────────────────────────────┐  │ │  │
│  │   │  │  Paneer Tikka        ₹320      [You] [Priya] [Amit]       │  │ │  │
│  │   │  │  Butter Naan x2      ₹120      [You] [Sneha]              │  │ │  │
│  │   │  │  Dal Makhani         ₹280      [Everyone]                  │  │ │  │
│  │   │  │  Gulab Jamun         ₹150      [Priya] [Sneha]            │  │ │  │
│  │   │  └───────────────────────────────────────────────────────────┘  │ │  │
│  │   │                                                                  │ │  │
│  │   │  MEMBER TOTALS:                                                  │ │  │
│  │   │  • You: ₹218    • Priya: ₹292    • Amit: ₹175    • Sneha: ₹185  │ │  │
│  │   └─────────────────────────────────────────────────────────────────┘ │  │
│  │                                                                        │  │
│  │   VOICE COMMANDS (useVoiceRecognition hook):                          │  │
│  │   • "add chicken biryani 350"                                          │  │
│  │   • "assign paneer to amit and priya"                                  │  │
│  │   • "split dal among everyone"                                         │  │
│  │   • "change naan price to 140"                                         │  │
│  │                                                                        │  │
│  │   processCommand() Natural Language Parser:                            │  │
│  │   → Parses: action (add/assign/change/split)                          │  │
│  │   → Extracts: item names, amounts, member names                       │  │
│  └───────────────────────────────────────────────────────────────────────┘  │
└─────────────────────────────────────────────────────────────────────────────┘
```

### 5️⃣ Analytics Screen

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                            ANALYTICS SCREEN                                  │
├─────────────────────────────────────────────────────────────────────────────┤
│                                                                              │
│  ┌────────────────────────────────────────────────────────────────────────┐ │
│  │  TIME PERIOD SELECTOR                                                   │ │
│  │  ┌─────────┐  ┌─────────┐  ┌─────────┐  ┌─────────┐                    │ │
│  │  │  Week   │  │  Month  │  │  Year   │  │   All   │                    │ │
│  │  └─────────┘  └─────────┘  └─────────┘  └─────────┘                    │ │
│  └────────────────────────────────────────────────────────────────────────┘ │
│                                                                              │
│  ┌────────────────────────────────────────────────────────────────────────┐ │
│  │  SPENDING OVERVIEW                                                      │ │
│  │  ┌─────────────────────────────────────────────────────────────────┐   │ │
│  │  │  Total Spent This Month                                          │   │ │
│  │  │  ₹11,649                                                         │   │ │
│  │  │  ─────────────────────────────────                               │   │ │
│  │  │  Budget: ₹50,000        23% used                                 │   │ │
│  │  └─────────────────────────────────────────────────────────────────┘   │ │
│  └────────────────────────────────────────────────────────────────────────┘ │
│                                                                              │
│  ┌────────────────────────────────────────────────────────────────────────┐ │
│  │  SPENDING BY CATEGORY (Recharts Pie Chart)                             │ │
│  │                                                                         │ │
│  │                     ┌───────────────────┐                               │ │
│  │                    ╱                     ╲                              │ │
│  │                   │    🍕 Food: 45%      │                              │ │
│  │                   │    🚗 Transport: 20% │                              │ │
│  │                   │    🛒 Shopping: 18%  │                              │ │
│  │                    ╲   💡 Bills: 12%    ╱                               │ │
│  │                     ╲   🎬 Other: 5%  ╱                                 │ │
│  │                      ╲_______________╱                                  │ │
│  │                                                                         │ │
│  └────────────────────────────────────────────────────────────────────────┘ │
│                                                                              │
│  ┌────────────────────────────────────────────────────────────────────────┐ │
│  │  TRENDS (Line/Bar Chart)                                                │ │
│  │                                                                         │ │
│  │  ₹│      ___                                                           │ │
│  │   │     /   \                                                          │ │
│  │   │    /     \___    ___                                               │ │
│  │   │   /          \  /   \                                              │ │
│  │   │__/            \/     \___                                          │ │
│  │   └─────────────────────────────                                       │ │
│  │    Mon  Tue  Wed  Thu  Fri  Sat  Sun                                   │ │
│  └────────────────────────────────────────────────────────────────────────┘ │
│                                                                              │
│  DATA SOURCE:                                                                │
│  • getSpendingByCategory(SAMPLE_TRANSACTIONS)                               │
│  • getMonthlySpending(SAMPLE_TRANSACTIONS)                                  │
│                                                                              │
│  CHART LIBRARY: Recharts (with @/components/ui/chart.tsx wrapper)           │
└─────────────────────────────────────────────────────────────────────────────┘
```

### 6️⃣ Accounts Screen

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                            ACCOUNTS SCREEN                                   │
├─────────────────────────────────────────────────────────────────────────────┤
│                                                                              │
│  VIEW MODES: "list" | "transactions" | "add"                                │
│                                                                              │
│  ┌────────────────────────────────────────────────────────────────────────┐ │
│  │  ACCOUNTS LIST                                                          │ │
│  │  ┌────────────────────────────────────────────────────────────────┐    │ │
│  │  │  🏦 Main Account (Bank)           ₹45,250                       │    │ │
│  │  ├────────────────────────────────────────────────────────────────┤    │ │
│  │  │  👛 PayFlow Wallet                ₹2,500                        │    │ │
│  │  ├────────────────────────────────────────────────────────────────┤    │ │
│  │  │  💳 Credit Card                   -₹8,500 (red)                 │    │ │
│  │  ├────────────────────────────────────────────────────────────────┤    │ │
│  │  │  🐷 Savings                       ₹1,25,000                     │    │ │
│  │  └────────────────────────────────────────────────────────────────┘    │ │
│  │                                                                         │ │
│  │  Total Net Worth: ₹1,64,250                                             │ │
│  └────────────────────────────────────────────────────────────────────────┘ │
│                                                                              │
│  ┌────────────────────────────────────────────────────────────────────────┐ │
│  │  TRANSACTION FILTERS                                                    │ │
│  │  ┌────────────┐  ┌────────────┐  ┌────────────┐                        │ │
│  │  │    All     │  │   Income   │  │   Expense  │                        │ │
│  │  └────────────┘  └────────────┘  └────────────┘                        │ │
│  │                                                                         │ │
│  │  [🔍 Search transactions...]                                            │ │
│  └────────────────────────────────────────────────────────────────────────┘ │
│                                                                              │
│  ┌────────────────────────────────────────────────────────────────────────┐ │
│  │  ADD TRANSACTION FORM                                                   │ │
│  │  ┌─────────────────────────────────────────────────────────────────┐   │ │
│  │  │  Type:     ◉ Expense  ○ Income                                   │   │ │
│  │  │  Amount:   [₹_______]                                            │   │ │
│  │  │  Category: [▼ Food & Dining          ]                           │   │ │
│  │  │  Note:     [______________________]                              │   │ │
│  │  │                                                                  │   │ │
│  │  │  [Add Transaction]                                               │   │ │
│  │  └─────────────────────────────────────────────────────────────────┘   │ │
│  └────────────────────────────────────────────────────────────────────────┘ │
│                                                                              │
│  handleAddTransaction():                                                     │
│  → Creates new Transaction with generateId()                                 │
│  → Adds to local transactions state                                          │
│  → Updates display                                                           │
└─────────────────────────────────────────────────────────────────────────────┘
```

---

## 🧩 Component Architecture

### UI Component Library

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                         UI COMPONENT HIERARCHY                               │
└─────────────────────────────────────────────────────────────────────────────┘

                            @/components/ui/
                                   │
        ┌──────────────────────────┼──────────────────────────┐
        │                          │                          │
        ▼                          ▼                          ▼
  ┌─────────────┐          ┌─────────────┐          ┌─────────────┐
  │  PRIMITIVES │          │   INPUTS    │          │  FEEDBACK   │
  │             │          │             │          │             │
  │ • Button    │          │ • Input     │          │ • Toast     │
  │ • Card      │          │ • Textarea  │          │ • Dialog    │
  │ • Avatar    │          │ • Select    │          │ • Alert     │
  │ • Badge     │          │ • Checkbox  │          │ • Progress  │
  │ • Separator │          │ • Switch    │          │ • Spinner   │
  │ • Skeleton  │          │ • Slider    │          │ • Sheet     │
  └─────────────┘          │ • Calendar  │          │ • Drawer    │
                           │ • InputOTP  │          └─────────────┘
                           └─────────────┘
        │                          │                          │
        ▼                          ▼                          ▼
  ┌─────────────┐          ┌─────────────┐          ┌─────────────┐
  │  NAVIGATION │          │   DISPLAY   │          │    DATA     │
  │             │          │             │          │             │
  │ • Tabs      │          │ • Chart     │          │ • Table     │
  │ • Menubar   │          │ • Carousel  │          │ • Form      │
  │ • Breadcrumb│          │ • Accordion │          │ • Command   │
  │ • Pagination│          │ • Collapsible          │ • Popover   │
  │ • Sidebar   │          │ • Tooltip   │          │ • Dropdown  │
  └─────────────┘          │ • HoverCard │          └─────────────┘
                           └─────────────┘

FOUNDATION LIBRARIES:
├── Radix UI Primitives (headless, accessible)
├── class-variance-authority (variant styling)
├── tailwind-merge (class merging)
├── lucide-react (icons)
├── recharts (charts)
└── framer-motion (animations)
```

### Styling Architecture

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                         STYLING SYSTEM                                       │
└─────────────────────────────────────────────────────────────────────────────┘

globals.css
    │
    ├── CSS Custom Properties (Design Tokens)
    │   ├── --background, --foreground
    │   ├── --primary, --primary-foreground
    │   ├── --secondary, --muted
    │   ├── --card, --border
    │   └── --chart-1 through --chart-5
    │
    ├── Dark Theme Variables
    │   └── .dark { ... }
    │
    └── Tailwind CSS v4 Configuration
        └── @import "tailwindcss"

animate.css
    │
    └── Custom Keyframe Animations
        ├── fade-in, slide-up, scale-in
        ├── ios-press (touch feedback)
        └── glassmorphism effects

cn() Utility (lib/utils.ts)
    │
    └── clsx + tailwind-merge
        → Conditional class composition
        → Deduplication of conflicting classes
```

---

## 🔧 Key Utilities & Functions

### lib/store.ts Functions

```typescript
┌─────────────────────────────────────────────────────────────────────────────┐
│                         UTILITY FUNCTIONS                                    │
└─────────────────────────────────────────────────────────────────────────────┘

formatCurrency(amount: number): string
├── Uses Intl.NumberFormat('en-IN')
├── Currency: INR (₹)
└── Example: 45250 → "₹45,250"

formatDate(dateString: string): string
├── Returns relative time strings
├── "Today", "Yesterday", "X days ago"
└── Fallback: "15 Jan" format

calculateGroupBalances(group: ExpenseGroup): Balance[]
├── Iterates through all expenses
├── Calculates paid vs owed amounts
└── Returns array of who owes whom

getSpendingByCategory(transactions: Transaction[]): CategorySpending[]
├── Filters debit transactions
├── Aggregates by category
└── Used for pie charts

getMonthlySpending(transactions: Transaction[]): number
├── Filters current month debits
└── Returns total spent this month

generateId(): string
└── Math.random().toString(36).substring(2, 9)
```

---

## 🎨 Theme System

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                         THEMING ARCHITECTURE                                 │
└─────────────────────────────────────────────────────────────────────────────┘

                    ┌─────────────────────────┐
                    │     ThemeProvider       │
                    │   (next-themes)         │
                    │                         │
                    │   defaultTheme: "dark"  │
                    │   attribute: "class"    │
                    └───────────┬─────────────┘
                                │
                    ┌───────────▼───────────┐
                    │    <html class="dark"> │
                    └───────────┬───────────┘
                                │
        ┌───────────────────────┼───────────────────────┐
        │                       │                       │
        ▼                       ▼                       ▼
┌───────────────┐      ┌───────────────┐      ┌───────────────┐
│  :root vars   │      │  .dark vars   │      │  Component    │
│  (light mode) │      │  (dark mode)  │      │  styles       │
│               │      │               │      │               │
│ --background: │      │ --background: │      │ bg-background │
│   0 0% 100%   │      │   0 0% 3.9%   │      │ text-primary  │
│               │      │               │      │ border-border │
│ --primary:    │      │ --primary:    │      │               │
│   221 83% 53% │      │   217 91% 60% │      │               │
└───────────────┘      └───────────────┘      └───────────────┘
```

---

## 📦 Dependencies Overview

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                         KEY DEPENDENCIES                                     │
└─────────────────────────────────────────────────────────────────────────────┘

FRAMEWORK & RUNTIME
├── next@16.1.6         - React framework with App Router
├── react@19.2.3        - UI library
└── typescript@5        - Type safety

UI PRIMITIVES (Radix UI)
├── @radix-ui/react-avatar
├── @radix-ui/react-dialog
├── @radix-ui/react-tabs
├── @radix-ui/react-switch
└── ... (8 more)

STYLING
├── tailwindcss@4.1.18  - Utility CSS
├── tailwind-merge      - Class merging
├── class-variance-authority - Variant patterns
└── tw-animate-css      - Animation utilities

DATA VIZ & FORMS
├── recharts@3.7.0      - Charts library
├── react-hook-form     - Form management
├── zod@4.3.6           - Schema validation
└── date-fns@4.1.0      - Date utilities

INTERACTIONS
├── framer-motion       - Animations
├── embla-carousel-react - Carousel
├── vaul                - Drawer component
└── sonner              - Toast notifications

ICONS
└── lucide-react@0.563.0 - Icon library
```

---

## 🚀 Running the Application

```bash
# Development
npm run dev
# → Runs at http://localhost:3000

# Production Build
npm run build
npm start

# Linting
npm run lint
```

---

## 📝 Summary

**PayFlow** is a modern, mobile-first expense management app featuring:

1. **5 Main Screens**: Home, Groups, Pay, Analytics, Accounts
2. **Bill Scanning**: OCR simulation + voice commands for expense entry
3. **Group Splitting**: Automatic balance calculation for shared expenses
4. **UPI Simulation**: Simulated payment flow with contact selection
5. **Analytics**: Visual spending insights with charts
6. **iOS-like UI**: Premium animations, glassmorphism, and native-feel interactions

The architecture follows a **screen-based component pattern** with shared state in `lib/store.ts` and optional React Context for more complex state management. The UI is built on **Radix primitives** styled with **Tailwind CSS** for a consistent, accessible experience.
