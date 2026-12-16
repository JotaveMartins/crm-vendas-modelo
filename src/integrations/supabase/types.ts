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
    PostgrestVersion: "14.1"
  }
  public: {
    Tables: {
      ad_account_balances: {
        Row: {
          account_status: number | null
          ad_account_id: string
          amount_spent: number | null
          available: number | null
          available_source: string | null
          avg_daily_spend_7d: number | null
          balance_due: number | null
          checked_at: string
          client_id: string | null
          currency: string | null
          days_left: number | null
          disable_reason: number | null
          funding_display: string | null
          is_prepay: boolean
          spend_cap: number | null
          status_label: string | null
        }
        ComputedFields: never
        Insert: {
          account_status?: number | null
          ad_account_id: string
          amount_spent?: number | null
          available?: number | null
          available_source?: string | null
          avg_daily_spend_7d?: number | null
          balance_due?: number | null
          checked_at?: string
          client_id?: string | null
          currency?: string | null
          days_left?: number | null
          disable_reason?: number | null
          funding_display?: string | null
          is_prepay?: boolean
          spend_cap?: number | null
          status_label?: string | null
        }
        Update: {
          account_status?: number | null
          ad_account_id?: string
          amount_spent?: number | null
          available?: number | null
          available_source?: string | null
          avg_daily_spend_7d?: number | null
          balance_due?: number | null
          checked_at?: string
          client_id?: string | null
          currency?: string | null
          days_left?: number | null
          disable_reason?: number | null
          funding_display?: string | null
          is_prepay?: boolean
          spend_cap?: number | null
          status_label?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "ad_account_balances_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ad_account_balances_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "view_client_churn_risk"
            referencedColumns: ["client_id"]
          },
          {
            foreignKeyName: "ad_account_balances_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "view_client_pipedrive_deal"
            referencedColumns: ["client_id"]
          },
          {
            foreignKeyName: "ad_account_balances_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "view_client_status"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ad_account_balances_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "view_whatsapp_groups_awaiting_reply"
            referencedColumns: ["client_id"]
          },
        ]
      }
      call_evaluations: {
        Row: {
          awareness_level: string | null
          call_at: string
          created_at: string
          deal_title: string | null
          duration_seconds: number | null
          evaluated_person: string | null
          external_id: string
          id: number
          improvements: NonNullable<Json>
          lead_name: string | null
          lead_profile: string | null
          model: string | null
          next_steps: NonNullable<Json>
          pipedrive_activity_id: number | null
          pipedrive_deal_id: number | null
          recording_url: string | null
          scores: NonNullable<Json>
          source: string
          strengths: NonNullable<Json>
          summary: string | null
          total_score: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          awareness_level?: string | null
          call_at: string
          created_at?: string
          deal_title?: string | null
          duration_seconds?: number | null
          evaluated_person?: string | null
          external_id: string
          id?: number
          improvements?: NonNullable<Json>
          lead_name?: string | null
          lead_profile?: string | null
          model?: string | null
          next_steps?: NonNullable<Json>
          pipedrive_activity_id?: number | null
          pipedrive_deal_id?: number | null
          recording_url?: string | null
          scores?: NonNullable<Json>
          source: string
          strengths?: NonNullable<Json>
          summary?: string | null
          total_score: number
          updated_at?: string
        }
        Update: {
          awareness_level?: string | null
          call_at?: string
          created_at?: string
          deal_title?: string | null
          duration_seconds?: number | null
          evaluated_person?: string | null
          external_id?: string
          id?: number
          improvements?: NonNullable<Json>
          lead_name?: string | null
          lead_profile?: string | null
          model?: string | null
          next_steps?: NonNullable<Json>
          pipedrive_activity_id?: number | null
          pipedrive_deal_id?: number | null
          recording_url?: string | null
          scores?: NonNullable<Json>
          source?: string
          strengths?: NonNullable<Json>
          summary?: string | null
          total_score?: number
          updated_at?: string
        }
        Relationships: []
      }
      clickup_snapshots: {
        Row: {
          captured_at: string
          id: number
          list_id: string
          list_name: string
          payload: NonNullable<Json>
          run_id: string
          status: string | null
          task_id: string
          task_name: string | null
        }
        ComputedFields: never
        Insert: {
          captured_at?: string
          id?: number
          list_id: string
          list_name: string
          payload: NonNullable<Json>
          run_id: string
          status?: string | null
          task_id: string
          task_name?: string | null
        }
        Update: {
          captured_at?: string
          id?: number
          list_id?: string
          list_name?: string
          payload?: NonNullable<Json>
          run_id?: string
          status?: string | null
          task_id?: string
          task_name?: string | null
        }
        Relationships: []
      }
      client_alerts: {
        Row: {
          acknowledged_at: string | null
          client_id: string
          created_at: string
          current_value: number
          id: string
          level: string
          metric_key: string
          period_end: string | null
          period_start: string | null
          threshold_value: number
        }
        ComputedFields: never
        Insert: {
          acknowledged_at?: string | null
          client_id: string
          created_at?: string
          current_value: number
          id?: string
          level: string
          metric_key: string
          period_end?: string | null
          period_start?: string | null
          threshold_value: number
        }
        Update: {
          acknowledged_at?: string | null
          client_id?: string
          created_at?: string
          current_value?: number
          id?: string
          level?: string
          metric_key?: string
          period_end?: string | null
          period_start?: string | null
          threshold_value?: number
        }
        Relationships: [
          {
            foreignKeyName: "client_alerts_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "client_alerts_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "view_client_churn_risk"
            referencedColumns: ["client_id"]
          },
          {
            foreignKeyName: "client_alerts_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "view_client_pipedrive_deal"
            referencedColumns: ["client_id"]
          },
          {
            foreignKeyName: "client_alerts_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "view_client_status"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "client_alerts_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "view_whatsapp_groups_awaiting_reply"
            referencedColumns: ["client_id"]
          },
        ]
      }
      client_billing: {
        Row: {
          aceleracao: string | null
          client_id: string
          comissao_pct: number | null
          dia_pagamento: number | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          aceleracao?: string | null
          client_id: string
          comissao_pct?: number | null
          dia_pagamento?: number | null
          updated_at?: string
        }
        Update: {
          aceleracao?: string | null
          client_id?: string
          comissao_pct?: number | null
          dia_pagamento?: number | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "client_billing_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: true
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "client_billing_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: true
            referencedRelation: "view_client_churn_risk"
            referencedColumns: ["client_id"]
          },
          {
            foreignKeyName: "client_billing_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: true
            referencedRelation: "view_client_pipedrive_deal"
            referencedColumns: ["client_id"]
          },
          {
            foreignKeyName: "client_billing_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: true
            referencedRelation: "view_client_status"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "client_billing_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: true
            referencedRelation: "view_whatsapp_groups_awaiting_reply"
            referencedColumns: ["client_id"]
          },
        ]
      }
      client_churn_forms: {
        Row: {
          additional_info: string | null
          answered_at: string | null
          best_part: string | null
          client_id: string
          created_at: string
          created_by: string | null
          id: string
          main_reason: string | null
          main_reason_other: string | null
          other_reasons: string[]
          rating_communication: number | null
          rating_results: number | null
          rating_service: number | null
          rating_value: number | null
          reason_details: string | null
          recommend_score: number | null
          respondent_email: string | null
          respondent_name: string | null
          respondent_whatsapp: string | null
          tenure: string | null
          token: string
          wants_to_talk: boolean | null
          what_would_keep: string | null
          would_return: string | null
        }
        ComputedFields: never
        Insert: {
          additional_info?: string | null
          answered_at?: string | null
          best_part?: string | null
          client_id: string
          created_at?: string
          created_by?: string | null
          id?: string
          main_reason?: string | null
          main_reason_other?: string | null
          other_reasons?: string[]
          rating_communication?: number | null
          rating_results?: number | null
          rating_service?: number | null
          rating_value?: number | null
          reason_details?: string | null
          recommend_score?: number | null
          respondent_email?: string | null
          respondent_name?: string | null
          respondent_whatsapp?: string | null
          tenure?: string | null
          token?: string
          wants_to_talk?: boolean | null
          what_would_keep?: string | null
          would_return?: string | null
        }
        Update: {
          additional_info?: string | null
          answered_at?: string | null
          best_part?: string | null
          client_id?: string
          created_at?: string
          created_by?: string | null
          id?: string
          main_reason?: string | null
          main_reason_other?: string | null
          other_reasons?: string[]
          rating_communication?: number | null
          rating_results?: number | null
          rating_service?: number | null
          rating_value?: number | null
          reason_details?: string | null
          recommend_score?: number | null
          respondent_email?: string | null
          respondent_name?: string | null
          respondent_whatsapp?: string | null
          tenure?: string | null
          token?: string
          wants_to_talk?: boolean | null
          what_would_keep?: string | null
          would_return?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "client_churn_forms_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "client_churn_forms_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "view_client_churn_risk"
            referencedColumns: ["client_id"]
          },
          {
            foreignKeyName: "client_churn_forms_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "view_client_pipedrive_deal"
            referencedColumns: ["client_id"]
          },
          {
            foreignKeyName: "client_churn_forms_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "view_client_status"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "client_churn_forms_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "view_whatsapp_groups_awaiting_reply"
            referencedColumns: ["client_id"]
          },
        ]
      }
      client_contract_values: {
        Row: {
          client_id: string
          updated_at: string
          valor: number | null
        }
        ComputedFields: never
        Insert: {
          client_id: string
          updated_at?: string
          valor?: number | null
        }
        Update: {
          client_id?: string
          updated_at?: string
          valor?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "client_contract_values_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: true
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "client_contract_values_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: true
            referencedRelation: "view_client_churn_risk"
            referencedColumns: ["client_id"]
          },
          {
            foreignKeyName: "client_contract_values_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: true
            referencedRelation: "view_client_pipedrive_deal"
            referencedColumns: ["client_id"]
          },
          {
            foreignKeyName: "client_contract_values_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: true
            referencedRelation: "view_client_status"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "client_contract_values_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: true
            referencedRelation: "view_whatsapp_groups_awaiting_reply"
            referencedColumns: ["client_id"]
          },
        ]
      }
      client_contracts: {
        Row: {
          assinado_em: string | null
          assinado_url: string | null
          autentique_document_id: string | null
          clickup_name: string | null
          clickup_task_id: string | null
          client_id: string | null
          created_at: string
          dia_pagamento: number | null
          duracao_meses: number | null
          enviado_em: string | null
          id: string
          inicio: string | null
          modelo: string | null
          notes: string | null
          origem: string
          primeiro_pagamento: string | null
          status: string | null
          updated_at: string
          valor: number | null
          valor_onboarding: number | null
        }
        ComputedFields: never
        Insert: {
          assinado_em?: string | null
          assinado_url?: string | null
          autentique_document_id?: string | null
          clickup_name?: string | null
          clickup_task_id?: string | null
          client_id?: string | null
          created_at?: string
          dia_pagamento?: number | null
          duracao_meses?: number | null
          enviado_em?: string | null
          id?: string
          inicio?: string | null
          modelo?: string | null
          notes?: string | null
          origem?: string
          primeiro_pagamento?: string | null
          status?: string | null
          updated_at?: string
          valor?: number | null
          valor_onboarding?: number | null
        }
        Update: {
          assinado_em?: string | null
          assinado_url?: string | null
          autentique_document_id?: string | null
          clickup_name?: string | null
          clickup_task_id?: string | null
          client_id?: string | null
          created_at?: string
          dia_pagamento?: number | null
          duracao_meses?: number | null
          enviado_em?: string | null
          id?: string
          inicio?: string | null
          modelo?: string | null
          notes?: string | null
          origem?: string
          primeiro_pagamento?: string | null
          status?: string | null
          updated_at?: string
          valor?: number | null
          valor_onboarding?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "client_contracts_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "client_contracts_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "view_client_churn_risk"
            referencedColumns: ["client_id"]
          },
          {
            foreignKeyName: "client_contracts_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "view_client_pipedrive_deal"
            referencedColumns: ["client_id"]
          },
          {
            foreignKeyName: "client_contracts_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "view_client_status"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "client_contracts_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "view_whatsapp_groups_awaiting_reply"
            referencedColumns: ["client_id"]
          },
        ]
      }
      client_feedback: {
        Row: {
          answered_at: string
          clickup_task_id: string
          clickup_url: string | null
          kind: string
          melhoria: string | null
          motivo: string | null
          nota_consultor: number | null
          nota_reuniao: number | null
          nps: number | null
          respondent: string
          synced_at: string
        }
        ComputedFields: never
        Insert: {
          answered_at: string
          clickup_task_id: string
          clickup_url?: string | null
          kind: string
          melhoria?: string | null
          motivo?: string | null
          nota_consultor?: number | null
          nota_reuniao?: number | null
          nps?: number | null
          respondent: string
          synced_at?: string
        }
        Update: {
          answered_at?: string
          clickup_task_id?: string
          clickup_url?: string | null
          kind?: string
          melhoria?: string | null
          motivo?: string | null
          nota_consultor?: number | null
          nota_reuniao?: number | null
          nps?: number | null
          respondent?: string
          synced_at?: string
        }
        Relationships: []
      }
      client_forms: {
        Row: {
          answered_at: string | null
          answers: Json | null
          clickup_task_id: string | null
          client_id: string | null
          created_at: string
          created_by: string | null
          id: string
          kind: string
          respondent_name: string | null
          review_status: string
          reviewed_at: string | null
          reviewed_by: string | null
          token: string
        }
        ComputedFields: never
        Insert: {
          answered_at?: string | null
          answers?: Json | null
          clickup_task_id?: string | null
          client_id?: string | null
          created_at?: string
          created_by?: string | null
          id?: string
          kind: string
          respondent_name?: string | null
          review_status?: string
          reviewed_at?: string | null
          reviewed_by?: string | null
          token?: string
        }
        Update: {
          answered_at?: string | null
          answers?: Json | null
          clickup_task_id?: string | null
          client_id?: string | null
          created_at?: string
          created_by?: string | null
          id?: string
          kind?: string
          respondent_name?: string | null
          review_status?: string
          reviewed_at?: string | null
          reviewed_by?: string | null
          token?: string
        }
        Relationships: [
          {
            foreignKeyName: "client_forms_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "client_forms_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "view_client_churn_risk"
            referencedColumns: ["client_id"]
          },
          {
            foreignKeyName: "client_forms_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "view_client_pipedrive_deal"
            referencedColumns: ["client_id"]
          },
          {
            foreignKeyName: "client_forms_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "view_client_status"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "client_forms_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "view_whatsapp_groups_awaiting_reply"
            referencedColumns: ["client_id"]
          },
        ]
      }
      client_landing_pages: {
        Row: {
          assignee_id: string | null
          briefing: Json | null
          clickup_task_id: string | null
          client_id: string | null
          company_name: string
          created_at: string
          created_by: string | null
          deleted_at: string | null
          id: string
          lovable_prompt: string | null
          notes: string | null
          project_type: string | null
          source_key: string | null
          status: string
          updated_at: string
          url: string | null
        }
        ComputedFields: never
        Insert: {
          assignee_id?: string | null
          briefing?: Json | null
          clickup_task_id?: string | null
          client_id?: string | null
          company_name: string
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          id?: string
          lovable_prompt?: string | null
          notes?: string | null
          project_type?: string | null
          source_key?: string | null
          status?: string
          updated_at?: string
          url?: string | null
        }
        Update: {
          assignee_id?: string | null
          briefing?: Json | null
          clickup_task_id?: string | null
          client_id?: string | null
          company_name?: string
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          id?: string
          lovable_prompt?: string | null
          notes?: string | null
          project_type?: string | null
          source_key?: string | null
          status?: string
          updated_at?: string
          url?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "client_landing_pages_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "client_landing_pages_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "view_client_churn_risk"
            referencedColumns: ["client_id"]
          },
          {
            foreignKeyName: "client_landing_pages_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "view_client_pipedrive_deal"
            referencedColumns: ["client_id"]
          },
          {
            foreignKeyName: "client_landing_pages_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "view_client_status"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "client_landing_pages_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "view_whatsapp_groups_awaiting_reply"
            referencedColumns: ["client_id"]
          },
        ]
      }
      client_meetings: {
        Row: {
          clickup_task_id: string | null
          client_id: string | null
          client_label: string | null
          created_at: string
          deleted_at: string | null
          deleted_by: string | null
          duration_minutes: number | null
          fireflies_action_items: string | null
          fireflies_id: string
          fireflies_summary: string | null
          fireflies_url: string | null
          match_method: string | null
          meeting_at: string | null
          meeting_kind: string | null
          meeting_type: string | null
          participant_emails: string[]
          participants: string[]
          summary: string | null
          title: string
          transcript: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          clickup_task_id?: string | null
          client_id?: string | null
          client_label?: string | null
          created_at?: string
          deleted_at?: string | null
          deleted_by?: string | null
          duration_minutes?: number | null
          fireflies_action_items?: string | null
          fireflies_id: string
          fireflies_summary?: string | null
          fireflies_url?: string | null
          match_method?: string | null
          meeting_at?: string | null
          meeting_kind?: string | null
          meeting_type?: string | null
          participant_emails?: string[]
          participants?: string[]
          summary?: string | null
          title: string
          transcript?: string | null
          updated_at?: string
        }
        Update: {
          clickup_task_id?: string | null
          client_id?: string | null
          client_label?: string | null
          created_at?: string
          deleted_at?: string | null
          deleted_by?: string | null
          duration_minutes?: number | null
          fireflies_action_items?: string | null
          fireflies_id?: string
          fireflies_summary?: string | null
          fireflies_url?: string | null
          match_method?: string | null
          meeting_at?: string | null
          meeting_kind?: string | null
          meeting_type?: string | null
          participant_emails?: string[]
          participants?: string[]
          summary?: string | null
          title?: string
          transcript?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "client_meetings_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "client_meetings_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "view_client_churn_risk"
            referencedColumns: ["client_id"]
          },
          {
            foreignKeyName: "client_meetings_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "view_client_pipedrive_deal"
            referencedColumns: ["client_id"]
          },
          {
            foreignKeyName: "client_meetings_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "view_client_status"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "client_meetings_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "view_whatsapp_groups_awaiting_reply"
            referencedColumns: ["client_id"]
          },
        ]
      }
      client_meta_settings: {
        Row: {
          client_id: string
          cpm_max: number | null
          created_at: string
          ctr_min: number | null
          days_without_results_max: number | null
          excluded_campaign_ids: string[]
          excluded_campaign_names: string[]
          frequency_max: number | null
          id: string
          main_metric: string
          primary_goal: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          client_id: string
          cpm_max?: number | null
          created_at?: string
          ctr_min?: number | null
          days_without_results_max?: number | null
          excluded_campaign_ids?: string[]
          excluded_campaign_names?: string[]
          frequency_max?: number | null
          id?: string
          main_metric?: string
          primary_goal?: string
          updated_at?: string
        }
        Update: {
          client_id?: string
          cpm_max?: number | null
          created_at?: string
          ctr_min?: number | null
          days_without_results_max?: number | null
          excluded_campaign_ids?: string[]
          excluded_campaign_names?: string[]
          frequency_max?: number | null
          id?: string
          main_metric?: string
          primary_goal?: string
          updated_at?: string
        }
        Relationships: []
      }
      client_onboarding_steps: {
        Row: {
          client_id: string
          done_at: string
          done_by: string | null
          done_by_email: string | null
          step_key: string
        }
        ComputedFields: never
        Insert: {
          client_id: string
          done_at?: string
          done_by?: string | null
          done_by_email?: string | null
          step_key: string
        }
        Update: {
          client_id?: string
          done_at?: string
          done_by?: string | null
          done_by_email?: string | null
          step_key?: string
        }
        Relationships: [
          {
            foreignKeyName: "client_onboarding_steps_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "client_onboarding_steps_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "view_client_churn_risk"
            referencedColumns: ["client_id"]
          },
          {
            foreignKeyName: "client_onboarding_steps_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "view_client_pipedrive_deal"
            referencedColumns: ["client_id"]
          },
          {
            foreignKeyName: "client_onboarding_steps_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "view_client_status"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "client_onboarding_steps_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "view_whatsapp_groups_awaiting_reply"
            referencedColumns: ["client_id"]
          },
        ]
      }
      client_routine_logs: {
        Row: {
          client_id: string
          created_at: string
          day: string
          done_by: string | null
          done_by_email: string | null
          id: string
          note: string | null
          routine: string
        }
        ComputedFields: never
        Insert: {
          client_id: string
          created_at?: string
          day: string
          done_by?: string | null
          done_by_email?: string | null
          id?: string
          note?: string | null
          routine: string
        }
        Update: {
          client_id?: string
          created_at?: string
          day?: string
          done_by?: string | null
          done_by_email?: string | null
          id?: string
          note?: string | null
          routine?: string
        }
        Relationships: [
          {
            foreignKeyName: "client_routine_logs_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "client_routine_logs_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "view_client_churn_risk"
            referencedColumns: ["client_id"]
          },
          {
            foreignKeyName: "client_routine_logs_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "view_client_pipedrive_deal"
            referencedColumns: ["client_id"]
          },
          {
            foreignKeyName: "client_routine_logs_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "view_client_status"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "client_routine_logs_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "view_whatsapp_groups_awaiting_reply"
            referencedColumns: ["client_id"]
          },
        ]
      }
      client_sales: {
        Row: {
          client_id: string | null
          crm_lead_id: string
          interesse: string | null
          meta_ad_account_id: string
          origem: string | null
          synced_at: string
          value: number | null
          won_on: string
        }
        ComputedFields: never
        Insert: {
          client_id?: string | null
          crm_lead_id: string
          interesse?: string | null
          meta_ad_account_id: string
          origem?: string | null
          synced_at?: string
          value?: number | null
          won_on: string
        }
        Update: {
          client_id?: string | null
          crm_lead_id?: string
          interesse?: string | null
          meta_ad_account_id?: string
          origem?: string | null
          synced_at?: string
          value?: number | null
          won_on?: string
        }
        Relationships: [
          {
            foreignKeyName: "client_sales_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "client_sales_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "view_client_churn_risk"
            referencedColumns: ["client_id"]
          },
          {
            foreignKeyName: "client_sales_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "view_client_pipedrive_deal"
            referencedColumns: ["client_id"]
          },
          {
            foreignKeyName: "client_sales_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "view_client_status"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "client_sales_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "view_whatsapp_groups_awaiting_reply"
            referencedColumns: ["client_id"]
          },
        ]
      }
      client_tasks: {
        Row: {
          assignee_id: string | null
          auto_key: string | null
          client_id: string | null
          created_at: string
          created_by: string | null
          deleted_at: string | null
          deleted_by: string | null
          done_at: string | null
          done_by: string | null
          due_date: string
          id: string
          kind: string
          notes: string | null
          status: string
          title: string
        }
        ComputedFields: never
        Insert: {
          assignee_id?: string | null
          auto_key?: string | null
          client_id?: string | null
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          deleted_by?: string | null
          done_at?: string | null
          done_by?: string | null
          due_date?: string
          id?: string
          kind?: string
          notes?: string | null
          status?: string
          title: string
        }
        Update: {
          assignee_id?: string | null
          auto_key?: string | null
          client_id?: string | null
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          deleted_by?: string | null
          done_at?: string | null
          done_by?: string | null
          due_date?: string
          id?: string
          kind?: string
          notes?: string | null
          status?: string
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "client_tasks_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "client_tasks_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "view_client_churn_risk"
            referencedColumns: ["client_id"]
          },
          {
            foreignKeyName: "client_tasks_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "view_client_pipedrive_deal"
            referencedColumns: ["client_id"]
          },
          {
            foreignKeyName: "client_tasks_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "view_client_status"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "client_tasks_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "view_whatsapp_groups_awaiting_reply"
            referencedColumns: ["client_id"]
          },
        ]
      }
      client_thresholds: {
        Row: {
          client_id: string
          created_at: string
          good_max: number | null
          id: string
          metric_key: string
          unit: string
          updated_at: string
          warn_max: number | null
        }
        ComputedFields: never
        Insert: {
          client_id: string
          created_at?: string
          good_max?: number | null
          id?: string
          metric_key: string
          unit?: string
          updated_at?: string
          warn_max?: number | null
        }
        Update: {
          client_id?: string
          created_at?: string
          good_max?: number | null
          id?: string
          metric_key?: string
          unit?: string
          updated_at?: string
          warn_max?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "client_thresholds_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "client_thresholds_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "view_client_churn_risk"
            referencedColumns: ["client_id"]
          },
          {
            foreignKeyName: "client_thresholds_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "view_client_pipedrive_deal"
            referencedColumns: ["client_id"]
          },
          {
            foreignKeyName: "client_thresholds_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "view_client_status"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "client_thresholds_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "view_whatsapp_groups_awaiting_reply"
            referencedColumns: ["client_id"]
          },
        ]
      }
      client_weekly_reviews: {
        Row: {
          client_id: string
          created_at: string
          created_by: string | null
          created_by_email: string | null
          id: string
          observacao: string | null
          origem: string
          relacionamento: number | null
          resultado: number | null
          semana: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          client_id: string
          created_at?: string
          created_by?: string | null
          created_by_email?: string | null
          id?: string
          observacao?: string | null
          origem?: string
          relacionamento?: number | null
          resultado?: number | null
          semana: string
          updated_at?: string
        }
        Update: {
          client_id?: string
          created_at?: string
          created_by?: string | null
          created_by_email?: string | null
          id?: string
          observacao?: string | null
          origem?: string
          relacionamento?: number | null
          resultado?: number | null
          semana?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "client_weekly_reviews_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "client_weekly_reviews_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "view_client_churn_risk"
            referencedColumns: ["client_id"]
          },
          {
            foreignKeyName: "client_weekly_reviews_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "view_client_pipedrive_deal"
            referencedColumns: ["client_id"]
          },
          {
            foreignKeyName: "client_weekly_reviews_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "view_client_status"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "client_weekly_reviews_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "view_whatsapp_groups_awaiting_reply"
            referencedColumns: ["client_id"]
          },
        ]
      }
      clients: {
        Row: {
          account_id: string | null
          aceleracao: string | null
          ativo_em: string | null
          aviso_em: string | null
          bairro: string | null
          cadastro_origem: string
          campaigns_paused: boolean
          cep: string | null
          churn_em: string | null
          cidade: string | null
          clickup_company_task_id: string | null
          clickup_status: string | null
          clickup_task_id: string | null
          cnpj: string | null
          comissao_pct: number | null
          cpf: string | null
          cpf_representante: string | null
          created_at: string
          data_preenchimento: string | null
          deleted_at: string | null
          deleted_by: string | null
          deleted_was_active: boolean | null
          dia_pagamento: number | null
          email: string | null
          email_financeiro: string | null
          endereco: string | null
          gestor_id: string | null
          handoff: string | null
          id: string
          id_ca: string | null
          instagram: string | null
          is_active: boolean
          jornada_desde: string | null
          jornada_etapa: string | null
          last_comment: string | null
          last_comment_at: string | null
          last_comment_by: string | null
          last_synced_at: string | null
          manager_name: string | null
          meta_ad_account_id: string | null
          modelo_negocio: string | null
          monthly_investment: number | null
          motivo_churn: string | null
          name: string
          notes: string | null
          onboarding_iniciado_em: string | null
          onboarding_iniciado_por: string | null
          orcamento: number | null
          primary_metric: string
          prioridade: string | null
          projeto_status: string | null
          razao_social: string | null
          relacionamento: number | null
          representante_legal: string | null
          responsavel: string | null
          responsavel_financeiro: string | null
          resultado: number | null
          rg_representante: string | null
          risco: string | null
          segmento: string | null
          site: string | null
          telefone: string | null
          telefone_financeiro: string | null
          uf: string | null
          updated_at: string
          valor: number | null
          whatsapp_group_id: string | null
        }
        ComputedFields: never
        Insert: {
          account_id?: string | null
          aceleracao?: string | null
          ativo_em?: string | null
          aviso_em?: string | null
          bairro?: string | null
          cadastro_origem?: string
          campaigns_paused?: boolean
          cep?: string | null
          churn_em?: string | null
          cidade?: string | null
          clickup_company_task_id?: string | null
          clickup_status?: string | null
          clickup_task_id?: string | null
          cnpj?: string | null
          comissao_pct?: number | null
          cpf?: string | null
          cpf_representante?: string | null
          created_at?: string
          data_preenchimento?: string | null
          deleted_at?: string | null
          deleted_by?: string | null
          deleted_was_active?: boolean | null
          dia_pagamento?: number | null
          email?: string | null
          email_financeiro?: string | null
          endereco?: string | null
          gestor_id?: string | null
          handoff?: string | null
          id?: string
          id_ca?: string | null
          instagram?: string | null
          is_active?: boolean
          jornada_desde?: string | null
          jornada_etapa?: string | null
          last_comment?: string | null
          last_comment_at?: string | null
          last_comment_by?: string | null
          last_synced_at?: string | null
          manager_name?: string | null
          meta_ad_account_id?: string | null
          modelo_negocio?: string | null
          monthly_investment?: number | null
          motivo_churn?: string | null
          name: string
          notes?: string | null
          onboarding_iniciado_em?: string | null
          onboarding_iniciado_por?: string | null
          orcamento?: number | null
          primary_metric?: string
          prioridade?: string | null
          projeto_status?: string | null
          razao_social?: string | null
          relacionamento?: number | null
          representante_legal?: string | null
          responsavel?: string | null
          responsavel_financeiro?: string | null
          resultado?: number | null
          rg_representante?: string | null
          risco?: string | null
          segmento?: string | null
          site?: string | null
          telefone?: string | null
          telefone_financeiro?: string | null
          uf?: string | null
          updated_at?: string
          valor?: number | null
          whatsapp_group_id?: string | null
        }
        Update: {
          account_id?: string | null
          aceleracao?: string | null
          ativo_em?: string | null
          aviso_em?: string | null
          bairro?: string | null
          cadastro_origem?: string
          campaigns_paused?: boolean
          cep?: string | null
          churn_em?: string | null
          cidade?: string | null
          clickup_company_task_id?: string | null
          clickup_status?: string | null
          clickup_task_id?: string | null
          cnpj?: string | null
          comissao_pct?: number | null
          cpf?: string | null
          cpf_representante?: string | null
          created_at?: string
          data_preenchimento?: string | null
          deleted_at?: string | null
          deleted_by?: string | null
          deleted_was_active?: boolean | null
          dia_pagamento?: number | null
          email?: string | null
          email_financeiro?: string | null
          endereco?: string | null
          gestor_id?: string | null
          handoff?: string | null
          id?: string
          id_ca?: string | null
          instagram?: string | null
          is_active?: boolean
          jornada_desde?: string | null
          jornada_etapa?: string | null
          last_comment?: string | null
          last_comment_at?: string | null
          last_comment_by?: string | null
          last_synced_at?: string | null
          manager_name?: string | null
          meta_ad_account_id?: string | null
          modelo_negocio?: string | null
          monthly_investment?: number | null
          motivo_churn?: string | null
          name?: string
          notes?: string | null
          onboarding_iniciado_em?: string | null
          onboarding_iniciado_por?: string | null
          orcamento?: number | null
          primary_metric?: string
          prioridade?: string | null
          projeto_status?: string | null
          razao_social?: string | null
          relacionamento?: number | null
          representante_legal?: string | null
          responsavel?: string | null
          responsavel_financeiro?: string | null
          resultado?: number | null
          rg_representante?: string | null
          risco?: string | null
          segmento?: string | null
          site?: string | null
          telefone?: string | null
          telefone_financeiro?: string | null
          uf?: string | null
          updated_at?: string
          valor?: number | null
          whatsapp_group_id?: string | null
        }
        Relationships: []
      }
      comercial_metas: {
        Row: {
          created_at: string
          id: string
          leads: number | null
          no_show_max: number | null
          periodo_inicio: string
          periodo_tipo: string
          reunioes_agendadas: number | null
          reunioes_realizadas: number | null
          ticket_medio: number | null
          tx_agendamento: number | null
          tx_comparecimento: number | null
          tx_conversao: number | null
          updated_at: string
          valor_vendas: number | null
          vendas: number | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          leads?: number | null
          no_show_max?: number | null
          periodo_inicio: string
          periodo_tipo: string
          reunioes_agendadas?: number | null
          reunioes_realizadas?: number | null
          ticket_medio?: number | null
          tx_agendamento?: number | null
          tx_comparecimento?: number | null
          tx_conversao?: number | null
          updated_at?: string
          valor_vendas?: number | null
          vendas?: number | null
        }
        Update: {
          created_at?: string
          id?: string
          leads?: number | null
          no_show_max?: number | null
          periodo_inicio?: string
          periodo_tipo?: string
          reunioes_agendadas?: number | null
          reunioes_realizadas?: number | null
          ticket_medio?: number | null
          tx_agendamento?: number | null
          tx_comparecimento?: number | null
          tx_conversao?: number | null
          updated_at?: string
          valor_vendas?: number | null
          vendas?: number | null
        }
        Relationships: []
      }
      consultoria_tasks: {
        Row: {
          consultoria_id: string
          created_at: string
          done: boolean
          done_at: string | null
          id: string
          position: number
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          consultoria_id: string
          created_at?: string
          done?: boolean
          done_at?: string | null
          id?: string
          position?: number
          title: string
          updated_at?: string
        }
        Update: {
          consultoria_id?: string
          created_at?: string
          done?: boolean
          done_at?: string | null
          id?: string
          position?: number
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "consultoria_tasks_consultoria_id_fkey"
            columns: ["consultoria_id"]
            isOneToOne: false
            referencedRelation: "consultorias"
            referencedColumns: ["id"]
          },
        ]
      }
      consultorias: {
        Row: {
          archived: boolean
          archived_at: string | null
          created_at: string
          deleted_at: string | null
          drive_folder_url: string | null
          email: string | null
          end_date: string | null
          id: string
          meta_ad_account_id: string | null
          name: string
          notes: string | null
          start_date: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          archived?: boolean
          archived_at?: string | null
          created_at?: string
          deleted_at?: string | null
          drive_folder_url?: string | null
          email?: string | null
          end_date?: string | null
          id?: string
          meta_ad_account_id?: string | null
          name: string
          notes?: string | null
          start_date?: string | null
          updated_at?: string
        }
        Update: {
          archived?: boolean
          archived_at?: string | null
          created_at?: string
          deleted_at?: string | null
          drive_folder_url?: string | null
          email?: string | null
          end_date?: string | null
          id?: string
          meta_ad_account_id?: string | null
          name?: string
          notes?: string | null
          start_date?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      crm_activities: {
        Row: {
          automation_id: string | null
          created_at: string
          created_by: string | null
          deal_id: number | null
          deleted_at: string | null
          done: boolean
          done_at: string | null
          due_date: string | null
          due_time: string | null
          duration_min: number | null
          external_id: string | null
          google_calendar_user: string | null
          google_event_id: string | null
          id: number
          location: string | null
          meet_url: string | null
          note: string | null
          outcome: string | null
          owner_id: string | null
          person_id: number | null
          pipedrive_id: number | null
          recording_url: string | null
          source: string
          subject: string
          sync_error: string | null
          type: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          automation_id?: string | null
          created_at?: string
          created_by?: string | null
          deal_id?: number | null
          deleted_at?: string | null
          done?: boolean
          done_at?: string | null
          due_date?: string | null
          due_time?: string | null
          duration_min?: number | null
          external_id?: string | null
          google_calendar_user?: string | null
          google_event_id?: string | null
          id?: number
          location?: string | null
          meet_url?: string | null
          note?: string | null
          outcome?: string | null
          owner_id?: string | null
          person_id?: number | null
          pipedrive_id?: number | null
          recording_url?: string | null
          source?: string
          subject: string
          sync_error?: string | null
          type?: string
          updated_at?: string
        }
        Update: {
          automation_id?: string | null
          created_at?: string
          created_by?: string | null
          deal_id?: number | null
          deleted_at?: string | null
          done?: boolean
          done_at?: string | null
          due_date?: string | null
          due_time?: string | null
          duration_min?: number | null
          external_id?: string | null
          google_calendar_user?: string | null
          google_event_id?: string | null
          id?: number
          location?: string | null
          meet_url?: string | null
          note?: string | null
          outcome?: string | null
          owner_id?: string | null
          person_id?: number | null
          pipedrive_id?: number | null
          recording_url?: string | null
          source?: string
          subject?: string
          sync_error?: string | null
          type?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "crm_activities_deal_id_fkey"
            columns: ["deal_id"]
            isOneToOne: false
            referencedRelation: "crm_deal_cards"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "crm_activities_deal_id_fkey"
            columns: ["deal_id"]
            isOneToOne: false
            referencedRelation: "crm_deals"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "crm_activities_person_id_fkey"
            columns: ["person_id"]
            isOneToOne: false
            referencedRelation: "crm_people"
            referencedColumns: ["id"]
          },
        ]
      }
      crm_automation_jobs: {
        Row: {
          activity_id: number | null
          automation_id: string
          created_at: string
          deal_id: number | null
          done_at: string | null
          id: number
          recheck: NonNullable<Json>
          run_at: string
          step: number
        }
        ComputedFields: never
        Insert: {
          activity_id?: number | null
          automation_id: string
          created_at?: string
          deal_id?: number | null
          done_at?: string | null
          id?: number
          recheck?: NonNullable<Json>
          run_at: string
          step: number
        }
        Update: {
          activity_id?: number | null
          automation_id?: string
          created_at?: string
          deal_id?: number | null
          done_at?: string | null
          id?: number
          recheck?: NonNullable<Json>
          run_at?: string
          step?: number
        }
        Relationships: [
          {
            foreignKeyName: "crm_automation_jobs_automation_id_fkey"
            columns: ["automation_id"]
            isOneToOne: false
            referencedRelation: "crm_automations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "crm_automation_jobs_deal_id_fkey"
            columns: ["deal_id"]
            isOneToOne: false
            referencedRelation: "crm_deal_cards"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "crm_automation_jobs_deal_id_fkey"
            columns: ["deal_id"]
            isOneToOne: false
            referencedRelation: "crm_deals"
            referencedColumns: ["id"]
          },
        ]
      }
      crm_automation_log: {
        Row: {
          activity_id: number | null
          automation_id: string | null
          created_at: string
          deal_id: number | null
          detail: string | null
          id: number
          ok: boolean
        }
        ComputedFields: never
        Insert: {
          activity_id?: number | null
          automation_id?: string | null
          created_at?: string
          deal_id?: number | null
          detail?: string | null
          id?: number
          ok?: boolean
        }
        Update: {
          activity_id?: number | null
          automation_id?: string | null
          created_at?: string
          deal_id?: number | null
          detail?: string | null
          id?: number
          ok?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "crm_automation_log_automation_id_fkey"
            columns: ["automation_id"]
            isOneToOne: false
            referencedRelation: "crm_automations"
            referencedColumns: ["id"]
          },
        ]
      }
      crm_automations: {
        Row: {
          actions: NonNullable<Json>
          conditions: NonNullable<Json>
          created_at: string
          enabled: boolean
          group_name: string
          id: string
          name: string
          position: number
          slug: string | null
          trigger: NonNullable<Json>
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          actions?: NonNullable<Json>
          conditions?: NonNullable<Json>
          created_at?: string
          enabled?: boolean
          group_name?: string
          id?: string
          name: string
          position?: number
          slug?: string | null
          trigger: NonNullable<Json>
          updated_at?: string
        }
        Update: {
          actions?: NonNullable<Json>
          conditions?: NonNullable<Json>
          created_at?: string
          enabled?: boolean
          group_name?: string
          id?: string
          name?: string
          position?: number
          slug?: string | null
          trigger?: NonNullable<Json>
          updated_at?: string
        }
        Relationships: []
      }
      crm_deal_events: {
        Row: {
          created_at: string
          deal_id: number
          field_key: string | null
          from_value: string | null
          id: number
          kind: string
          to_value: string | null
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          deal_id: number
          field_key?: string | null
          from_value?: string | null
          id?: number
          kind: string
          to_value?: string | null
          user_id?: string | null
        }
        Update: {
          created_at?: string
          deal_id?: number
          field_key?: string | null
          from_value?: string | null
          id?: number
          kind?: string
          to_value?: string | null
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "crm_deal_events_deal_id_fkey"
            columns: ["deal_id"]
            isOneToOne: false
            referencedRelation: "crm_deal_cards"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "crm_deal_events_deal_id_fkey"
            columns: ["deal_id"]
            isOneToOne: false
            referencedRelation: "crm_deals"
            referencedColumns: ["id"]
          },
        ]
      }
      crm_deals: {
        Row: {
          created_at: string
          created_by: string | null
          currency: string
          deleted_at: string | null
          expected_close_date: string | null
          fields: NonNullable<Json>
          id: number
          labels: string[]
          lost_at: string | null
          lost_reason: string | null
          origin: string
          owner_id: string | null
          person_id: number | null
          pipedrive_id: number | null
          pipeline_id: number
          stage_changed_at: string
          stage_id: number
          status: string
          title: string
          updated_at: string
          value: number
          won_at: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          currency?: string
          deleted_at?: string | null
          expected_close_date?: string | null
          fields?: NonNullable<Json>
          id?: number
          labels?: string[]
          lost_at?: string | null
          lost_reason?: string | null
          origin?: string
          owner_id?: string | null
          person_id?: number | null
          pipedrive_id?: number | null
          pipeline_id: number
          stage_changed_at?: string
          stage_id: number
          status?: string
          title: string
          updated_at?: string
          value?: number
          won_at?: string | null
        }
        Update: {
          created_at?: string
          created_by?: string | null
          currency?: string
          deleted_at?: string | null
          expected_close_date?: string | null
          fields?: NonNullable<Json>
          id?: number
          labels?: string[]
          lost_at?: string | null
          lost_reason?: string | null
          origin?: string
          owner_id?: string | null
          person_id?: number | null
          pipedrive_id?: number | null
          pipeline_id?: number
          stage_changed_at?: string
          stage_id?: number
          status?: string
          title?: string
          updated_at?: string
          value?: number
          won_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "crm_deals_person_id_fkey"
            columns: ["person_id"]
            isOneToOne: false
            referencedRelation: "crm_people"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "crm_deals_pipeline_id_fkey"
            columns: ["pipeline_id"]
            isOneToOne: false
            referencedRelation: "crm_pipelines"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "crm_deals_stage_id_fkey"
            columns: ["stage_id"]
            isOneToOne: false
            referencedRelation: "crm_stages"
            referencedColumns: ["id"]
          },
        ]
      }
      crm_fields: {
        Row: {
          active: boolean
          group_name: string
          key: string
          label: string
          options: string[]
          pipedrive_key: string | null
          position: number
          show_in_add: boolean
          show_in_card: boolean
          system: boolean
          type: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          group_name?: string
          key: string
          label: string
          options?: string[]
          pipedrive_key?: string | null
          position?: number
          show_in_add?: boolean
          show_in_card?: boolean
          system?: boolean
          type: string
        }
        Update: {
          active?: boolean
          group_name?: string
          key?: string
          label?: string
          options?: string[]
          pipedrive_key?: string | null
          position?: number
          show_in_add?: boolean
          show_in_card?: boolean
          system?: boolean
          type?: string
        }
        Relationships: []
      }
      crm_filtros: {
        Row: {
          compartilhado: boolean
          created_at: string
          fixado: boolean
          id: string
          nome: string
          owner_id: string | null
          position: number
          regras: NonNullable<Json>
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          compartilhado?: boolean
          created_at?: string
          fixado?: boolean
          id?: string
          nome: string
          owner_id?: string | null
          position?: number
          regras?: NonNullable<Json>
          updated_at?: string
        }
        Update: {
          compartilhado?: boolean
          created_at?: string
          fixado?: boolean
          id?: string
          nome?: string
          owner_id?: string | null
          position?: number
          regras?: NonNullable<Json>
          updated_at?: string
        }
        Relationships: []
      }
      crm_google_accounts: {
        Row: {
          access_token: string | null
          calendar_id: string
          connected_at: string
          email: string | null
          expires_at: string | null
          last_error: string | null
          refresh_token: string
          scope: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          access_token?: string | null
          calendar_id?: string
          connected_at?: string
          email?: string | null
          expires_at?: string | null
          last_error?: string | null
          refresh_token: string
          scope?: string | null
          user_id: string
        }
        Update: {
          access_token?: string | null
          calendar_id?: string
          connected_at?: string
          email?: string | null
          expires_at?: string | null
          last_error?: string | null
          refresh_token?: string
          scope?: string | null
          user_id?: string
        }
        Relationships: []
      }
      crm_labels: {
        Row: {
          color: string
          name: string
          pipedrive_id: number | null
          position: number
        }
        ComputedFields: never
        Insert: {
          color?: string
          name: string
          pipedrive_id?: number | null
          position?: number
        }
        Update: {
          color?: string
          name?: string
          pipedrive_id?: number | null
          position?: number
        }
        Relationships: []
      }
      crm_lost_reasons: {
        Row: {
          active: boolean
          name: string
          position: number
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          name: string
          position?: number
        }
        Update: {
          active?: boolean
          name?: string
          position?: number
        }
        Relationships: []
      }
      crm_notes: {
        Row: {
          content: string
          created_at: string
          created_by: string | null
          deal_id: number | null
          deleted_at: string | null
          id: number
          person_id: number | null
          pinned: boolean
          pipedrive_id: number | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          content: string
          created_at?: string
          created_by?: string | null
          deal_id?: number | null
          deleted_at?: string | null
          id?: number
          person_id?: number | null
          pinned?: boolean
          pipedrive_id?: number | null
          updated_at?: string
        }
        Update: {
          content?: string
          created_at?: string
          created_by?: string | null
          deal_id?: number | null
          deleted_at?: string | null
          id?: number
          person_id?: number | null
          pinned?: boolean
          pipedrive_id?: number | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "crm_notes_deal_id_fkey"
            columns: ["deal_id"]
            isOneToOne: false
            referencedRelation: "crm_deal_cards"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "crm_notes_deal_id_fkey"
            columns: ["deal_id"]
            isOneToOne: false
            referencedRelation: "crm_deals"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "crm_notes_person_id_fkey"
            columns: ["person_id"]
            isOneToOne: false
            referencedRelation: "crm_people"
            referencedColumns: ["id"]
          },
        ]
      }
      crm_outbox: {
        Row: {
          activity_id: number | null
          attempts: number
          automation_id: string | null
          channel: string
          created_at: string
          deal_id: number | null
          error: string | null
          id: number
          locked_at: string | null
          next_try_at: string | null
          payload: NonNullable<Json>
          sent_at: string | null
          status: string
        }
        ComputedFields: never
        Insert: {
          activity_id?: number | null
          attempts?: number
          automation_id?: string | null
          channel: string
          created_at?: string
          deal_id?: number | null
          error?: string | null
          id?: number
          locked_at?: string | null
          next_try_at?: string | null
          payload?: NonNullable<Json>
          sent_at?: string | null
          status?: string
        }
        Update: {
          activity_id?: number | null
          attempts?: number
          automation_id?: string | null
          channel?: string
          created_at?: string
          deal_id?: number | null
          error?: string | null
          id?: number
          locked_at?: string | null
          next_try_at?: string | null
          payload?: NonNullable<Json>
          sent_at?: string | null
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "crm_outbox_deal_id_fkey"
            columns: ["deal_id"]
            isOneToOne: false
            referencedRelation: "crm_deal_cards"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "crm_outbox_deal_id_fkey"
            columns: ["deal_id"]
            isOneToOne: false
            referencedRelation: "crm_deals"
            referencedColumns: ["id"]
          },
        ]
      }
      crm_people: {
        Row: {
          created_at: string
          deleted_at: string | null
          email: string | null
          id: number
          instagram: string | null
          name: string
          owner_id: string | null
          phone: string | null
          phones: string[]
          pipedrive_id: number | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          deleted_at?: string | null
          email?: string | null
          id?: number
          instagram?: string | null
          name: string
          owner_id?: string | null
          phone?: string | null
          phones?: string[]
          pipedrive_id?: number | null
          updated_at?: string
        }
        Update: {
          created_at?: string
          deleted_at?: string | null
          email?: string | null
          id?: number
          instagram?: string | null
          name?: string
          owner_id?: string | null
          phone?: string | null
          phones?: string[]
          pipedrive_id?: number | null
          updated_at?: string
        }
        Relationships: []
      }
      crm_pipelines: {
        Row: {
          active: boolean
          created_at: string
          id: number
          lost_required_fields: string[]
          name: string
          pipedrive_id: number | null
          position: number
          won_required_fields: string[]
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          created_at?: string
          id?: number
          lost_required_fields?: string[]
          name: string
          pipedrive_id?: number | null
          position?: number
          won_required_fields?: string[]
        }
        Update: {
          active?: boolean
          created_at?: string
          id?: number
          lost_required_fields?: string[]
          name?: string
          pipedrive_id?: number | null
          position?: number
          won_required_fields?: string[]
        }
        Relationships: []
      }
      crm_schedulers: {
        Row: {
          active: boolean
          buffer_min: number
          created_at: string
          days_ahead: number
          deal_fields: NonNullable<Json>
          description: string | null
          duration_min: number
          id: string
          meeting_subject: string
          min_notice_hours: number
          owner_id: string | null
          pipeline_id: number
          questions: NonNullable<Json>
          slot_step_min: number
          slug: string
          stage_code: string
          title: string
          updated_at: string
          weekly_hours: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          buffer_min?: number
          created_at?: string
          days_ahead?: number
          deal_fields?: NonNullable<Json>
          description?: string | null
          duration_min?: number
          id?: string
          meeting_subject: string
          min_notice_hours?: number
          owner_id?: string | null
          pipeline_id?: number
          questions?: NonNullable<Json>
          slot_step_min?: number
          slug: string
          stage_code?: string
          title: string
          updated_at?: string
          weekly_hours?: NonNullable<Json>
        }
        Update: {
          active?: boolean
          buffer_min?: number
          created_at?: string
          days_ahead?: number
          deal_fields?: NonNullable<Json>
          description?: string | null
          duration_min?: number
          id?: string
          meeting_subject?: string
          min_notice_hours?: number
          owner_id?: string | null
          pipeline_id?: number
          questions?: NonNullable<Json>
          slot_step_min?: number
          slug?: string
          stage_code?: string
          title?: string
          updated_at?: string
          weekly_hours?: NonNullable<Json>
        }
        Relationships: [
          {
            foreignKeyName: "crm_schedulers_pipeline_id_fkey"
            columns: ["pipeline_id"]
            isOneToOne: false
            referencedRelation: "crm_pipelines"
            referencedColumns: ["id"]
          },
        ]
      }
      crm_secrets: {
        Row: {
          key: string
          updated_at: string
          value: string
        }
        ComputedFields: never
        Insert: {
          key: string
          updated_at?: string
          value: string
        }
        Update: {
          key?: string
          updated_at?: string
          value?: string
        }
        Relationships: []
      }
      crm_settings: {
        Row: {
          key: string
          updated_at: string
          value: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          key: string
          updated_at?: string
          value?: NonNullable<Json>
        }
        Update: {
          key?: string
          updated_at?: string
          value?: NonNullable<Json>
        }
        Relationships: []
      }
      crm_stages: {
        Row: {
          active: boolean
          code: string | null
          created_at: string
          id: number
          important_fields: string[]
          name: string
          pipedrive_id: number | null
          pipeline_id: number
          position: number
          probability: number
          required_fields: string[]
          rotten_days: number | null
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          code?: string | null
          created_at?: string
          id?: number
          important_fields?: string[]
          name: string
          pipedrive_id?: number | null
          pipeline_id: number
          position?: number
          probability?: number
          required_fields?: string[]
          rotten_days?: number | null
        }
        Update: {
          active?: boolean
          code?: string | null
          created_at?: string
          id?: number
          important_fields?: string[]
          name?: string
          pipedrive_id?: number | null
          pipeline_id?: number
          position?: number
          probability?: number
          required_fields?: string[]
          rotten_days?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "crm_stages_pipeline_id_fkey"
            columns: ["pipeline_id"]
            isOneToOne: false
            referencedRelation: "crm_pipelines"
            referencedColumns: ["id"]
          },
        ]
      }
      crm_user_settings: {
        Row: {
          api4com_extension: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          api4com_extension?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          api4com_extension?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      crm_whatsapp_messages: {
        Row: {
          body: string | null
          business_phone: string | null
          contact_key: string | null
          contact_name: string | null
          contact_phone: string
          created_at: string
          direction: string
          error: string | null
          id: number
          media_id: string | null
          media_mime: string | null
          media_name: string | null
          media_path: string | null
          origem: string
          person_id: number | null
          phone_number_id: string
          reply_to: string | null
          sent_at: string
          sent_by: string | null
          status: string | null
          type: string
          wamid: string
        }
        ComputedFields: never
        Insert: {
          body?: string | null
          business_phone?: string | null
          contact_key?: string | null
          contact_name?: string | null
          contact_phone: string
          created_at?: string
          direction: string
          error?: string | null
          id?: number
          media_id?: string | null
          media_mime?: string | null
          media_name?: string | null
          media_path?: string | null
          origem: string
          person_id?: number | null
          phone_number_id: string
          reply_to?: string | null
          sent_at?: string
          sent_by?: string | null
          status?: string | null
          type?: string
          wamid: string
        }
        Update: {
          body?: string | null
          business_phone?: string | null
          contact_key?: string | null
          contact_name?: string | null
          contact_phone?: string
          created_at?: string
          direction?: string
          error?: string | null
          id?: number
          media_id?: string | null
          media_mime?: string | null
          media_name?: string | null
          media_path?: string | null
          origem?: string
          person_id?: number | null
          phone_number_id?: string
          reply_to?: string | null
          sent_at?: string
          sent_by?: string | null
          status?: string | null
          type?: string
          wamid?: string
        }
        Relationships: [
          {
            foreignKeyName: "crm_whatsapp_messages_person_id_fkey"
            columns: ["person_id"]
            isOneToOne: false
            referencedRelation: "crm_people"
            referencedColumns: ["id"]
          },
        ]
      }
      dashboard_permissions: {
        Row: {
          created_at: string | null
          dashboard_key: string
          id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          dashboard_key: string
          id?: string
          user_id: string
        }
        Update: {
          created_at?: string | null
          dashboard_key?: string
          id?: string
          user_id?: string
        }
        Relationships: []
      }
      empresa_segmentos: {
        Row: {
          created_at: string
          id: string
          nome: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          nome: string
        }
        Update: {
          created_at?: string
          id?: string
          nome?: string
        }
        Relationships: []
      }
      finance_viewers: {
        Row: {
          created_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          user_id?: string
        }
        Relationships: []
      }
      meta_ad_creatives: {
        Row: {
          ad_account_id: string | null
          ad_id: string
          created_at: string
          id: string
          image_url: string | null
          media_type: string | null
          permalink_url: string | null
          thumbnail_url: string | null
          updated_at: string
          video_id: string | null
          video_url: string | null
        }
        ComputedFields: never
        Insert: {
          ad_account_id?: string | null
          ad_id: string
          created_at?: string
          id?: string
          image_url?: string | null
          media_type?: string | null
          permalink_url?: string | null
          thumbnail_url?: string | null
          updated_at?: string
          video_id?: string | null
          video_url?: string | null
        }
        Update: {
          ad_account_id?: string | null
          ad_id?: string
          created_at?: string
          id?: string
          image_url?: string | null
          media_type?: string | null
          permalink_url?: string | null
          thumbnail_url?: string | null
          updated_at?: string
          video_id?: string | null
          video_url?: string | null
        }
        Relationships: []
      }
      meta_daily_ads: {
        Row: {
          ad_account_id: string
          ad_id: string | null
          ad_name: string
          ad_status: string | null
          adset_id: string | null
          adset_name: string
          adset_status: string | null
          campaign_id: string | null
          campaign_name: string
          campaign_objective: string | null
          campaign_status: string | null
          clicks: number
          cost_per_messaging_conversation: number | null
          cost_per_result: number | null
          cpm: number | null
          created_at: string
          ctr: number | null
          date: string
          frequency: number | null
          id: string
          impressions: number
          inline_link_clicks: number | null
          messaging_conversations_started: number
          profile_visits: number
          reach: number
          result_type: string | null
          results: number
          spend: number
          thruplays: number | null
          updated_at: string
          video_3s_views: number | null
        }
        ComputedFields: never
        Insert: {
          ad_account_id: string
          ad_id?: string | null
          ad_name: string
          ad_status?: string | null
          adset_id?: string | null
          adset_name: string
          adset_status?: string | null
          campaign_id?: string | null
          campaign_name: string
          campaign_objective?: string | null
          campaign_status?: string | null
          clicks?: number
          cost_per_messaging_conversation?: number | null
          cost_per_result?: number | null
          cpm?: number | null
          created_at?: string
          ctr?: number | null
          date: string
          frequency?: number | null
          id?: string
          impressions?: number
          inline_link_clicks?: number | null
          messaging_conversations_started?: number
          profile_visits?: number
          reach?: number
          result_type?: string | null
          results?: number
          spend?: number
          thruplays?: number | null
          updated_at?: string
          video_3s_views?: number | null
        }
        Update: {
          ad_account_id?: string
          ad_id?: string | null
          ad_name?: string
          ad_status?: string | null
          adset_id?: string | null
          adset_name?: string
          adset_status?: string | null
          campaign_id?: string | null
          campaign_name?: string
          campaign_objective?: string | null
          campaign_status?: string | null
          clicks?: number
          cost_per_messaging_conversation?: number | null
          cost_per_result?: number | null
          cpm?: number | null
          created_at?: string
          ctr?: number | null
          date?: string
          frequency?: number | null
          id?: string
          impressions?: number
          inline_link_clicks?: number | null
          messaging_conversations_started?: number
          profile_visits?: number
          reach?: number
          result_type?: string | null
          results?: number
          spend?: number
          thruplays?: number | null
          updated_at?: string
          video_3s_views?: number | null
        }
        Relationships: []
      }
      meta_daily_metrics: {
        Row: {
          ad_account_id: string
          clicks: number
          cpa: number | null
          cpl: number | null
          created_at: string
          ctr: number | null
          date: string
          id: string
          impressions: number
          leads: number
          purchases: number
          revenue: number
          roas: number | null
          spend: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          ad_account_id: string
          clicks?: number
          cpa?: number | null
          cpl?: number | null
          created_at?: string
          ctr?: number | null
          date: string
          id?: string
          impressions?: number
          leads?: number
          purchases?: number
          revenue?: number
          roas?: number | null
          spend?: number
          updated_at?: string
        }
        Update: {
          ad_account_id?: string
          clicks?: number
          cpa?: number | null
          cpl?: number | null
          created_at?: string
          ctr?: number | null
          date?: string
          id?: string
          impressions?: number
          leads?: number
          purchases?: number
          revenue?: number
          roas?: number | null
          spend?: number
          updated_at?: string
        }
        Relationships: []
      }
      monthly_goals: {
        Row: {
          business_days_override: number | null
          calc_mode: string
          created_at: string
          id: string
          is_inverse_metric: boolean
          metric_key: string
          month_ref: string
          target_value: number
          unit: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          business_days_override?: number | null
          calc_mode?: string
          created_at?: string
          id?: string
          is_inverse_metric?: boolean
          metric_key: string
          month_ref: string
          target_value?: number
          unit?: string
          updated_at?: string
        }
        Update: {
          business_days_override?: number | null
          calc_mode?: string
          created_at?: string
          id?: string
          is_inverse_metric?: boolean
          metric_key?: string
          month_ref?: string
          target_value?: number
          unit?: string
          updated_at?: string
        }
        Relationships: []
      }
      pipedrive_activities: {
        Row: {
          activity_id: number
          add_time: string | null
          deal_id: number | null
          done: boolean
          due_date: string | null
          due_time: string | null
          id: string
          marked_as_done_time: string | null
          person_name: string | null
          subject: string | null
          synced_at: string
          type: string | null
          type_name: string | null
          update_time: string | null
          user_id: number | null
          user_name: string | null
        }
        ComputedFields: never
        Insert: {
          activity_id: number
          add_time?: string | null
          deal_id?: number | null
          done?: boolean
          due_date?: string | null
          due_time?: string | null
          id?: string
          marked_as_done_time?: string | null
          person_name?: string | null
          subject?: string | null
          synced_at?: string
          type?: string | null
          type_name?: string | null
          update_time?: string | null
          user_id?: number | null
          user_name?: string | null
        }
        Update: {
          activity_id?: number
          add_time?: string | null
          deal_id?: number | null
          done?: boolean
          due_date?: string | null
          due_time?: string | null
          id?: string
          marked_as_done_time?: string | null
          person_name?: string | null
          subject?: string | null
          synced_at?: string
          type?: string | null
          type_name?: string | null
          update_time?: string | null
          user_id?: number | null
          user_name?: string | null
        }
        Relationships: []
      }
      pipedrive_deals: {
        Row: {
          canal: string | null
          created_at: string | null
          currency: string | null
          data_reuniao: string | null
          date_atendimento_iniciado: string | null
          date_entrou_c: string | null
          date_entrou_ca: string | null
          date_entrou_e: string | null
          date_entrou_n: string | null
          date_entrou_ns: string | null
          date_entrou_pa: string | null
          date_entrou_ra: string | null
          date_entrou_rr: string | null
          deal_id: number
          etiqueta: string | null
          faturamento: string | null
          horario_reuniao: string | null
          id: string
          investiu_trafego: string | null
          lost_at: string | null
          meio_agendamento: string | null
          meio_contato: string | null
          meio_final: string | null
          mql: string | null
          no_show: string | null
          onboarding: number | null
          owner_name: string | null
          plano: string | null
          qtd_contratos: string | null
          ra_at: string | null
          ra_checked: boolean
          sdr: string | null
          stage_name: string | null
          status: string | null
          sub_canal: string | null
          synced_at: string
          tentativa_sucesso: string | null
          tentativas_contato: string | null
          title: string | null
          utm_campaign: string | null
          utm_content: string | null
          utm_medium: string | null
          value: number | null
          vive_da_fotografia: string | null
          won_at: string | null
        }
        ComputedFields: never
        Insert: {
          canal?: string | null
          created_at?: string | null
          currency?: string | null
          data_reuniao?: string | null
          date_atendimento_iniciado?: string | null
          date_entrou_c?: string | null
          date_entrou_ca?: string | null
          date_entrou_e?: string | null
          date_entrou_n?: string | null
          date_entrou_ns?: string | null
          date_entrou_pa?: string | null
          date_entrou_ra?: string | null
          date_entrou_rr?: string | null
          deal_id: number
          etiqueta?: string | null
          faturamento?: string | null
          horario_reuniao?: string | null
          id?: string
          investiu_trafego?: string | null
          lost_at?: string | null
          meio_agendamento?: string | null
          meio_contato?: string | null
          meio_final?: string | null
          mql?: string | null
          no_show?: string | null
          onboarding?: number | null
          owner_name?: string | null
          plano?: string | null
          qtd_contratos?: string | null
          ra_at?: string | null
          ra_checked?: boolean
          sdr?: string | null
          stage_name?: string | null
          status?: string | null
          sub_canal?: string | null
          synced_at?: string
          tentativa_sucesso?: string | null
          tentativas_contato?: string | null
          title?: string | null
          utm_campaign?: string | null
          utm_content?: string | null
          utm_medium?: string | null
          value?: number | null
          vive_da_fotografia?: string | null
          won_at?: string | null
        }
        Update: {
          canal?: string | null
          created_at?: string | null
          currency?: string | null
          data_reuniao?: string | null
          date_atendimento_iniciado?: string | null
          date_entrou_c?: string | null
          date_entrou_ca?: string | null
          date_entrou_e?: string | null
          date_entrou_n?: string | null
          date_entrou_ns?: string | null
          date_entrou_pa?: string | null
          date_entrou_ra?: string | null
          date_entrou_rr?: string | null
          deal_id?: number
          etiqueta?: string | null
          faturamento?: string | null
          horario_reuniao?: string | null
          id?: string
          investiu_trafego?: string | null
          lost_at?: string | null
          meio_agendamento?: string | null
          meio_contato?: string | null
          meio_final?: string | null
          mql?: string | null
          no_show?: string | null
          onboarding?: number | null
          owner_name?: string | null
          plano?: string | null
          qtd_contratos?: string | null
          ra_at?: string | null
          ra_checked?: boolean
          sdr?: string | null
          stage_name?: string | null
          status?: string | null
          sub_canal?: string | null
          synced_at?: string
          tentativa_sucesso?: string | null
          tentativas_contato?: string | null
          title?: string | null
          utm_campaign?: string | null
          utm_content?: string | null
          utm_medium?: string | null
          value?: number | null
          vive_da_fotografia?: string | null
          won_at?: string | null
        }
        Relationships: []
      }
      profiles: {
        Row: {
          created_at: string | null
          email: string | null
          equipe_projetos: boolean
          full_name: string | null
          id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          email?: string | null
          equipe_projetos?: boolean
          full_name?: string | null
          id: string
        }
        Update: {
          created_at?: string | null
          email?: string | null
          equipe_projetos?: boolean
          full_name?: string | null
          id?: string
        }
        Relationships: []
      }
      signup_links: {
        Row: {
          active: boolean
          created_at: string
          created_by: string | null
          token: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          created_at?: string
          created_by?: string | null
          token?: string
        }
        Update: {
          active?: boolean
          created_at?: string
          created_by?: string | null
          token?: string
        }
        Relationships: []
      }
      sync_logs: {
        Row: {
          duration_ms: number | null
          error_message: string | null
          finished_at: string | null
          id: string
          records_processed: number
          source: string
          started_at: string
          status: string
        }
        ComputedFields: never
        Insert: {
          duration_ms?: number | null
          error_message?: string | null
          finished_at?: string | null
          id?: string
          records_processed?: number
          source: string
          started_at?: string
          status: string
        }
        Update: {
          duration_ms?: number | null
          error_message?: string | null
          finished_at?: string | null
          id?: string
          records_processed?: number
          source?: string
          started_at?: string
          status?: string
        }
        Relationships: []
      }
      user_roles: {
        Row: {
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
      whatsapp_contacts: {
        Row: {
          created_at: string
          lid: string
          name: string | null
          phone: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          lid: string
          name?: string | null
          phone?: string | null
          updated_at?: string
        }
        Update: {
          created_at?: string
          lid?: string
          name?: string | null
          phone?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      whatsapp_group_messages: {
        Row: {
          created_at: string
          evolution_message_id: string
          from_me: boolean
          group_jid: string
          media_mimetype: string | null
          media_seconds: number | null
          message_type: string
          sender_jid: string | null
          sender_name: string | null
          sender_phone: string | null
          sent_at: string
          sent_at_epoch: number
          text_content: string | null
          transcribed_at: string | null
          transcription: string | null
          transcription_attempts: number
          transcription_error: string | null
          transcription_model: string | null
          transcription_status: string
          updated_at: string
          wa_message_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          evolution_message_id: string
          from_me?: boolean
          group_jid: string
          media_mimetype?: string | null
          media_seconds?: number | null
          message_type: string
          sender_jid?: string | null
          sender_name?: string | null
          sender_phone?: string | null
          sent_at: string
          sent_at_epoch: number
          text_content?: string | null
          transcribed_at?: string | null
          transcription?: string | null
          transcription_attempts?: number
          transcription_error?: string | null
          transcription_model?: string | null
          transcription_status?: string
          updated_at?: string
          wa_message_id: string
        }
        Update: {
          created_at?: string
          evolution_message_id?: string
          from_me?: boolean
          group_jid?: string
          media_mimetype?: string | null
          media_seconds?: number | null
          message_type?: string
          sender_jid?: string | null
          sender_name?: string | null
          sender_phone?: string | null
          sent_at?: string
          sent_at_epoch?: number
          text_content?: string | null
          transcribed_at?: string | null
          transcription?: string | null
          transcription_attempts?: number
          transcription_error?: string | null
          transcription_model?: string | null
          transcription_status?: string
          updated_at?: string
          wa_message_id?: string
        }
        Relationships: []
      }
      whatsapp_groups: {
        Row: {
          clickup_gestao_task_id: string | null
          clickup_project_task_id: string | null
          client_id: string | null
          created_at: string
          jid: string
          subject: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          clickup_gestao_task_id?: string | null
          clickup_project_task_id?: string | null
          client_id?: string | null
          created_at?: string
          jid: string
          subject?: string | null
          updated_at?: string
        }
        Update: {
          clickup_gestao_task_id?: string | null
          clickup_project_task_id?: string | null
          client_id?: string | null
          created_at?: string
          jid?: string
          subject?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "whatsapp_groups_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "whatsapp_groups_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "view_client_churn_risk"
            referencedColumns: ["client_id"]
          },
          {
            foreignKeyName: "whatsapp_groups_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "view_client_pipedrive_deal"
            referencedColumns: ["client_id"]
          },
          {
            foreignKeyName: "whatsapp_groups_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "view_client_status"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "whatsapp_groups_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "view_whatsapp_groups_awaiting_reply"
            referencedColumns: ["client_id"]
          },
        ]
      }
      whatsapp_reply_alerts: {
        Row: {
          client_message_id: string
          group_jid: string
          id: number
          level: number
          manager_phone: string | null
          sent_at: string
          waited_minutes: number | null
        }
        ComputedFields: never
        Insert: {
          client_message_id: string
          group_jid: string
          id?: number
          level: number
          manager_phone?: string | null
          sent_at?: string
          waited_minutes?: number | null
        }
        Update: {
          client_message_id?: string
          group_jid?: string
          id?: number
          level?: number
          manager_phone?: string | null
          sent_at?: string
          waited_minutes?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "whatsapp_reply_alerts_group_jid_fkey"
            columns: ["group_jid"]
            isOneToOne: false
            referencedRelation: "view_whatsapp_groups_awaiting_reply"
            referencedColumns: ["group_jid"]
          },
          {
            foreignKeyName: "whatsapp_reply_alerts_group_jid_fkey"
            columns: ["group_jid"]
            isOneToOne: false
            referencedRelation: "whatsapp_groups"
            referencedColumns: ["jid"]
          },
        ]
      }
      whatsapp_team_members: {
        Row: {
          active: boolean
          created_at: string
          manager_aliases: string[]
          name: string
          phone: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          created_at?: string
          manager_aliases?: string[]
          name: string
          phone: string
          updated_at?: string
        }
        Update: {
          active?: boolean
          created_at?: string
          manager_aliases?: string[]
          name?: string
          phone?: string
          updated_at?: string
        }
        Relationships: []
      }
    }
    Views: {
      crm_deal_cards: {
        Row: {
          created_at: string | null
          currency: string | null
          fields: Json | null
          id: number | null
          labels: string[] | null
          lost_at: string | null
          lost_reason: string | null
          next_date: string | null
          next_subject: string | null
          next_time: string | null
          open_activities: number | null
          overdue: boolean | null
          owner_id: string | null
          person_id: number | null
          person_name: string | null
          person_phone: string | null
          pipeline_id: number | null
          stage_changed_at: string | null
          stage_id: number | null
          status: string | null
          title: string | null
          updated_at: string | null
          value: number | null
          won_at: string | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "crm_deals_person_id_fkey"
            columns: ["person_id"]
            isOneToOne: false
            referencedRelation: "crm_people"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "crm_deals_pipeline_id_fkey"
            columns: ["pipeline_id"]
            isOneToOne: false
            referencedRelation: "crm_pipelines"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "crm_deals_stage_id_fkey"
            columns: ["stage_id"]
            isOneToOne: false
            referencedRelation: "crm_stages"
            referencedColumns: ["id"]
          },
        ]
      }
      view_account_daily_results: {
        Row: {
          ad_account_id: string | null
          date: string | null
          results: number | null
          spend: number | null
        }
        ComputedFields: never
        Relationships: []
      }
      view_call_evaluations_monthly: {
        Row: {
          avg_by_category: Json | null
          avg_score: number | null
          calls: number | null
          evaluated_person: string | null
          max_score: number | null
          min_score: number | null
          month_start: string | null
          source: string | null
        }
        ComputedFields: never
        Relationships: []
      }
      view_call_evaluations_weekly: {
        Row: {
          avg_by_category: Json | null
          avg_score: number | null
          calls: number | null
          evaluated_person: string | null
          max_score: number | null
          min_score: number | null
          source: string | null
          week_start: string | null
        }
        ComputedFields: never
        Relationships: []
      }
      view_client_churn_risk: {
        Row: {
          alerts_30d: number | null
          clickup_status: string | null
          client_id: string | null
          last_client_msg: string | null
          last_csat: number | null
          last_nps: number | null
          level: string | null
          manager_name: string | null
          name: string | null
          perf_status: string | null
          reasons: string[] | null
          score: number | null
          traffic_sales_60d: number | null
          traffic_sales_prev_60d: number | null
        }
        ComputedFields: never
        Relationships: []
      }
      view_client_feedback: {
        Row: {
          answered_at: string | null
          clickup_task_id: string | null
          clickup_url: string | null
          client_id: string | null
          kind: string | null
          match_method: string | null
          melhoria: string | null
          motivo: string | null
          nota_consultor: number | null
          nota_reuniao: number | null
          nps: number | null
          respondent: string | null
        }
        ComputedFields: never
        Relationships: []
      }
      view_client_pipedrive_deal: {
        Row: {
          client_id: string | null
          days_from_entry: number | null
          deal_id: number | null
          deal_title: string | null
          won_at: string | null
        }
        ComputedFields: never
        Relationships: []
      }
      view_client_sales_monthly: {
        Row: {
          client_id: string | null
          client_name: string | null
          month: string | null
          revenue: number | null
          revenue_paid_traffic: number | null
          sales: number | null
          sales_paid_traffic: number | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "client_sales_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "client_sales_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "view_client_churn_risk"
            referencedColumns: ["client_id"]
          },
          {
            foreignKeyName: "client_sales_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "view_client_pipedrive_deal"
            referencedColumns: ["client_id"]
          },
          {
            foreignKeyName: "client_sales_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "view_client_status"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "client_sales_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "view_whatsapp_groups_awaiting_reply"
            referencedColumns: ["client_id"]
          },
        ]
      }
      view_client_status: {
        Row: {
          cpa: number | null
          cpl: number | null
          ctr: number | null
          current_value: number | null
          good_max: number | null
          id: string | null
          is_active: boolean | null
          last_metric_date: string | null
          last_synced_at: string | null
          leads: number | null
          manager_name: string | null
          meta_ad_account_id: string | null
          name: string | null
          primary_metric: string | null
          roas: number | null
          spend: number | null
          status: string | null
          warn_max: number | null
        }
        ComputedFields: never
        Relationships: []
      }
      view_client_timeline: {
        Row: {
          client_id: string | null
          detail: string | null
          kind: string | null
          occurred_at: string | null
          title: string | null
          url: string | null
          value: number | null
        }
        ComputedFields: never
        Relationships: []
      }
      view_funnel_velocity: {
        Row: {
          avg_dias_c_para_ns: number | null
          avg_dias_ca_para_ra: number | null
          avg_dias_e_para_ca: number | null
          avg_dias_n_para_c: number | null
          avg_dias_ns_para_atendimento: number | null
          avg_dias_pa_para_n: number | null
          avg_dias_ra_para_rr: number | null
          avg_dias_rr_para_pa: number | null
          total_deals: number | null
          utm_campaign: string | null
          utm_content: string | null
          utm_medium: string | null
        }
        ComputedFields: never
        Relationships: []
      }
      view_marketing_summary: {
        Row: {
          ad_name: string | null
          adset_name: string | null
          campaign_name: string | null
          date: string | null
          total_ganhos: number | null
          total_leads: number | null
          total_mqls: number | null
          total_no_show: number | null
          total_ra: number | null
          total_receita: number | null
          total_rr: number | null
          total_spend: number | null
        }
        ComputedFields: never
        Relationships: []
      }
      view_whatsapp_group_messages: {
        Row: {
          clickup_project_task_id: string | null
          client_id: string | null
          content_for_ai: string | null
          created_at: string | null
          evolution_message_id: string | null
          from_me: boolean | null
          group_jid: string | null
          group_subject: string | null
          is_team: boolean | null
          media_mimetype: string | null
          media_seconds: number | null
          message_type: string | null
          sender_display_name: string | null
          sender_jid: string | null
          sender_name: string | null
          sender_phone: string | null
          sender_phone_resolved: string | null
          sent_at: string | null
          sent_at_epoch: number | null
          team_member_name: string | null
          text_content: string | null
          transcribed_at: string | null
          transcription: string | null
          transcription_attempts: number | null
          transcription_error: string | null
          transcription_model: string | null
          transcription_status: string | null
          updated_at: string | null
          wa_message_id: string | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "whatsapp_groups_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "whatsapp_groups_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "view_client_churn_risk"
            referencedColumns: ["client_id"]
          },
          {
            foreignKeyName: "whatsapp_groups_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "view_client_pipedrive_deal"
            referencedColumns: ["client_id"]
          },
          {
            foreignKeyName: "whatsapp_groups_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "view_client_status"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "whatsapp_groups_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "view_whatsapp_groups_awaiting_reply"
            referencedColumns: ["client_id"]
          },
        ]
      }
      view_whatsapp_groups_awaiting_reply: {
        Row: {
          clickup_status: string | null
          client_id: string | null
          client_message_at: string | null
          client_message_id: string | null
          client_message_preview: string | null
          client_message_type: string | null
          client_name: string | null
          client_sender_name: string | null
          client_sender_phone: string | null
          group_jid: string | null
          group_subject: string | null
          last_team_message_at: string | null
          manager_name: string | null
          manager_phone: string | null
          waiting_minutes: number | null
        }
        ComputedFields: never
        Relationships: []
      }
    }
    Functions: {
      can_manage_empresas: { Args: { _uid: string }; Returns: boolean }
      can_see_finance: { Args: { _user_id: string }; Returns: boolean }
      client_form_required: { Args: { _kind: string }; Returns: string[] }
      client_gestor: {
        Args: { _gestor_id: string; _manager_name: string }
        Returns: string
      }
      client_stage: {
        Args: { _jornada: string; _projeto: string; _status: string }
        Returns: string
      }
      complete_past_onboardings: { Args: { _open: string[] }; Returns: number }
      crm_agendador_book: {
        Args: {
          _answers?: Json
          _email: string
          _name: string
          _phone: string
          _slug: string
          _start: string
        }
        Returns: Json
      }
      crm_agendador_busy: {
        Args: { _from: string; _slug: string; _to: string }
        Returns: {
          ends_at: string
          starts_at: string
        }[]
      }
      crm_ajustar_cron: { Args: Record<PropertyKey, never>; Returns: undefined }
      crm_api_upsert_lead: { Args: { _p: Json }; Returns: Json }
      crm_check: {
        Args: { _activity_id: number; _cond: Json; _deal_id: number }
        Returns: boolean
      }
      crm_check_all: {
        Args: { _activity_id: number; _conds: Json; _deal_id: number }
        Returns: boolean
      }
      crm_deal_ref: { Args: { _deal_id: number; _ref: string }; Returns: Json }
      crm_dispatch: {
        Args: {
          _activity_id: number
          _changed?: Json
          _deal_id: number
          _event: string
        }
        Returns: undefined
      }
      crm_due_date: {
        Args: { _days: number; _from?: string; _skip_weekends: boolean }
        Returns: string
      }
      crm_duplicate_people: {
        Args: { _limit?: number }
        Returns: {
          deals: number[]
          dup_key: string
          emails: string[]
          ids: number[]
          names: string[]
          phones: string[]
        }[]
      }
      crm_espelhar_lote: {
        Args: { _depois?: number; _limite?: number; _tipo: string }
        Returns: Json
      }
      crm_find_person: {
        Args: { _email: string; _phone: string }
        Returns: number
      }
      crm_google_status: {
        Args: Record<PropertyKey, never>
        Returns: {
          connected_at: string
          email: string
          last_error: string
          user_id: string
        }[]
      }
      crm_import_batch: {
        Args: { _kind: string; _rows: Json }
        Returns: number
      }
      crm_importing: { Args: Record<PropertyKey, never>; Returns: boolean }
      crm_json_text: { Args: { _v: Json }; Returns: string }
      crm_kick_worker: { Args: Record<PropertyKey, never>; Returns: boolean }
      crm_log_call: { Args: { _p: Json }; Returns: number }
      crm_map_fields: { Args: { _in: Json }; Returns: Json }
      crm_merge_people: {
        Args: { _drop: number[]; _keep: number }
        Returns: number
      }
      crm_mirror_activity: {
        Args: { _activity_id: number }
        Returns: undefined
      }
      crm_mirror_deal: { Args: { _deal_id: number }; Returns: undefined }
      crm_outbox_claim: {
        Args: { _channel: string; _limit?: number }
        Returns: {
          activity_id: number | null
          attempts: number
          automation_id: string | null
          channel: string
          created_at: string
          deal_id: number | null
          error: string | null
          id: number
          locked_at: string | null
          next_try_at: string | null
          payload: NonNullable<Json>
          sent_at: string | null
          status: string
        }[]
        SetofOptions: {
          from: "*"
          to: "crm_outbox"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      crm_outbox_finish: {
        Args: { _error?: string; _id: number; _ok: boolean; _payload?: Json }
        Returns: undefined
      }
      crm_phone_key: { Args: { _phone: string }; Returns: string }
      crm_render: { Args: { _deal_id: number; _text: string }; Returns: string }
      crm_report_prevendas: {
        Args: { _from: string; _owner?: string; _to: string }
        Returns: Json
      }
      crm_run_actions: {
        Args: {
          _activity_id: number
          _automation_id: string
          _deal_id: number
          _start: number
        }
        Returns: undefined
      }
      crm_run_due_jobs: { Args: Record<PropertyKey, never>; Returns: number }
      crm_search: {
        Args: { _limit?: number; _q: string }
        Returns: {
          id: number
          kind: string
          person_id: number
          status: string
          subtitle: string
          title: string
        }[]
      }
      crm_setting: { Args: { _key: string }; Returns: Json }
      crm_stage_by_code: {
        Args: { _code: string; _pipeline_id: number }
        Returns: number
      }
      crm_texto_data: { Args: { _v: string }; Returns: string }
      crm_texto_hora: { Args: { _v: string }; Returns: string }
      crm_today: { Args: Record<PropertyKey, never>; Returns: string }
      crm_users: {
        Args: Record<PropertyKey, never>
        Returns: {
          full_name: string
          id: string
        }[]
      }
      delete_segmento: { Args: { _nome: string }; Returns: number }
      generate_client_tasks: { Args: { _day?: string }; Returns: number }
      get_churn_form: {
        Args: { _token: string }
        Returns: {
          answered: boolean
          client_name: string
        }[]
      }
      get_client_form: {
        Args: { _token: string }
        Returns: {
          answered: boolean
          client_name: string
          kind: string
        }[]
      }
      get_signup_link: { Args: { _token: string }; Returns: boolean }
      has_dashboard_access: {
        Args: { _dashboard: string; _user_id: string }
        Returns: boolean
      }
      has_operacao_access: { Args: { _user_id: string }; Returns: boolean }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      link_meeting_client: {
        Args: { _client_id: string; _fireflies_id: string }
        Returns: undefined
      }
      list_team: {
        Args: Record<PropertyKey, never>
        Returns: {
          equipe_projetos: boolean
          full_name: string
          id: string
        }[]
      }
      norm_person_name: { Args: { _s: string }; Returns: string }
      purge_trashed_client: { Args: { _client_id: string }; Returns: undefined }
      save_segmento: {
        Args: { _antigo: string; _novo: string }
        Returns: undefined
      }
      set_client_trash: {
        Args: { _client_id: string; _trash: boolean }
        Returns: undefined
      }
      set_equipe_projetos: {
        Args: { _on: boolean; _user_id: string }
        Returns: undefined
      }
      set_form_review: {
        Args: { _form_id: string; _status: string }
        Returns: undefined
      }
      set_meeting_trash: {
        Args: { _fireflies_id: string; _trash: boolean }
        Returns: undefined
      }
      submit_churn_form: {
        Args: { _answers: Json; _token: string }
        Returns: boolean
      }
      submit_client_form: {
        Args: { _answers: Json; _token: string }
        Returns: boolean
      }
      submit_signup: {
        Args: { _answers: Json; _token: string }
        Returns: boolean
      }
    }
    Enums: {
      app_role: "admin" | "user"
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
  public: {
    Enums: {
      app_role: ["admin", "user"],
    },
  },
} as const
