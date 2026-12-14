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
    PostgrestVersion: "14.18"
  }
  public: {
    Tables: {
      activity_logs: {
        Row: {
          action: Database["public"]["Enums"]["activity_action"]
          actor_id: string | null
          actor_name: string
          actor_role: Database["public"]["Enums"]["app_role"]
          company_code: string | null
          company_id: string | null
          company_name: string | null
          created_at: string
          details: NonNullable<Json>
          id: string
          target_name: string | null
          target_role: Database["public"]["Enums"]["app_role"] | null
          target_user_id: string | null
        }
        ComputedFields: never
        Insert: {
          action: Database["public"]["Enums"]["activity_action"]
          actor_id?: string | null
          actor_name: string
          actor_role: Database["public"]["Enums"]["app_role"]
          company_code?: string | null
          company_id?: string | null
          company_name?: string | null
          created_at?: string
          details?: NonNullable<Json>
          id?: string
          target_name?: string | null
          target_role?: Database["public"]["Enums"]["app_role"] | null
          target_user_id?: string | null
        }
        Update: {
          action?: Database["public"]["Enums"]["activity_action"]
          actor_id?: string | null
          actor_name?: string
          actor_role?: Database["public"]["Enums"]["app_role"]
          company_code?: string | null
          company_id?: string | null
          company_name?: string | null
          created_at?: string
          details?: NonNullable<Json>
          id?: string
          target_name?: string | null
          target_role?: Database["public"]["Enums"]["app_role"] | null
          target_user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "activity_logs_actor_id_fkey"
            columns: ["actor_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "activity_logs_actor_id_fkey"
            columns: ["actor_id"]
            isOneToOne: false
            referencedRelation: "technician_availability"
            referencedColumns: ["technician_id"]
          },
          {
            foreignKeyName: "activity_logs_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "activity_logs_target_user_id_fkey"
            columns: ["target_user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "activity_logs_target_user_id_fkey"
            columns: ["target_user_id"]
            isOneToOne: false
            referencedRelation: "technician_availability"
            referencedColumns: ["technician_id"]
          },
        ]
      }
      companies: {
        Row: {
          address: string
          city: string
          company_code: string | null
          company_number: number
          country_code: string
          created_at: string
          email: string
          id: string
          industry: string
          name: string
          next_order_number: number
          phone: string
          updated_at: string
          work_end: string | null
          work_start: string | null
          working_days: number[] | null
        }
        ComputedFields: never
        Insert: {
          address: string
          city: string
          company_code?: never
          company_number?: never
          country_code: string
          created_at?: string
          email: string
          id?: string
          industry: string
          name: string
          next_order_number?: number
          phone: string
          updated_at?: string
          work_end?: string | null
          work_start?: string | null
          working_days?: number[] | null
        }
        Update: {
          address?: string
          city?: string
          company_code?: never
          company_number?: never
          country_code?: string
          created_at?: string
          email?: string
          id?: string
          industry?: string
          name?: string
          next_order_number?: number
          phone?: string
          updated_at?: string
          work_end?: string | null
          work_start?: string | null
          working_days?: number[] | null
        }
        Relationships: []
      }
      notifications: {
        Row: {
          body: string
          company_id: string
          created_at: string
          id: string
          push_sent_at: string | null
          read_at: string | null
          recipient_id: string
          title: string
          type: Database["public"]["Enums"]["notification_type"]
          work_order_id: string
        }
        ComputedFields: never
        Insert: {
          body: string
          company_id: string
          created_at?: string
          id?: string
          push_sent_at?: string | null
          read_at?: string | null
          recipient_id: string
          title: string
          type: Database["public"]["Enums"]["notification_type"]
          work_order_id: string
        }
        Update: {
          body?: string
          company_id?: string
          created_at?: string
          id?: string
          push_sent_at?: string | null
          read_at?: string | null
          recipient_id?: string
          title?: string
          type?: Database["public"]["Enums"]["notification_type"]
          work_order_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "notifications_company_id_recipient_id_fkey"
            columns: ["company_id", "recipient_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["company_id", "id"]
          },
          {
            foreignKeyName: "notifications_company_id_recipient_id_fkey"
            columns: ["company_id", "recipient_id"]
            isOneToOne: false
            referencedRelation: "technician_availability"
            referencedColumns: ["company_id", "technician_id"]
          },
          {
            foreignKeyName: "notifications_company_id_work_order_id_fkey"
            columns: ["company_id", "work_order_id"]
            isOneToOne: false
            referencedRelation: "work_orders"
            referencedColumns: ["company_id", "id"]
          },
        ]
      }
      order_checklist_items: {
        Row: {
          company_id: string
          created_at: string
          done_at: string | null
          done_by: string | null
          id: string
          label: string
          position: number
          work_order_id: string
        }
        ComputedFields: never
        Insert: {
          company_id: string
          created_at?: string
          done_at?: string | null
          done_by?: string | null
          id?: string
          label: string
          position: number
          work_order_id: string
        }
        Update: {
          company_id?: string
          created_at?: string
          done_at?: string | null
          done_by?: string | null
          id?: string
          label?: string
          position?: number
          work_order_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "order_checklist_items_company_id_done_by_fkey"
            columns: ["company_id", "done_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["company_id", "id"]
          },
          {
            foreignKeyName: "order_checklist_items_company_id_done_by_fkey"
            columns: ["company_id", "done_by"]
            isOneToOne: false
            referencedRelation: "technician_availability"
            referencedColumns: ["company_id", "technician_id"]
          },
          {
            foreignKeyName: "order_checklist_items_company_id_work_order_id_fkey"
            columns: ["company_id", "work_order_id"]
            isOneToOne: false
            referencedRelation: "work_orders"
            referencedColumns: ["company_id", "id"]
          },
        ]
      }
      order_decline_requests: {
        Row: {
          company_id: string
          created_at: string
          decided_at: string | null
          decided_by: string | null
          id: string
          reason: string
          status: Database["public"]["Enums"]["decline_status"]
          technician_id: string
          work_order_id: string
        }
        ComputedFields: never
        Insert: {
          company_id: string
          created_at?: string
          decided_at?: string | null
          decided_by?: string | null
          id?: string
          reason: string
          status?: Database["public"]["Enums"]["decline_status"]
          technician_id: string
          work_order_id: string
        }
        Update: {
          company_id?: string
          created_at?: string
          decided_at?: string | null
          decided_by?: string | null
          id?: string
          reason?: string
          status?: Database["public"]["Enums"]["decline_status"]
          technician_id?: string
          work_order_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "order_decline_requests_company_id_decided_by_fkey"
            columns: ["company_id", "decided_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["company_id", "id"]
          },
          {
            foreignKeyName: "order_decline_requests_company_id_decided_by_fkey"
            columns: ["company_id", "decided_by"]
            isOneToOne: false
            referencedRelation: "technician_availability"
            referencedColumns: ["company_id", "technician_id"]
          },
          {
            foreignKeyName: "order_decline_requests_company_id_technician_id_fkey"
            columns: ["company_id", "technician_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["company_id", "id"]
          },
          {
            foreignKeyName: "order_decline_requests_company_id_technician_id_fkey"
            columns: ["company_id", "technician_id"]
            isOneToOne: false
            referencedRelation: "technician_availability"
            referencedColumns: ["company_id", "technician_id"]
          },
          {
            foreignKeyName: "order_decline_requests_company_id_work_order_id_fkey"
            columns: ["company_id", "work_order_id"]
            isOneToOne: false
            referencedRelation: "work_orders"
            referencedColumns: ["company_id", "id"]
          },
        ]
      }
      order_photos: {
        Row: {
          company_id: string
          created_at: string
          id: string
          slot: number
          storage_path: string
          uploaded_by: string
          work_order_id: string
        }
        ComputedFields: never
        Insert: {
          company_id: string
          created_at?: string
          id?: string
          slot: number
          storage_path: string
          uploaded_by: string
          work_order_id: string
        }
        Update: {
          company_id?: string
          created_at?: string
          id?: string
          slot?: number
          storage_path?: string
          uploaded_by?: string
          work_order_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "order_photos_company_id_uploaded_by_fkey"
            columns: ["company_id", "uploaded_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["company_id", "id"]
          },
          {
            foreignKeyName: "order_photos_company_id_uploaded_by_fkey"
            columns: ["company_id", "uploaded_by"]
            isOneToOne: false
            referencedRelation: "technician_availability"
            referencedColumns: ["company_id", "technician_id"]
          },
          {
            foreignKeyName: "order_photos_company_id_work_order_id_fkey"
            columns: ["company_id", "work_order_id"]
            isOneToOne: false
            referencedRelation: "work_orders"
            referencedColumns: ["company_id", "id"]
          },
        ]
      }
      order_signatures: {
        Row: {
          company_id: string
          no_signature_reason: string | null
          recorded_at: string
          recorded_by: string
          signer_name: string | null
          storage_path: string | null
          work_order_id: string
        }
        ComputedFields: never
        Insert: {
          company_id: string
          no_signature_reason?: string | null
          recorded_at?: string
          recorded_by: string
          signer_name?: string | null
          storage_path?: string | null
          work_order_id: string
        }
        Update: {
          company_id?: string
          no_signature_reason?: string | null
          recorded_at?: string
          recorded_by?: string
          signer_name?: string | null
          storage_path?: string | null
          work_order_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "order_signatures_company_id_recorded_by_fkey"
            columns: ["company_id", "recorded_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["company_id", "id"]
          },
          {
            foreignKeyName: "order_signatures_company_id_recorded_by_fkey"
            columns: ["company_id", "recorded_by"]
            isOneToOne: false
            referencedRelation: "technician_availability"
            referencedColumns: ["company_id", "technician_id"]
          },
          {
            foreignKeyName: "order_signatures_company_id_work_order_id_fkey"
            columns: ["company_id", "work_order_id"]
            isOneToOne: false
            referencedRelation: "work_orders"
            referencedColumns: ["company_id", "id"]
          },
        ]
      }
      order_technicians: {
        Row: {
          assigned_at: string
          comment: string | null
          comment_updated_at: string | null
          company_id: string
          confirmation: Database["public"]["Enums"]["confirmation_state"]
          confirmed_at: string | null
          finished_at: string | null
          finished_by: string | null
          started_at: string | null
          started_by: string | null
          technician_id: string
          work_order_id: string
          work_seconds: number | null
          work_state: Database["public"]["Enums"]["work_state"]
        }
        ComputedFields: never
        Insert: {
          assigned_at?: string
          comment?: string | null
          comment_updated_at?: string | null
          company_id: string
          confirmation?: Database["public"]["Enums"]["confirmation_state"]
          confirmed_at?: string | null
          finished_at?: string | null
          finished_by?: string | null
          started_at?: string | null
          started_by?: string | null
          technician_id: string
          work_order_id: string
          work_seconds?: number | null
          work_state?: Database["public"]["Enums"]["work_state"]
        }
        Update: {
          assigned_at?: string
          comment?: string | null
          comment_updated_at?: string | null
          company_id?: string
          confirmation?: Database["public"]["Enums"]["confirmation_state"]
          confirmed_at?: string | null
          finished_at?: string | null
          finished_by?: string | null
          started_at?: string | null
          started_by?: string | null
          technician_id?: string
          work_order_id?: string
          work_seconds?: number | null
          work_state?: Database["public"]["Enums"]["work_state"]
        }
        Relationships: [
          {
            foreignKeyName: "order_technicians_company_id_finished_by_fkey"
            columns: ["company_id", "finished_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["company_id", "id"]
          },
          {
            foreignKeyName: "order_technicians_company_id_finished_by_fkey"
            columns: ["company_id", "finished_by"]
            isOneToOne: false
            referencedRelation: "technician_availability"
            referencedColumns: ["company_id", "technician_id"]
          },
          {
            foreignKeyName: "order_technicians_company_id_started_by_fkey"
            columns: ["company_id", "started_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["company_id", "id"]
          },
          {
            foreignKeyName: "order_technicians_company_id_started_by_fkey"
            columns: ["company_id", "started_by"]
            isOneToOne: false
            referencedRelation: "technician_availability"
            referencedColumns: ["company_id", "technician_id"]
          },
          {
            foreignKeyName: "order_technicians_company_id_technician_id_fkey"
            columns: ["company_id", "technician_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["company_id", "id"]
          },
          {
            foreignKeyName: "order_technicians_company_id_technician_id_fkey"
            columns: ["company_id", "technician_id"]
            isOneToOne: false
            referencedRelation: "technician_availability"
            referencedColumns: ["company_id", "technician_id"]
          },
          {
            foreignKeyName: "order_technicians_company_id_work_order_id_fkey"
            columns: ["company_id", "work_order_id"]
            isOneToOne: false
            referencedRelation: "work_orders"
            referencedColumns: ["company_id", "id"]
          },
        ]
      }
      profiles: {
        Row: {
          company_id: string | null
          created_at: string
          deactivated_at: string | null
          email: string
          full_name: string
          id: string
          must_change_password: boolean
          phone: string | null
          role: Database["public"]["Enums"]["app_role"]
          specializations: string[] | null
        }
        ComputedFields: never
        Insert: {
          company_id?: string | null
          created_at?: string
          deactivated_at?: string | null
          email: string
          full_name: string
          id: string
          must_change_password?: boolean
          phone?: string | null
          role: Database["public"]["Enums"]["app_role"]
          specializations?: string[] | null
        }
        Update: {
          company_id?: string | null
          created_at?: string
          deactivated_at?: string | null
          email?: string
          full_name?: string
          id?: string
          must_change_password?: boolean
          phone?: string | null
          role?: Database["public"]["Enums"]["app_role"]
          specializations?: string[] | null
        }
        Relationships: [
          {
            foreignKeyName: "profiles_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      push_tokens: {
        Row: {
          created_at: string
          expo_push_token: string
          last_seen_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          expo_push_token: string
          last_seen_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          expo_push_token?: string
          last_seen_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "push_tokens_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "push_tokens_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "technician_availability"
            referencedColumns: ["technician_id"]
          },
        ]
      }
      technician_breaks: {
        Row: {
          company_id: string
          ended_at: string | null
          id: string
          started_at: string
          technician_id: string
          work_order_id: string | null
        }
        ComputedFields: never
        Insert: {
          company_id: string
          ended_at?: string | null
          id?: string
          started_at?: string
          technician_id: string
          work_order_id?: string | null
        }
        Update: {
          company_id?: string
          ended_at?: string | null
          id?: string
          started_at?: string
          technician_id?: string
          work_order_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "technician_breaks_company_id_technician_id_fkey"
            columns: ["company_id", "technician_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["company_id", "id"]
          },
          {
            foreignKeyName: "technician_breaks_company_id_technician_id_fkey"
            columns: ["company_id", "technician_id"]
            isOneToOne: false
            referencedRelation: "technician_availability"
            referencedColumns: ["company_id", "technician_id"]
          },
          {
            foreignKeyName: "technician_breaks_company_id_work_order_id_fkey"
            columns: ["company_id", "work_order_id"]
            isOneToOne: false
            referencedRelation: "work_orders"
            referencedColumns: ["company_id", "id"]
          },
        ]
      }
      work_orders: {
        Row: {
          cancelled_at: string | null
          cancelled_by: string | null
          category: Database["public"]["Enums"]["order_category"]
          client_address: string
          client_name: string
          company_id: string
          completed_at: string | null
          contact_number: string
          corrections_until: string | null
          created_at: string
          created_by: string
          description: string | null
          duration_seconds: number | null
          estimated_minutes: number | null
          finished_at: string | null
          geocode_status: Database["public"]["Enums"]["geocode_status"]
          geocoded_at: string | null
          id: string
          job_title: string
          latitude: number | null
          longitude: number | null
          order_code: string | null
          order_number: number
          priority: Database["public"]["Enums"]["order_priority"]
          scheduled_end: string
          scheduled_start: string
          started_at: string | null
          status: Database["public"]["Enums"]["order_status"]
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          cancelled_at?: string | null
          cancelled_by?: string | null
          category: Database["public"]["Enums"]["order_category"]
          client_address: string
          client_name: string
          company_id: string
          completed_at?: string | null
          contact_number: string
          corrections_until?: string | null
          created_at?: string
          created_by: string
          description?: string | null
          duration_seconds?: never
          estimated_minutes?: never
          finished_at?: string | null
          geocode_status?: Database["public"]["Enums"]["geocode_status"]
          geocoded_at?: string | null
          id?: string
          job_title: string
          latitude?: number | null
          longitude?: number | null
          order_code?: never
          order_number: number
          priority: Database["public"]["Enums"]["order_priority"]
          scheduled_end: string
          scheduled_start: string
          started_at?: string | null
          status?: Database["public"]["Enums"]["order_status"]
          updated_at?: string
        }
        Update: {
          cancelled_at?: string | null
          cancelled_by?: string | null
          category?: Database["public"]["Enums"]["order_category"]
          client_address?: string
          client_name?: string
          company_id?: string
          completed_at?: string | null
          contact_number?: string
          corrections_until?: string | null
          created_at?: string
          created_by?: string
          description?: string | null
          duration_seconds?: never
          estimated_minutes?: never
          finished_at?: string | null
          geocode_status?: Database["public"]["Enums"]["geocode_status"]
          geocoded_at?: string | null
          id?: string
          job_title?: string
          latitude?: number | null
          longitude?: number | null
          order_code?: never
          order_number?: number
          priority?: Database["public"]["Enums"]["order_priority"]
          scheduled_end?: string
          scheduled_start?: string
          started_at?: string | null
          status?: Database["public"]["Enums"]["order_status"]
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "work_orders_company_id_cancelled_by_fkey"
            columns: ["company_id", "cancelled_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["company_id", "id"]
          },
          {
            foreignKeyName: "work_orders_company_id_cancelled_by_fkey"
            columns: ["company_id", "cancelled_by"]
            isOneToOne: false
            referencedRelation: "technician_availability"
            referencedColumns: ["company_id", "technician_id"]
          },
          {
            foreignKeyName: "work_orders_company_id_created_by_fkey"
            columns: ["company_id", "created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["company_id", "id"]
          },
          {
            foreignKeyName: "work_orders_company_id_created_by_fkey"
            columns: ["company_id", "created_by"]
            isOneToOne: false
            referencedRelation: "technician_availability"
            referencedColumns: ["company_id", "technician_id"]
          },
          {
            foreignKeyName: "work_orders_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      technician_availability: {
        Row: {
          availability: Database["public"]["Enums"]["availability_state"] | null
          company_id: string | null
          full_name: string | null
          technician_id: string | null
        }
        ComputedFields: never
        Insert: {
          availability?: never
          company_id?: string | null
          full_name?: string | null
          technician_id?: string | null
        }
        Update: {
          availability?: never
          company_id?: string | null
          full_name?: string | null
          technician_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "profiles_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Functions: {
      accept_order: { Args: { p_order_id: string }; Returns: undefined }
      account_assert_can_create: {
        Args: {
          p_actor_id: string
          p_company_id: string
          p_count?: number
          p_role: Database["public"]["Enums"]["app_role"]
        }
        Returns: undefined
      }
      account_assert_manageable: {
        Args: { p_actor_id: string; p_target_id: string }
        Returns: undefined
      }
      account_create_profile: {
        Args: {
          p_actor_id: string
          p_company_id: string
          p_email: string
          p_full_name: string
          p_phone?: string
          p_role: Database["public"]["Enums"]["app_role"]
          p_specializations?: string[]
          p_user_id: string
        }
        Returns: undefined
      }
      account_deactivate: {
        Args: { p_actor_id: string; p_target_id: string }
        Returns: undefined
      }
      account_log_password_changed: {
        Args: { p_actor_id: string }
        Returns: undefined
      }
      account_mark_password_temporary: {
        Args: { p_actor_id: string; p_target_id: string }
        Returns: undefined
      }
      add_order_photo: {
        Args: { p_order_id: string; p_storage_path: string }
        Returns: string
      }
      cancel_work_order: { Args: { p_order_id: string }; Returns: undefined }
      company_create: {
        Args: {
          p_actor_id: string
          p_address: string
          p_city: string
          p_country_code: string
          p_email: string
          p_industry: string
          p_managers?: Json
          p_name: string
          p_phone: string
          p_work_end?: string
          p_work_start?: string
          p_working_days?: number[]
        }
        Returns: string
      }
      company_delete: {
        Args: {
          p_actor_id: string
          p_company_id: string
          p_confirm_name: string
        }
        Returns: undefined
      }
      company_prepare_deletion: {
        Args: {
          p_actor_id: string
          p_company_id: string
          p_confirm_name: string
        }
        Returns: string[]
      }
      create_work_order: {
        Args: {
          p_category: Database["public"]["Enums"]["order_category"]
          p_checklist?: string[]
          p_client_address: string
          p_client_name: string
          p_contact_number: string
          p_description: string
          p_estimated_minutes: number
          p_job_title: string
          p_priority: Database["public"]["Enums"]["order_priority"]
          p_scheduled_start: string
          p_technician_ids?: string[]
        }
        Returns: string
      }
      decide_decline_request: {
        Args: { p_approve: boolean; p_request_id: string }
        Returns: undefined
      }
      end_break: { Args: Record<PropertyKey, never>; Returns: undefined }
      finish_work: {
        Args: { p_order_id: string }
        Returns: Database["public"]["Enums"]["order_status"]
      }
      finish_work_on_behalf: {
        Args: {
          p_finished_at: string
          p_no_signature_reason?: string
          p_order_id: string
          p_started_at?: string
          p_technician_id: string
        }
        Returns: Database["public"]["Enums"]["order_status"]
      }
      get_admin_companies: {
        Args: {
          p_company_id?: string
          p_has_manager?: boolean
          p_search?: string
        }
        Returns: {
          address: string
          city: string
          company_code: string
          country_code: string
          created_at: string
          email: string
          id: string
          industry: string
          manager_count: number
          manager_names: string[]
          name: string
          phone: string
          technician_count: number
          work_end: string
          work_start: string
          working_days: number[]
        }[]
      }
      get_admin_overview: {
        Args: Record<PropertyKey, never>
        Returns: {
          company_count: number
          manager_count: number
          technician_count: number
        }[]
      }
      get_calendar_entries: {
        Args: { p_from: string; p_to: string }
        Returns: {
          category: Database["public"]["Enums"]["order_category"]
          client_address: string
          client_name: string
          confirmation: Database["public"]["Enums"]["confirmation_state"]
          entered_by_manager: boolean
          estimated_minutes: number
          finished_at: string
          id: string
          job_title: string
          order_code: string
          priority: Database["public"]["Enums"]["order_priority"]
          scheduled_end: string
          scheduled_start: string
          started_at: string
          status: Database["public"]["Enums"]["order_status"]
          technician_id: string
          work_state: Database["public"]["Enums"]["work_state"]
        }[]
      }
      get_manager_daily_completed: {
        Args: { p_from: string; p_to: string }
        Returns: {
          average_duration_seconds: number
          completed_orders: number
          day: string
        }[]
      }
      get_manager_dashboard: {
        Args: { p_from: string; p_to: string }
        Returns: {
          active: number
          average_duration_seconds: number
          completed: number
          urgent_open: number
        }[]
      }
      get_my_statistics: {
        Args: { p_from: string; p_to: string }
        Returns: {
          average_work_seconds: number
          completed_orders: number
          work_seconds: number
        }[]
      }
      get_my_weekly_completed: {
        Args: { p_weeks?: number }
        Returns: {
          completed_orders: number
          week_start: string
        }[]
      }
      get_order_team: {
        Args: { p_order_id: string }
        Returns: {
          full_name: string
          technician_id: string
        }[]
      }
      get_schedule_conflicts: {
        Args: {
          p_end: string
          p_exclude_order_id?: string
          p_start: string
          p_technician_ids: string[]
        }
        Returns: {
          job_title: string
          order_code: string
          scheduled_end: string
          scheduled_start: string
          technician_id: string
          work_order_id: string
        }[]
      }
      get_team_technicians: {
        Args: {
          p_availability?: Database["public"]["Enums"]["availability_state"]
          p_day_from: string
          p_day_to: string
          p_limit?: number
          p_offset?: number
          p_search?: string
          p_specialization?: string
        }
        Returns: {
          availability: Database["public"]["Enums"]["availability_state"]
          email: string
          full_name: string
          id: string
          phone: string
          specializations: string[]
          today_in_progress: number
          today_orders: number
          total_count: number
        }[]
      }
      get_technician_daily_activity: {
        Args: { p_from: string; p_technician_id: string; p_to: string }
        Returns: {
          completed_orders: number
          day: string
          work_seconds: number
        }[]
      }
      get_technician_orders: {
        Args: {
          p_category?: Database["public"]["Enums"]["order_category"]
          p_from?: string
          p_limit?: number
          p_offset?: number
          p_priority?: Database["public"]["Enums"]["order_priority"]
          p_search?: string
          p_sort?: string
          p_status?: Database["public"]["Enums"]["order_status"]
          p_technician_id: string
          p_to?: string
        }
        Returns: {
          assigned_at: string
          category: Database["public"]["Enums"]["order_category"]
          client_name: string
          confirmation: Database["public"]["Enums"]["confirmation_state"]
          estimated_minutes: number
          id: string
          job_title: string
          order_code: string
          priority: Database["public"]["Enums"]["order_priority"]
          scheduled_end: string
          scheduled_start: string
          status: Database["public"]["Enums"]["order_status"]
          total_count: number
          work_state: Database["public"]["Enums"]["work_state"]
        }[]
      }
      get_technician_stats: {
        Args: {
          p_day_from: string
          p_day_to: string
          p_month_from: string
          p_month_to: string
          p_technician_id: string
        }
        Returns: {
          month_average_work_seconds: number
          month_completed: number
          month_work_seconds: number
          today_in_progress: number
          today_orders: number
        }[]
      }
      get_technician_workload: {
        Args: { p_from: string; p_to: string }
        Returns: {
          order_count: number
          scheduled_minutes: number
          technician_id: string
        }[]
      }
      get_work_order_counts: {
        Args: {
          p_finished_from?: string
          p_finished_to?: string
          p_from?: string
          p_priority?: Database["public"]["Enums"]["order_priority"]
          p_search?: string
          p_to?: string
        }
        Returns: {
          order_count: number
          status: Database["public"]["Enums"]["order_status"]
        }[]
      }
      get_work_orders: {
        Args: {
          p_finished_from?: string
          p_finished_to?: string
          p_from?: string
          p_limit?: number
          p_offset?: number
          p_priority?: Database["public"]["Enums"]["order_priority"]
          p_search?: string
          p_sort?: string
          p_statuses?: Database["public"]["Enums"]["order_status"][]
          p_to?: string
        }
        Returns: {
          category: Database["public"]["Enums"]["order_category"]
          client_address: string
          client_name: string
          estimated_minutes: number
          id: string
          job_title: string
          order_code: string
          priority: Database["public"]["Enums"]["order_priority"]
          scheduled_end: string
          scheduled_start: string
          status: Database["public"]["Enums"]["order_status"]
          technician_names: string[]
          total_count: number
        }[]
      }
      mark_notifications_read: {
        Args: { p_notification_ids?: string[] }
        Returns: undefined
      }
      record_no_signature: {
        Args: { p_order_id: string; p_reason: string }
        Returns: string
      }
      record_signature: {
        Args: {
          p_order_id: string
          p_signer_name: string
          p_storage_path: string
        }
        Returns: string
      }
      remove_order_photo: { Args: { p_photo_id: string }; Returns: string }
      request_decline: {
        Args: { p_order_id: string; p_reason: string }
        Returns: undefined
      }
      schedule_work_order: {
        Args: {
          p_estimated_minutes: number
          p_order_id: string
          p_scheduled_start: string
          p_technician_ids: string[]
        }
        Returns: undefined
      }
      set_checklist_item: {
        Args: { p_done: boolean; p_item_id: string }
        Returns: undefined
      }
      set_checklist_items: {
        Args: { p_items: Json; p_order_id: string }
        Returns: undefined
      }
      set_my_comment: {
        Args: { p_comment: string; p_order_id: string }
        Returns: undefined
      }
      set_order_technicians: {
        Args: { p_order_id: string; p_technician_ids: string[] }
        Returns: undefined
      }
      start_break: { Args: Record<PropertyKey, never>; Returns: string }
      start_work: { Args: { p_order_id: string }; Returns: undefined }
      update_company: {
        Args: {
          p_address: string
          p_city: string
          p_company_id: string
          p_country_code: string
          p_email: string
          p_industry: string
          p_name: string
          p_phone: string
          p_work_end?: string
          p_work_start?: string
          p_working_days?: number[]
        }
        Returns: string[]
      }
      update_work_order: {
        Args: {
          p_category: Database["public"]["Enums"]["order_category"]
          p_client_address: string
          p_client_name: string
          p_contact_number: string
          p_description: string
          p_estimated_minutes: number
          p_job_title: string
          p_order_id: string
          p_priority: Database["public"]["Enums"]["order_priority"]
          p_scheduled_start: string
        }
        Returns: undefined
      }
    }
    Enums: {
      activity_action:
        | "company_created"
        | "company_updated"
        | "user_created"
        | "user_deactivated"
        | "password_reset"
        | "password_changed"
        | "signed_in"
        | "company_deleted"
      app_role: "system_admin" | "manager" | "technician"
      availability_state: "on_site" | "on_break" | "available"
      confirmation_state: "pending" | "accepted" | "decline_requested"
      decline_status: "pending" | "approved" | "rejected"
      geocode_status: "pending" | "found" | "not_found"
      notification_type:
        | "order_assigned"
        | "order_edited"
        | "order_cancelled"
        | "decline_requested"
        | "decline_approved"
        | "decline_rejected"
        | "order_completed"
      order_category:
        | "service"
        | "installation"
        | "breakdown"
        | "inspection"
        | "administration"
      order_priority: "urgent" | "high" | "normal" | "low"
      order_status:
        | "new"
        | "waiting"
        | "scheduled"
        | "in_progress"
        | "completed"
        | "cancelled"
      work_state: "not_started" | "working" | "on_break" | "finished"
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
      activity_action: [
        "company_created",
        "company_updated",
        "user_created",
        "user_deactivated",
        "password_reset",
        "password_changed",
        "signed_in",
        "company_deleted",
      ],
      app_role: ["system_admin", "manager", "technician"],
      availability_state: ["on_site", "on_break", "available"],
      confirmation_state: ["pending", "accepted", "decline_requested"],
      decline_status: ["pending", "approved", "rejected"],
      geocode_status: ["pending", "found", "not_found"],
      notification_type: [
        "order_assigned",
        "order_edited",
        "order_cancelled",
        "decline_requested",
        "decline_approved",
        "decline_rejected",
        "order_completed",
      ],
      order_category: [
        "service",
        "installation",
        "breakdown",
        "inspection",
        "administration",
      ],
      order_priority: ["urgent", "high", "normal", "low"],
      order_status: [
        "new",
        "waiting",
        "scheduled",
        "in_progress",
        "completed",
        "cancelled",
      ],
      work_state: ["not_started", "working", "on_break", "finished"],
    },
  },
} as const
