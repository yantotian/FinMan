export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "17.2"
  }
  graphql_public: {
    Tables: {
      [_ in never]: never
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      graphql: {
        Args: {
          extensions?: Json
          operationName?: string
          query?: string
          variables?: Json
        }
        Returns: Json
      }
    }
    Enums: {
      [_ in never]: never
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
  public: {
    Tables: {
      bank_accounts: {
        Row: {
          account_name: string
          account_type: string
          bank_name: string
          created_at: string
          id: string
          interest_rate: number | null
          is_active: boolean
          net_daily_interest: number
          notes: string | null
          owner_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          account_name: string
          account_type?: string
          bank_name: string
          created_at?: string
          id?: string
          interest_rate?: number | null
          is_active?: boolean
          net_daily_interest?: number
          notes?: string | null
          owner_id?: string
          updated_at?: string
        }
        Update: {
          account_name?: string
          account_type?: string
          bank_name?: string
          created_at?: string
          id?: string
          interest_rate?: number | null
          is_active?: boolean
          net_daily_interest?: number
          notes?: string | null
          owner_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "bank_accounts_owner_id_fkey"
            columns: ["owner_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "bank_accounts_owner_id_fkey"
            columns: ["owner_id"]
            isOneToOne: false
            referencedRelation: "public_profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      bank_balance_entries: {
        Row: {
          account_id: string
          balance: number
          created_at: string
          id: string
          note: string | null
          owner_id: string
          period: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          account_id: string
          balance: number
          created_at?: string
          id?: string
          note?: string | null
          owner_id?: string
          period: string
          updated_at?: string
        }
        Update: {
          account_id?: string
          balance?: number
          created_at?: string
          id?: string
          note?: string | null
          owner_id?: string
          period?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "bank_balance_entries_account_id_fkey"
            columns: ["account_id"]
            isOneToOne: false
            referencedRelation: "bank_accounts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "bank_balance_entries_owner_id_fkey"
            columns: ["owner_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "bank_balance_entries_owner_id_fkey"
            columns: ["owner_id"]
            isOneToOne: false
            referencedRelation: "public_profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      debt_payments: {
        Row: {
          amount: number
          created_at: string
          debt_id: string
          id: string
          note: string | null
          owner_id: string
          paid_on: string
          reference_no: string | null
        }
        ComputedFields: never
        Insert: {
          amount: number
          created_at?: string
          debt_id: string
          id?: string
          note?: string | null
          owner_id?: string
          paid_on: string
          reference_no?: string | null
        }
        Update: {
          amount?: number
          created_at?: string
          debt_id?: string
          id?: string
          note?: string | null
          owner_id?: string
          paid_on?: string
          reference_no?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "debt_payments_debt_id_fkey"
            columns: ["debt_id"]
            isOneToOne: false
            referencedRelation: "debts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "debt_payments_owner_id_fkey"
            columns: ["owner_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "debt_payments_owner_id_fkey"
            columns: ["owner_id"]
            isOneToOne: false
            referencedRelation: "public_profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      debts: {
        Row: {
          created_at: string
          creditor: string
          current_balance: number
          debt_type: Database["public"]["Enums"]["debt_type"]
          id: string
          initial_amount: number
          interest_rate: number
          monthly_payment: number
          next_due_date: string | null
          notes: string | null
          owner_id: string
          status: Database["public"]["Enums"]["debt_status"]
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          creditor: string
          current_balance?: number
          debt_type?: Database["public"]["Enums"]["debt_type"]
          id?: string
          initial_amount?: number
          interest_rate?: number
          monthly_payment?: number
          next_due_date?: string | null
          notes?: string | null
          owner_id?: string
          status?: Database["public"]["Enums"]["debt_status"]
          updated_at?: string
        }
        Update: {
          created_at?: string
          creditor?: string
          current_balance?: number
          debt_type?: Database["public"]["Enums"]["debt_type"]
          id?: string
          initial_amount?: number
          interest_rate?: number
          monthly_payment?: number
          next_due_date?: string | null
          notes?: string | null
          owner_id?: string
          status?: Database["public"]["Enums"]["debt_status"]
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "debts_owner_id_fkey"
            columns: ["owner_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "debts_owner_id_fkey"
            columns: ["owner_id"]
            isOneToOne: false
            referencedRelation: "public_profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      insurance_payments: {
        Row: {
          amount: number
          created_at: string
          id: string
          note: string | null
          owner_id: string
          paid_on: string
          policy_id: string
          reference_no: string | null
        }
        ComputedFields: never
        Insert: {
          amount: number
          created_at?: string
          id?: string
          note?: string | null
          owner_id?: string
          paid_on: string
          policy_id: string
          reference_no?: string | null
        }
        Update: {
          amount?: number
          created_at?: string
          id?: string
          note?: string | null
          owner_id?: string
          paid_on?: string
          policy_id?: string
          reference_no?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "insurance_payments_owner_id_fkey"
            columns: ["owner_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "insurance_payments_owner_id_fkey"
            columns: ["owner_id"]
            isOneToOne: false
            referencedRelation: "public_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "insurance_payments_policy_id_fkey"
            columns: ["policy_id"]
            isOneToOne: false
            referencedRelation: "insurance_policies"
            referencedColumns: ["id"]
          },
        ]
      }
      insurance_policies: {
        Row: {
          created_at: string
          frequency: Database["public"]["Enums"]["payment_frequency"]
          id: string
          next_due_date: string
          notes: string | null
          owner_id: string
          policy_name: string
          policy_number: string | null
          policy_type: string
          premium_amount: number
          provider: string
          status: Database["public"]["Enums"]["policy_status"]
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          frequency?: Database["public"]["Enums"]["payment_frequency"]
          id?: string
          next_due_date: string
          notes?: string | null
          owner_id?: string
          policy_name: string
          policy_number?: string | null
          policy_type?: string
          premium_amount?: number
          provider: string
          status?: Database["public"]["Enums"]["policy_status"]
          updated_at?: string
        }
        Update: {
          created_at?: string
          frequency?: Database["public"]["Enums"]["payment_frequency"]
          id?: string
          next_due_date?: string
          notes?: string | null
          owner_id?: string
          policy_name?: string
          policy_number?: string | null
          policy_type?: string
          premium_amount?: number
          provider?: string
          status?: Database["public"]["Enums"]["policy_status"]
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "insurance_policies_owner_id_fkey"
            columns: ["owner_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "insurance_policies_owner_id_fkey"
            columns: ["owner_id"]
            isOneToOne: false
            referencedRelation: "public_profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      investments: {
        Row: {
          asset_type: Database["public"]["Enums"]["asset_type"]
          cost_basis: number
          created_at: string
          current_value: number
          id: string
          name: string
          notes: string | null
          owner_id: string
          symbol: string | null
          units: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          asset_type?: Database["public"]["Enums"]["asset_type"]
          cost_basis?: number
          created_at?: string
          current_value?: number
          id?: string
          name: string
          notes?: string | null
          owner_id?: string
          symbol?: string | null
          units?: number
          updated_at?: string
        }
        Update: {
          asset_type?: Database["public"]["Enums"]["asset_type"]
          cost_basis?: number
          created_at?: string
          current_value?: number
          id?: string
          name?: string
          notes?: string | null
          owner_id?: string
          symbol?: string | null
          units?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "investments_owner_id_fkey"
            columns: ["owner_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "investments_owner_id_fkey"
            columns: ["owner_id"]
            isOneToOne: false
            referencedRelation: "public_profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          created_at: string
          currency: string
          display_name: string | null
          email: string | null
          id: string
          phone: string | null
          role: Database["public"]["Enums"]["user_role"]
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          currency?: string
          display_name?: string | null
          email?: string | null
          id: string
          phone?: string | null
          role?: Database["public"]["Enums"]["user_role"]
        }
        Update: {
          created_at?: string
          currency?: string
          display_name?: string | null
          email?: string | null
          id?: string
          phone?: string | null
          role?: Database["public"]["Enums"]["user_role"]
        }
        Relationships: []
      }
      properties: {
        Row: {
          acquisition_cost: number
          created_at: string
          current_value: number
          id: string
          location: string | null
          name: string
          notes: string | null
          owner_id: string
          property_type: Database["public"]["Enums"]["property_type"]
          purchase_date: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          acquisition_cost?: number
          created_at?: string
          current_value?: number
          id?: string
          location?: string | null
          name: string
          notes?: string | null
          owner_id?: string
          property_type?: Database["public"]["Enums"]["property_type"]
          purchase_date?: string | null
          updated_at?: string
        }
        Update: {
          acquisition_cost?: number
          created_at?: string
          current_value?: number
          id?: string
          location?: string | null
          name?: string
          notes?: string | null
          owner_id?: string
          property_type?: Database["public"]["Enums"]["property_type"]
          purchase_date?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "properties_owner_id_fkey"
            columns: ["owner_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "properties_owner_id_fkey"
            columns: ["owner_id"]
            isOneToOne: false
            referencedRelation: "public_profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      time_deposits: {
        Row: {
          created_at: string
          id: string
          institution: string
          interest_rate: number
          label: string | null
          maturity_date: string
          notes: string | null
          owner_id: string
          placement_date: string
          principal: number
          status: Database["public"]["Enums"]["deposit_status"]
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          institution: string
          interest_rate?: number
          label?: string | null
          maturity_date: string
          notes?: string | null
          owner_id?: string
          placement_date: string
          principal?: number
          status?: Database["public"]["Enums"]["deposit_status"]
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          institution?: string
          interest_rate?: number
          label?: string | null
          maturity_date?: string
          notes?: string | null
          owner_id?: string
          placement_date?: string
          principal?: number
          status?: Database["public"]["Enums"]["deposit_status"]
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "time_deposits_owner_id_fkey"
            columns: ["owner_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "time_deposits_owner_id_fkey"
            columns: ["owner_id"]
            isOneToOne: false
            referencedRelation: "public_profiles"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      public_profiles: {
        Row: {
          id: string | null
          role: Database["public"]["Enums"]["user_role"] | null
        }
        ComputedFields: never
        Insert: {
          id?: string | null
          role?: Database["public"]["Enums"]["user_role"] | null
        }
        Update: {
          id?: string | null
          role?: Database["public"]["Enums"]["user_role"] | null
        }
        Relationships: []
      }
    }
    Functions: {
      delete_debt_payment: {
        Args: { p_payment_id: string }
        Returns: undefined
      }
      get_user_role: {
        Args: { uid: string }
        Returns: Database["public"]["Enums"]["user_role"]
      }
      record_debt_payment: {
        Args: {
          p_amount: number
          p_debt_id: string
          p_note?: string
          p_paid_on: string
          p_reference_no?: string
        }
        Returns: string
      }
      record_insurance_payment: {
        Args: {
          p_amount: number
          p_note?: string
          p_paid_on: string
          p_policy_id: string
          p_reference_no?: string
        }
        Returns: string
      }
    }
    Enums: {
      asset_type: "stock" | "mutual_fund" | "uitf" | "crypto" | "bond" | "other"
      debt_status: "active" | "paid_off"
      debt_type:
        | "mortgage"
        | "auto_loan"
        | "personal_loan"
        | "credit_card"
        | "student_loan"
        | "other"
      deposit_status: "active" | "matured" | "withdrawn"
      payment_frequency: "monthly" | "quarterly" | "semiannual" | "annual"
      policy_status: "active" | "lapsed" | "paid_up"
      property_type: "residential" | "commercial" | "land" | "vehicle" | "other"
      user_role: "user" | "admin"
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  graphql_public: {
    Enums: {},
  },
  public: {
    Enums: {
      asset_type: ["stock", "mutual_fund", "uitf", "crypto", "bond", "other"],
      debt_status: ["active", "paid_off"],
      debt_type: [
        "mortgage",
        "auto_loan",
        "personal_loan",
        "credit_card",
        "student_loan",
        "other",
      ],
      deposit_status: ["active", "matured", "withdrawn"],
      payment_frequency: ["monthly", "quarterly", "semiannual", "annual"],
      policy_status: ["active", "lapsed", "paid_up"],
      property_type: ["residential", "commercial", "land", "vehicle", "other"],
      user_role: ["user", "admin"],
    },
  },
} as const
