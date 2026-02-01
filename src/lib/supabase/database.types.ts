// Supabase Database Types
// Generated from the user's schema with proper Supabase type structure

export type Json =
    | string
    | number
    | boolean
    | null
    | { [key: string]: Json | undefined }
    | Json[]

export interface Database {
    public: {
        Tables: {
            users: {
                Row: {
                    id: number
                    created_at: string
                    phone_no: string | null
                    email: string | null
                    name: string
                }
                Insert: {
                    id?: number
                    created_at?: string
                    phone_no?: string | null
                    email?: string | null
                    name: string
                }
                Update: {
                    id?: number
                    created_at?: string
                    phone_no?: string | null
                    email?: string | null
                    name?: string
                }
                Relationships: []
            }
            groups: {
                Row: {
                    id: number
                    user_ids: Json
                    user_balances: Json | null
                }
                Insert: {
                    id?: number
                    user_ids: Json
                    user_balances?: Json | null
                }
                Update: {
                    id?: number
                    user_ids?: Json
                    user_balances?: Json | null
                }
                Relationships: []
            }
            user_groups: {
                Row: {
                    user_id: number
                    group_id: number
                }
                Insert: {
                    user_id?: number
                    group_id: number
                }
                Update: {
                    user_id?: number
                    group_id?: number
                }
                Relationships: [
                    {
                        foreignKeyName: "user_groups_group_id_fkey"
                        columns: ["group_id"]
                        referencedRelation: "groups"
                        referencedColumns: ["id"]
                    },
                    {
                        foreignKeyName: "user_groups_user_id_fkey"
                        columns: ["user_id"]
                        referencedRelation: "users"
                        referencedColumns: ["id"]
                    }
                ]
            }
            Expenses: {
                Row: {
                    id: number
                    created_at: string
                    owed_to: number
                    owed_by: number
                    item: string
                    amount: number
                    category: string | null
                    group_id: number | null
                    is_settled: boolean
                    split_data: Json | null
                }
                Insert: {
                    id?: number
                    created_at?: string
                    owed_to: number
                    owed_by: number
                    item: string
                    amount: number
                    category?: string | null
                    group_id?: number | null
                    is_settled: boolean
                    split_data: Json | null
                }
                Update: {
                    id?: number
                    created_at?: string
                    owed_to?: number
                    owed_by?: number
                    item?: string
                    amount?: number
                    category?: string | null
                    group_id?: number | null
                    is_settled?: boolean
                    split_data?: Json | null
                }
                Relationships: [
                    {
                        foreignKeyName: "Expenses_owed_to_fkey"
                        columns: ["owed_to"]
                        referencedRelation: "users"
                        referencedColumns: ["id"]
                    },
                    {
                        foreignKeyName: "Expenses_owed_by_fkey"
                        columns: ["owed_by"]
                        referencedRelation: "users"
                        referencedColumns: ["id"]
                    },
                    {
                        foreignKeyName: "Expenses_group_id_fkey"
                        columns: ["group_id"]
                        referencedRelation: "groups"
                        referencedColumns: ["id"]
                    }
                ]
            }
        }
        Views: {
            [_ in never]: never
        }
        Functions: {
            [_ in never]: never
        }
        Enums: {
            [_ in never]: never
        }
        CompositeTypes: {
            [_ in never]: never
        }
    }
}

// Convenience types for easier use
export type Tables<T extends keyof Database['public']['Tables']> = Database['public']['Tables'][T]['Row']
export type InsertTables<T extends keyof Database['public']['Tables']> = Database['public']['Tables'][T]['Insert']
export type UpdateTables<T extends keyof Database['public']['Tables']> = Database['public']['Tables'][T]['Update']

// Specific table types
export type User = Tables<'users'>
export type Group = Tables<'groups'>
export type UserGroup = Tables<'user_groups'>
export type Expense = Tables<'Expenses'>

export type InsertUser = InsertTables<'users'>
export type InsertGroup = InsertTables<'groups'>
export type InsertExpense = InsertTables<'Expenses'>
