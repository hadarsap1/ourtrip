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
    PostgrestVersion: "14.5"
  }
  public: {
    Tables: {
      albums: {
        Row: {
          created_at: string
          created_by: string
          id: string
          name: string
          shared_with_guests: boolean
          trip_id: string
        }
        Insert: {
          created_at?: string
          created_by: string
          id?: string
          name: string
          shared_with_guests?: boolean
          trip_id: string
        }
        Update: {
          created_at?: string
          created_by?: string
          id?: string
          name?: string
          shared_with_guests?: boolean
          trip_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "albums_trip_id_fkey"
            columns: ["trip_id"]
            isOneToOne: false
            referencedRelation: "trips"
            referencedColumns: ["id"]
          },
        ]
      }
      booking_files: {
        Row: {
          booking_id: string
          created_at: string
          file_name: string
          file_path: string
          id: string
          mime_type: string | null
          size_bytes: number | null
          sort_order: number
        }
        Insert: {
          booking_id: string
          created_at?: string
          file_name: string
          file_path: string
          id?: string
          mime_type?: string | null
          size_bytes?: number | null
          sort_order?: number
        }
        Update: {
          booking_id?: string
          created_at?: string
          file_name?: string
          file_path?: string
          id?: string
          mime_type?: string | null
          size_bytes?: number | null
          sort_order?: number
        }
        Relationships: [
          {
            foreignKeyName: "booking_files_booking_id_fkey"
            columns: ["booking_id"]
            isOneToOne: false
            referencedRelation: "bookings"
            referencedColumns: ["id"]
          },
        ]
      }
      bookings: {
        Row: {
          confirmation_code: string | null
          cost: number | null
          currency: string | null
          details: Json
          end_date: string | null
          file_path: string | null
          id: string
          link_url: string | null
          notes: string | null
          start_date: string | null
          status: Database["public"]["Enums"]["booking_status"]
          title: string
          trip_id: string
          type: Database["public"]["Enums"]["booking_type"]
          updated_at: string
        }
        Insert: {
          confirmation_code?: string | null
          cost?: number | null
          currency?: string | null
          details?: Json
          end_date?: string | null
          file_path?: string | null
          id?: string
          link_url?: string | null
          notes?: string | null
          start_date?: string | null
          status?: Database["public"]["Enums"]["booking_status"]
          title: string
          trip_id: string
          type: Database["public"]["Enums"]["booking_type"]
          updated_at?: string
        }
        Update: {
          confirmation_code?: string | null
          cost?: number | null
          currency?: string | null
          details?: Json
          end_date?: string | null
          file_path?: string | null
          id?: string
          link_url?: string | null
          notes?: string | null
          start_date?: string | null
          status?: Database["public"]["Enums"]["booking_status"]
          title?: string
          trip_id?: string
          type?: Database["public"]["Enums"]["booking_type"]
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "bookings_trip_id_fkey"
            columns: ["trip_id"]
            isOneToOne: false
            referencedRelation: "trips"
            referencedColumns: ["id"]
          },
        ]
      }
      budget_categories: {
        Row: {
          id: string
          key: string
          label_he: string
          planned_amount: number
          trip_id: string
          updated_at: string
        }
        Insert: {
          id?: string
          key: string
          label_he: string
          planned_amount?: number
          trip_id: string
          updated_at?: string
        }
        Update: {
          id?: string
          key?: string
          label_he?: string
          planned_amount?: number
          trip_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "budget_categories_trip_id_fkey"
            columns: ["trip_id"]
            isOneToOne: false
            referencedRelation: "trips"
            referencedColumns: ["id"]
          },
        ]
      }
      cash_adjustments: {
        Row: {
          balance: number
          created_at: string
          created_by: string | null
          currency: string
          delta: number
          id: string
          trip_id: string
        }
        Insert: {
          balance: number
          created_at?: string
          created_by?: string | null
          currency: string
          delta: number
          id?: string
          trip_id: string
        }
        Update: {
          balance?: number
          created_at?: string
          created_by?: string | null
          currency?: string
          delta?: number
          id?: string
          trip_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "cash_adjustments_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "members"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cash_adjustments_trip_id_fkey"
            columns: ["trip_id"]
            isOneToOne: false
            referencedRelation: "trips"
            referencedColumns: ["id"]
          },
        ]
      }
      checklist_items: {
        Row: {
          assigned_to: string | null
          checked: boolean
          checklist_id: string
          id: string
          label: string
          sort_order: number
          updated_at: string
        }
        Insert: {
          assigned_to?: string | null
          checked?: boolean
          checklist_id: string
          id?: string
          label: string
          sort_order?: number
          updated_at?: string
        }
        Update: {
          assigned_to?: string | null
          checked?: boolean
          checklist_id?: string
          id?: string
          label?: string
          sort_order?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "checklist_items_assigned_to_fkey"
            columns: ["assigned_to"]
            isOneToOne: false
            referencedRelation: "members"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "checklist_items_checklist_id_fkey"
            columns: ["checklist_id"]
            isOneToOne: false
            referencedRelation: "checklists"
            referencedColumns: ["id"]
          },
        ]
      }
      checklists: {
        Row: {
          id: string
          is_template: boolean
          source_template_id: string | null
          title: string
          trip_id: string
          updated_at: string
        }
        Insert: {
          id?: string
          is_template?: boolean
          source_template_id?: string | null
          title: string
          trip_id: string
          updated_at?: string
        }
        Update: {
          id?: string
          is_template?: boolean
          source_template_id?: string | null
          title?: string
          trip_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "checklists_source_template_id_fkey"
            columns: ["source_template_id"]
            isOneToOne: false
            referencedRelation: "checklists"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "checklists_trip_id_fkey"
            columns: ["trip_id"]
            isOneToOne: false
            referencedRelation: "trips"
            referencedColumns: ["id"]
          },
        ]
      }
      comments: {
        Row: {
          author_id: string
          body: string
          created_at: string
          episode_id: string | null
          photo_id: string | null
          id: string
          post_id: string | null
          reply_to: string | null
          shown_by: string | null
          shown_to_kids_at: string | null
          trip_id: string
        }
        Insert: {
          author_id: string
          body: string
          created_at?: string
          episode_id?: string | null
          photo_id?: string | null
          id?: string
          post_id?: string | null
          reply_to?: string | null
          shown_by?: string | null
          shown_to_kids_at?: string | null
          trip_id: string
        }
        Update: {
          author_id?: string
          body?: string
          created_at?: string
          episode_id?: string | null
          photo_id?: string | null
          id?: string
          post_id?: string | null
          reply_to?: string | null
          shown_by?: string | null
          shown_to_kids_at?: string | null
          trip_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "comments_author_id_fkey"
            columns: ["author_id"]
            isOneToOne: false
            referencedRelation: "members"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "comments_photo_id_fkey"
            columns: ["photo_id"]
            isOneToOne: false
            referencedRelation: "photos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "comments_episode_id_fkey"
            columns: ["episode_id"]
            isOneToOne: false
            referencedRelation: "episodes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "comments_post_id_fkey"
            columns: ["post_id"]
            isOneToOne: false
            referencedRelation: "posts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "comments_reply_to_fkey"
            columns: ["reply_to"]
            isOneToOne: false
            referencedRelation: "comments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "comments_shown_by_fkey"
            columns: ["shown_by"]
            isOneToOne: false
            referencedRelation: "members"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "comments_trip_id_fkey"
            columns: ["trip_id"]
            isOneToOne: false
            referencedRelation: "trips"
            referencedColumns: ["id"]
          },
        ]
      }
      content_views: {
        Row: {
          episode_id: string | null
          first_viewed_at: string
          heard_seconds: number
          id: string
          last_viewed_at: string
          member_id: string
          photo_id: string | null
          post_id: string | null
          trip_id: string
        }
        Insert: {
          episode_id?: string | null
          first_viewed_at?: string
          heard_seconds?: number
          id?: string
          last_viewed_at?: string
          member_id: string
          photo_id?: string | null
          post_id?: string | null
          trip_id: string
        }
        Update: {
          episode_id?: string | null
          first_viewed_at?: string
          heard_seconds?: number
          id?: string
          last_viewed_at?: string
          member_id?: string
          photo_id?: string | null
          post_id?: string | null
          trip_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "content_views_episode_id_fkey"
            columns: ["episode_id"]
            isOneToOne: false
            referencedRelation: "episodes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "content_views_member_id_fkey"
            columns: ["member_id"]
            isOneToOne: false
            referencedRelation: "members"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "content_views_photo_id_fkey"
            columns: ["photo_id"]
            isOneToOne: false
            referencedRelation: "photos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "content_views_post_id_fkey"
            columns: ["post_id"]
            isOneToOne: false
            referencedRelation: "posts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "content_views_trip_id_fkey"
            columns: ["trip_id"]
            isOneToOne: false
            referencedRelation: "trips"
            referencedColumns: ["id"]
          },
        ]
      }
      country_profiles: {
        Row: {
          capital: string | null
          country_code: string
          currency: string | null
          flag_meaning: string | null
          id: string
          language: string | null
          national_symbol: string | null
          population: string | null
          size_vs_israel: string | null
          source: string
          trip_id: string
          updated_at: string
          updated_by: string | null
        }
        Insert: {
          capital?: string | null
          country_code: string
          currency?: string | null
          flag_meaning?: string | null
          id?: string
          language?: string | null
          national_symbol?: string | null
          population?: string | null
          size_vs_israel?: string | null
          source?: string
          trip_id: string
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          capital?: string | null
          country_code?: string
          currency?: string | null
          flag_meaning?: string | null
          id?: string
          language?: string | null
          national_symbol?: string | null
          population?: string | null
          size_vs_israel?: string | null
          source?: string
          trip_id?: string
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "country_profiles_trip_id_fkey"
            columns: ["trip_id"]
            isOneToOne: false
            referencedRelation: "trips"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "country_profiles_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "members"
            referencedColumns: ["id"]
          },
        ]
      }
      destination_facts: {
        Row: {
          country_code: string
          created_at: string
          created_by: string | null
          emoji: string | null
          fact: string
          id: string
          location_name: string
          sort_order: number
          source: string
          trip_id: string
        }
        Insert: {
          country_code: string
          created_at?: string
          created_by?: string | null
          emoji?: string | null
          fact: string
          id?: string
          location_name: string
          sort_order?: number
          source?: string
          trip_id: string
        }
        Update: {
          country_code?: string
          created_at?: string
          created_by?: string | null
          emoji?: string | null
          fact?: string
          id?: string
          location_name?: string
          sort_order?: number
          source?: string
          trip_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "destination_facts_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "members"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "destination_facts_trip_id_fkey"
            columns: ["trip_id"]
            isOneToOne: false
            referencedRelation: "trips"
            referencedColumns: ["id"]
          },
        ]
      }
      document_passkeys: {
        Row: {
          created_at: string
          created_by: string | null
          credential_id: string
          id: string
          label: string
          last_used_at: string | null
          trip_id: string
          wrapped_key_ct: string
          wrapped_key_iv: string
        }
        Insert: {
          created_at?: string
          created_by?: string | null
          credential_id: string
          id?: string
          label: string
          last_used_at?: string | null
          trip_id: string
          wrapped_key_ct: string
          wrapped_key_iv: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          credential_id?: string
          id?: string
          label?: string
          last_used_at?: string | null
          trip_id?: string
          wrapped_key_ct?: string
          wrapped_key_iv?: string
        }
        Relationships: [
          {
            foreignKeyName: "document_passkeys_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "members"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "document_passkeys_trip_id_fkey"
            columns: ["trip_id"]
            isOneToOne: false
            referencedRelation: "trips"
            referencedColumns: ["id"]
          },
        ]
      }
      document_pin: {
        Row: {
          created_at: string
          iterations: number
          prf_salt: string | null
          salt: string
          trip_id: string
          updated_at: string
          verifier_ct: string
          verifier_iv: string
        }
        Insert: {
          created_at?: string
          iterations?: number
          prf_salt?: string | null
          salt: string
          trip_id: string
          updated_at?: string
          verifier_ct: string
          verifier_iv: string
        }
        Update: {
          created_at?: string
          iterations?: number
          prf_salt?: string | null
          salt?: string
          trip_id?: string
          updated_at?: string
          verifier_ct?: string
          verifier_iv?: string
        }
        Relationships: [
          {
            foreignKeyName: "document_pin_trip_id_fkey"
            columns: ["trip_id"]
            isOneToOne: true
            referencedRelation: "trips"
            referencedColumns: ["id"]
          },
        ]
      }
      documents: {
        Row: {
          created_at: string
          enc_mime: string | null
          expires_at: string | null
          file_path: string
          id: string
          notes: string | null
          pin_protected: boolean
          tag: string
          title: string
          trip_id: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          enc_mime?: string | null
          expires_at?: string | null
          file_path: string
          id?: string
          notes?: string | null
          pin_protected?: boolean
          tag: string
          title: string
          trip_id: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          enc_mime?: string | null
          expires_at?: string | null
          file_path?: string
          id?: string
          notes?: string | null
          pin_protected?: boolean
          tag?: string
          title?: string
          trip_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "documents_trip_id_fkey"
            columns: ["trip_id"]
            isOneToOne: false
            referencedRelation: "trips"
            referencedColumns: ["id"]
          },
        ]
      }
      emergency_info: {
        Row: {
          content: Json
          country_code: string
          trip_id: string
          updated_at: string
        }
        Insert: {
          content?: Json
          country_code: string
          trip_id: string
          updated_at?: string
        }
        Update: {
          content?: Json
          country_code?: string
          trip_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "emergency_info_trip_id_fkey"
            columns: ["trip_id"]
            isOneToOne: false
            referencedRelation: "trips"
            referencedColumns: ["id"]
          },
        ]
      }
      episodes: {
        Row: {
          approved_by: string | null
          country_code: string | null
          cover_photo_id: string | null
          created_at: string
          day_id: string | null
          description: string | null
          duration_seconds: number | null
          file_path: string
          id: string
          mime_type: string
          narrators: string[]
          recorded_by: string
          shared_with_guests: boolean
          status: Database["public"]["Enums"]["photo_status"]
          title: string
          trip_id: string
          updated_at: string
        }
        Insert: {
          approved_by?: string | null
          country_code?: string | null
          cover_photo_id?: string | null
          created_at?: string
          day_id?: string | null
          description?: string | null
          duration_seconds?: number | null
          file_path: string
          id?: string
          mime_type?: string
          narrators?: string[]
          recorded_by: string
          shared_with_guests?: boolean
          status?: Database["public"]["Enums"]["photo_status"]
          title: string
          trip_id: string
          updated_at?: string
        }
        Update: {
          approved_by?: string | null
          country_code?: string | null
          cover_photo_id?: string | null
          created_at?: string
          day_id?: string | null
          description?: string | null
          duration_seconds?: number | null
          file_path?: string
          id?: string
          mime_type?: string
          narrators?: string[]
          recorded_by?: string
          shared_with_guests?: boolean
          status?: Database["public"]["Enums"]["photo_status"]
          title?: string
          trip_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "episodes_approved_by_fkey"
            columns: ["approved_by"]
            isOneToOne: false
            referencedRelation: "members"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "episodes_cover_photo_id_fkey"
            columns: ["cover_photo_id"]
            isOneToOne: false
            referencedRelation: "photos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "episodes_day_id_fkey"
            columns: ["day_id"]
            isOneToOne: false
            referencedRelation: "itinerary_days"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "episodes_recorded_by_fkey"
            columns: ["recorded_by"]
            isOneToOne: false
            referencedRelation: "members"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "episodes_trip_id_fkey"
            columns: ["trip_id"]
            isOneToOne: false
            referencedRelation: "trips"
            referencedColumns: ["id"]
          },
        ]
      }
      expenses: {
        Row: {
          amount: number
          amount_ils: number
          booking_id: string | null
          category_id: string
          country_code: string | null
          created_at: string
          created_by: string
          currency: string
          description: string | null
          id: string
          is_cash_withdrawal: boolean
          paid_from_expense_id: string | null
          paid_in_cash: boolean
          spent_on: string
          trip_id: string
          updated_at: string
        }
        Insert: {
          amount: number
          amount_ils: number
          booking_id?: string | null
          category_id: string
          country_code?: string | null
          created_at?: string
          created_by: string
          currency: string
          description?: string | null
          id?: string
          is_cash_withdrawal?: boolean
          paid_from_expense_id?: string | null
          paid_in_cash?: boolean
          spent_on?: string
          trip_id: string
          updated_at?: string
        }
        Update: {
          amount?: number
          amount_ils?: number
          booking_id?: string | null
          category_id?: string
          country_code?: string | null
          created_at?: string
          created_by?: string
          currency?: string
          description?: string | null
          id?: string
          is_cash_withdrawal?: boolean
          paid_from_expense_id?: string | null
          paid_in_cash?: boolean
          spent_on?: string
          trip_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "expenses_booking_id_fkey"
            columns: ["booking_id"]
            isOneToOne: false
            referencedRelation: "bookings"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "expenses_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "budget_categories"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "expenses_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "members"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "expenses_paid_from_expense_id_fkey"
            columns: ["paid_from_expense_id"]
            isOneToOne: false
            referencedRelation: "expenses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "expenses_trip_id_fkey"
            columns: ["trip_id"]
            isOneToOne: false
            referencedRelation: "trips"
            referencedColumns: ["id"]
          },
        ]
      }
      expense_receipts: {
        Row: {
          created_at: string
          created_by: string | null
          expense_id: string
          file_path: string
          id: string
          mime_type: string | null
          size_bytes: number | null
          trip_id: string
        }
        Insert: {
          created_at?: string
          created_by?: string | null
          expense_id: string
          file_path: string
          id?: string
          mime_type?: string | null
          size_bytes?: number | null
          trip_id: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          expense_id?: string
          file_path?: string
          id?: string
          mime_type?: string | null
          size_bytes?: number | null
          trip_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "expense_receipts_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "members"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "expense_receipts_expense_id_fkey"
            columns: ["expense_id"]
            isOneToOne: false
            referencedRelation: "expenses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "expense_receipts_trip_id_fkey"
            columns: ["trip_id"]
            isOneToOne: false
            referencedRelation: "trips"
            referencedColumns: ["id"]
          },
        ]
      }
      feedback_pushes: {
        Row: {
          kind: string
          sent_at: string
          target_id: string
          trip_id: string
        }
        Insert: {
          kind: string
          sent_at?: string
          target_id: string
          trip_id: string
        }
        Update: {
          kind?: string
          sent_at?: string
          target_id?: string
          trip_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "feedback_pushes_trip_id_fkey"
            columns: ["trip_id"]
            isOneToOne: false
            referencedRelation: "trips"
            referencedColumns: ["id"]
          },
        ]
      }
      feedback_seen: {
        Row: {
          member_id: string
          seen_at: string
          target_id: string
        }
        Insert: {
          member_id: string
          seen_at?: string
          target_id: string
        }
        Update: {
          member_id?: string
          seen_at?: string
          target_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "feedback_seen_member_id_fkey"
            columns: ["member_id"]
            isOneToOne: false
            referencedRelation: "members"
            referencedColumns: ["id"]
          },
        ]
      }
      fx_rates: {
        Row: {
          currency: string
          day: string
          rate_to_ils: number
        }
        Insert: {
          currency: string
          day: string
          rate_to_ils: number
        }
        Update: {
          currency?: string
          day?: string
          rate_to_ils?: number
        }
        Relationships: []
      }
      google_photos: {
        Row: {
          area: string | null
          country: string | null
          created_at: string
          created_by: string | null
          file_path: string
          filename: string | null
          google_media_id: string
          height: number | null
          id: string
          map_pin_id: string | null
          shared_with_guests: boolean
          taken_at: string | null
          thumb_path: string | null
          trip_id: string
          updated_at: string
          width: number | null
        }
        Insert: {
          area?: string | null
          country?: string | null
          created_at?: string
          created_by?: string | null
          file_path: string
          filename?: string | null
          google_media_id: string
          height?: number | null
          id?: string
          map_pin_id?: string | null
          shared_with_guests?: boolean
          taken_at?: string | null
          thumb_path?: string | null
          trip_id: string
          updated_at?: string
          width?: number | null
        }
        Update: {
          area?: string | null
          country?: string | null
          created_at?: string
          created_by?: string | null
          file_path?: string
          filename?: string | null
          google_media_id?: string
          height?: number | null
          id?: string
          map_pin_id?: string | null
          shared_with_guests?: boolean
          taken_at?: string | null
          thumb_path?: string | null
          trip_id?: string
          updated_at?: string
          width?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "google_photos_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "members"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "google_photos_map_pin_id_fkey"
            columns: ["map_pin_id"]
            isOneToOne: false
            referencedRelation: "map_pins"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "google_photos_trip_id_fkey"
            columns: ["trip_id"]
            isOneToOne: false
            referencedRelation: "trips"
            referencedColumns: ["id"]
          },
        ]
      }
      guest_email_optins: {
        Row: {
          created_at: string
          last_sent_at: string
          member_id: string
          trip_id: string
          unsubscribe_token: string
        }
        Insert: {
          created_at?: string
          last_sent_at?: string
          member_id: string
          trip_id: string
          unsubscribe_token?: string
        }
        Update: {
          created_at?: string
          last_sent_at?: string
          member_id?: string
          trip_id?: string
          unsubscribe_token?: string
        }
        Relationships: [
          {
            foreignKeyName: "guest_email_optins_member_id_fkey"
            columns: ["member_id"]
            isOneToOne: true
            referencedRelation: "members"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "guest_email_optins_trip_id_fkey"
            columns: ["trip_id"]
            isOneToOne: false
            referencedRelation: "trips"
            referencedColumns: ["id"]
          },
        ]
      }
      guest_join_links: {
        Row: {
          created_at: string
          created_by: string
          open_token: string
          token: string
          trip_id: string
        }
        Insert: {
          created_at?: string
          created_by: string
          open_token?: string
          token?: string
          trip_id: string
        }
        Update: {
          created_at?: string
          created_by?: string
          open_token?: string
          token?: string
          trip_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "guest_join_links_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "members"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "guest_join_links_trip_id_fkey"
            columns: ["trip_id"]
            isOneToOne: true
            referencedRelation: "trips"
            referencedColumns: ["id"]
          },
        ]
      }
      guest_join_requests: {
        Row: {
          auth_user_id: string | null
          created_at: string
          decided_at: string | null
          decided_by: string | null
          display_name: string
          email: string
          id: string
          kid_names: string[]
          requested_at: string
          status: string
          trip_id: string
        }
        Insert: {
          auth_user_id?: string | null
          created_at?: string
          decided_at?: string | null
          decided_by?: string | null
          display_name: string
          email: string
          id?: string
          kid_names?: string[]
          requested_at?: string
          status?: string
          trip_id: string
        }
        Update: {
          auth_user_id?: string | null
          created_at?: string
          decided_at?: string | null
          decided_by?: string | null
          display_name?: string
          email?: string
          id?: string
          kid_names?: string[]
          requested_at?: string
          status?: string
          trip_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "guest_join_requests_decided_by_fkey"
            columns: ["decided_by"]
            isOneToOne: false
            referencedRelation: "members"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "guest_join_requests_trip_id_fkey"
            columns: ["trip_id"]
            isOneToOne: false
            referencedRelation: "trips"
            referencedColumns: ["id"]
          },
        ]
      }
      guest_update_pushes: {
        Row: {
          kind: string
          sent_at: string
          target_id: string
          trip_id: string
        }
        Insert: {
          kind?: string
          sent_at?: string
          target_id: string
          trip_id: string
        }
        Update: {
          kind?: string
          sent_at?: string
          target_id?: string
          trip_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "guest_update_pushes_trip_id_fkey"
            columns: ["trip_id"]
            isOneToOne: false
            referencedRelation: "trips"
            referencedColumns: ["id"]
          },
        ]
      }
      friend_links: {
        Row: {
          code_hash: string | null
          created_at: string
          created_by: string
          expires_at: string
          friend_name: string
          id: string
          kid_member_id: string
          labels: string[]
          member_id: string | null
          revoked_at: string | null
          trip_id: string
          used_at: string | null
          via_guest: boolean
        }
        Insert: {
          code_hash?: string | null
          created_at?: string
          created_by: string
          expires_at: string
          friend_name: string
          id?: string
          kid_member_id: string
          labels?: string[]
          member_id?: string | null
          revoked_at?: string | null
          trip_id: string
          used_at?: string | null
          via_guest?: boolean
        }
        Update: {
          code_hash?: string | null
          created_at?: string
          created_by?: string
          expires_at?: string
          friend_name?: string
          id?: string
          kid_member_id?: string
          labels?: string[]
          member_id?: string | null
          revoked_at?: string | null
          trip_id?: string
          used_at?: string | null
          via_guest?: boolean
        }
        Relationships: []
      }
      friend_messages: {
        Row: {
          body: string
          created_at: string
          id: string
          link_id: string
          sender_id: string
          trip_id: string
        }
        Insert: {
          body: string
          created_at?: string
          id?: string
          link_id: string
          sender_id: string
          trip_id: string
        }
        Update: {
          body?: string
          created_at?: string
          id?: string
          link_id?: string
          sender_id?: string
          trip_id?: string
        }
        Relationships: []
      }
      friend_push_settings: {
        Row: {
          parent_alert_minutes: number
          trip_id: string
          updated_at: string
        }
        Insert: {
          parent_alert_minutes?: number
          trip_id: string
          updated_at?: string
        }
        Update: {
          parent_alert_minutes?: number
          trip_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "friend_push_settings_trip_id_fkey"
            columns: ["trip_id"]
            isOneToOne: true
            referencedRelation: "trips"
            referencedColumns: ["id"]
          },
        ]
      }
      friend_reads: {
        Row: {
          link_id: string
          member_id: string
          read_at: string
        }
        Insert: {
          link_id: string
          member_id: string
          read_at?: string
        }
        Update: {
          link_id?: string
          member_id?: string
          read_at?: string
        }
        Relationships: []
      }
      guests_allowlist: {
        Row: {
          created_at: string
          email: string
          invited_by: string
          labels: string[]
          revoked_at: string | null
          trip_id: string
        }
        Insert: {
          created_at?: string
          email: string
          invited_by: string
          labels?: string[]
          revoked_at?: string | null
          trip_id: string
        }
        Update: {
          created_at?: string
          email?: string
          invited_by?: string
          labels?: string[]
          revoked_at?: string | null
          trip_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "guests_allowlist_invited_by_fkey"
            columns: ["invited_by"]
            isOneToOne: false
            referencedRelation: "members"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "guests_allowlist_trip_id_fkey"
            columns: ["trip_id"]
            isOneToOne: false
            referencedRelation: "trips"
            referencedColumns: ["id"]
          },
        ]
      }
      itinerary_days: {
        Row: {
          country_code: string | null
          date: string
          id: string
          lat: number | null
          lng: number | null
          location_name: string | null
          notes: string | null
          trip_id: string
          updated_at: string
        }
        Insert: {
          country_code?: string | null
          date: string
          id?: string
          lat?: number | null
          lng?: number | null
          location_name?: string | null
          notes?: string | null
          trip_id: string
          updated_at?: string
        }
        Update: {
          country_code?: string | null
          date?: string
          id?: string
          lat?: number | null
          lng?: number | null
          location_name?: string | null
          notes?: string | null
          trip_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "itinerary_days_trip_id_fkey"
            columns: ["trip_id"]
            isOneToOne: false
            referencedRelation: "trips"
            referencedColumns: ["id"]
          },
        ]
      }
      itinerary_items: {
        Row: {
          booking_id: string | null
          day_id: string
          end_time: string | null
          id: string
          is_outdoor: boolean
          lat: number | null
          lng: number | null
          location_name: string | null
          notes: string | null
          place_id: string | null
          shared_with_guests: boolean
          sort_order: number
          start_time: string | null
          status: Database["public"]["Enums"]["item_status"]
          title: string
          updated_at: string
        }
        Insert: {
          booking_id?: string | null
          day_id: string
          end_time?: string | null
          id?: string
          is_outdoor?: boolean
          lat?: number | null
          lng?: number | null
          location_name?: string | null
          notes?: string | null
          place_id?: string | null
          shared_with_guests?: boolean
          sort_order?: number
          start_time?: string | null
          status?: Database["public"]["Enums"]["item_status"]
          title: string
          updated_at?: string
        }
        Update: {
          booking_id?: string | null
          day_id?: string
          end_time?: string | null
          id?: string
          is_outdoor?: boolean
          lat?: number | null
          lng?: number | null
          location_name?: string | null
          notes?: string | null
          place_id?: string | null
          shared_with_guests?: boolean
          sort_order?: number
          start_time?: string | null
          status?: Database["public"]["Enums"]["item_status"]
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "itinerary_items_booking_id_fkey"
            columns: ["booking_id"]
            isOneToOne: false
            referencedRelation: "bookings"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "itinerary_items_day_id_fkey"
            columns: ["day_id"]
            isOneToOne: false
            referencedRelation: "itinerary_days"
            referencedColumns: ["id"]
          },
        ]
      }
      jar_quotes: {
        Row: {
          background: string | null
          country_code: string | null
          created_at: string
          created_by: string | null
          id: string
          meant: string | null
          quote: string
          said_by: string[]
          said_by_other: string[]
          said_on: string
          shared_with_guests: boolean
          trip_id: string
          updated_at: string
        }
        Insert: {
          background?: string | null
          country_code?: string | null
          created_at?: string
          created_by?: string | null
          id?: string
          meant?: string | null
          quote: string
          said_by?: string[]
          said_by_other?: string[]
          said_on?: string
          shared_with_guests?: boolean
          trip_id: string
          updated_at?: string
        }
        Update: {
          background?: string | null
          country_code?: string | null
          created_at?: string
          created_by?: string | null
          id?: string
          meant?: string | null
          quote?: string
          said_by?: string[]
          said_by_other?: string[]
          said_on?: string
          shared_with_guests?: boolean
          trip_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "jar_quotes_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "members"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "jar_quotes_trip_id_fkey"
            columns: ["trip_id"]
            isOneToOne: false
            referencedRelation: "trips"
            referencedColumns: ["id"]
          },
        ]
      }
      kid_device_registrations: {
        Row: {
          code_hash: string
          created_at: string
          created_by: string
          expires_at: string
          id: string
          member_id: string
          pin_hash: string
          used_at: string | null
        }
        Insert: {
          code_hash: string
          created_at?: string
          created_by: string
          expires_at: string
          id?: string
          member_id: string
          pin_hash: string
          used_at?: string | null
        }
        Update: {
          code_hash?: string
          created_at?: string
          created_by?: string
          expires_at?: string
          id?: string
          member_id?: string
          pin_hash?: string
          used_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "kid_device_registrations_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "members"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "kid_device_registrations_member_id_fkey"
            columns: ["member_id"]
            isOneToOne: false
            referencedRelation: "members"
            referencedColumns: ["id"]
          },
        ]
      }
      kid_devices: {
        Row: {
          approved_by: string
          created_at: string
          device_token_hash: string
          failed_attempts: number
          id: string
          locked_until: string | null
          member_id: string
          pin_hash: string
          revoked_at: string | null
        }
        Insert: {
          approved_by: string
          created_at?: string
          device_token_hash: string
          failed_attempts?: number
          id?: string
          locked_until?: string | null
          member_id: string
          pin_hash: string
          revoked_at?: string | null
        }
        Update: {
          approved_by?: string
          created_at?: string
          device_token_hash?: string
          failed_attempts?: number
          id?: string
          locked_until?: string | null
          member_id?: string
          pin_hash?: string
          revoked_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "kid_devices_approved_by_fkey"
            columns: ["approved_by"]
            isOneToOne: false
            referencedRelation: "members"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "kid_devices_member_id_fkey"
            columns: ["member_id"]
            isOneToOne: false
            referencedRelation: "members"
            referencedColumns: ["id"]
          },
        ]
      }
      map_pins: {
        Row: {
          created_at: string
          created_by: string
          id: string
          kind: string
          label: string
          lat: number
          lng: number
          photo_path: string | null
          trip_id: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          created_by: string
          id?: string
          kind?: string
          label: string
          lat: number
          lng: number
          photo_path?: string | null
          trip_id: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          created_by?: string
          id?: string
          kind?: string
          label?: string
          lat?: number
          lng?: number
          photo_path?: string | null
          trip_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "map_pins_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "members"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "map_pins_trip_id_fkey"
            columns: ["trip_id"]
            isOneToOne: false
            referencedRelation: "trips"
            referencedColumns: ["id"]
          },
        ]
      }
      members: {
        Row: {
          auth_user_id: string | null
          created_at: string
          display_name: string
          email: string | null
          id: string
          is_preview: boolean
          kid_names: string[]
          role: Database["public"]["Enums"]["member_role"]
          trip_id: string
        }
        Insert: {
          auth_user_id?: string | null
          created_at?: string
          display_name: string
          email?: string | null
          id?: string
          is_preview?: boolean
          kid_names?: string[]
          role: Database["public"]["Enums"]["member_role"]
          trip_id: string
        }
        Update: {
          auth_user_id?: string | null
          created_at?: string
          display_name?: string
          email?: string | null
          id?: string
          is_preview?: boolean
          kid_names?: string[]
          role?: Database["public"]["Enums"]["member_role"]
          trip_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "members_trip_id_fkey"
            columns: ["trip_id"]
            isOneToOne: false
            referencedRelation: "trips"
            referencedColumns: ["id"]
          },
        ]
      }
      message_reads: {
        Row: {
          member_id: string
          message_id: string
          read_at: string
        }
        Insert: {
          member_id: string
          message_id: string
          read_at?: string
        }
        Update: {
          member_id?: string
          message_id?: string
          read_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "message_reads_member_id_fkey"
            columns: ["member_id"]
            isOneToOne: false
            referencedRelation: "members"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "message_reads_message_id_fkey"
            columns: ["message_id"]
            isOneToOne: false
            referencedRelation: "messages"
            referencedColumns: ["id"]
          },
        ]
      }
      messages: {
        Row: {
          audience: string[]
          body: string
          approved_at: string | null
          approved_by: string | null
          bridged_at: string | null
          bridged_by: string | null
          bridged_context: string | null
          channel: Database["public"]["Enums"]["message_channel"]
          created_at: string
          id: string
          origin_comment_id: string | null
          origin_message_id: string | null
          reply_to: string | null
          sender_id: string
          trip_id: string
        }
        Insert: {
          audience?: string[]
          body: string
          approved_at?: string | null
          approved_by?: string | null
          bridged_at?: string | null
          bridged_by?: string | null
          bridged_context?: string | null
          channel?: Database["public"]["Enums"]["message_channel"]
          created_at?: string
          id?: string
          origin_comment_id?: string | null
          origin_message_id?: string | null
          reply_to?: string | null
          sender_id: string
          trip_id: string
        }
        Update: {
          audience?: string[]
          body?: string
          approved_at?: string | null
          approved_by?: string | null
          bridged_at?: string | null
          bridged_by?: string | null
          bridged_context?: string | null
          channel?: Database["public"]["Enums"]["message_channel"]
          created_at?: string
          id?: string
          origin_comment_id?: string | null
          origin_message_id?: string | null
          reply_to?: string | null
          sender_id?: string
          trip_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "messages_bridged_by_fkey"
            columns: ["bridged_by"]
            isOneToOne: false
            referencedRelation: "members"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "messages_origin_comment_id_fkey"
            columns: ["origin_comment_id"]
            isOneToOne: false
            referencedRelation: "comments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "messages_origin_message_id_fkey"
            columns: ["origin_message_id"]
            isOneToOne: false
            referencedRelation: "messages"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "messages_sender_id_fkey"
            columns: ["sender_id"]
            isOneToOne: false
            referencedRelation: "members"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "messages_trip_id_fkey"
            columns: ["trip_id"]
            isOneToOne: false
            referencedRelation: "trips"
            referencedColumns: ["id"]
          },
        ]
      }
      photos: {
        Row: {
          album_id: string | null
          album_shared_at: string | null
          audience: string[]
          approved_by: string | null
          caption: string | null
          created_at: string
          duration_seconds: number | null
          file_path: string
          id: string
          media_type: string
          poster_path: string | null
          thumb_path: string | null
          shared_with_guests: boolean
          status: Database["public"]["Enums"]["photo_status"]
          taken_on: string
          trip_id: string
          updated_at: string
          uploaded_by: string
        }
        Insert: {
          album_id?: string | null
          album_shared_at?: string | null
          audience?: string[]
          approved_by?: string | null
          caption?: string | null
          created_at?: string
          duration_seconds?: number | null
          file_path: string
          id?: string
          media_type?: string
          poster_path?: string | null
          thumb_path?: string | null
          shared_with_guests?: boolean
          status?: Database["public"]["Enums"]["photo_status"]
          taken_on?: string
          trip_id: string
          updated_at?: string
          uploaded_by: string
        }
        Update: {
          album_id?: string | null
          album_shared_at?: string | null
          audience?: string[]
          approved_by?: string | null
          caption?: string | null
          created_at?: string
          duration_seconds?: number | null
          file_path?: string
          id?: string
          media_type?: string
          poster_path?: string | null
          thumb_path?: string | null
          shared_with_guests?: boolean
          status?: Database["public"]["Enums"]["photo_status"]
          taken_on?: string
          trip_id?: string
          updated_at?: string
          uploaded_by?: string
        }
        Relationships: [
          {
            foreignKeyName: "photos_approved_by_fkey"
            columns: ["approved_by"]
            isOneToOne: false
            referencedRelation: "members"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "photos_trip_id_fkey"
            columns: ["trip_id"]
            isOneToOne: false
            referencedRelation: "trips"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "photos_uploaded_by_fkey"
            columns: ["uploaded_by"]
            isOneToOne: false
            referencedRelation: "members"
            referencedColumns: ["id"]
          },
        ]
      }
      phrasebook_entries: {
        Row: {
          category: string
          country_code: string | null
          id: string
          language: string
          phonetic_he: string | null
          phrase_he: string
          phrase_local: string
          trip_id: string
        }
        Insert: {
          category: string
          country_code?: string | null
          id?: string
          language: string
          phonetic_he?: string | null
          phrase_he: string
          phrase_local: string
          trip_id: string
        }
        Update: {
          category?: string
          country_code?: string | null
          id?: string
          language?: string
          phonetic_he?: string | null
          phrase_he?: string
          phrase_local?: string
          trip_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "phrasebook_entries_trip_id_fkey"
            columns: ["trip_id"]
            isOneToOne: false
            referencedRelation: "trips"
            referencedColumns: ["id"]
          },
        ]
      }
      place_options: {
        Row: {
          area: string | null
          area_original: string | null
          booking_id: string | null
          booking_url: string | null
          category: string | null
          country: string | null
          country_code: string | null
          country_original: string | null
          created_at: string
          created_by: string | null
          geocode_attempts: number
          id: string
          itinerary_item_id: string | null
          lat: number | null
          lng: number | null
          location_name: string | null
          maps_url: string | null
          note: string | null
          place_id: string | null
          source: string
          source_url: string | null
          status: string
          title: string
          trip_id: string
          updated_at: string
        }
        Insert: {
          area?: string | null
          area_original?: string | null
          booking_id?: string | null
          booking_url?: string | null
          category?: string | null
          country?: string | null
          country_code?: string | null
          country_original?: string | null
          created_at?: string
          created_by?: string | null
          geocode_attempts?: number
          id?: string
          itinerary_item_id?: string | null
          lat?: number | null
          lng?: number | null
          location_name?: string | null
          maps_url?: string | null
          note?: string | null
          place_id?: string | null
          source?: string
          source_url?: string | null
          status?: string
          title: string
          trip_id: string
          updated_at?: string
        }
        Update: {
          area?: string | null
          area_original?: string | null
          booking_id?: string | null
          booking_url?: string | null
          category?: string | null
          country?: string | null
          country_code?: string | null
          country_original?: string | null
          created_at?: string
          created_by?: string | null
          geocode_attempts?: number
          id?: string
          itinerary_item_id?: string | null
          lat?: number | null
          lng?: number | null
          location_name?: string | null
          maps_url?: string | null
          note?: string | null
          place_id?: string | null
          source?: string
          source_url?: string | null
          status?: string
          title?: string
          trip_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "place_options_booking_id_fkey"
            columns: ["booking_id"]
            isOneToOne: false
            referencedRelation: "bookings"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "place_options_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "members"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "place_options_itinerary_item_id_fkey"
            columns: ["itinerary_item_id"]
            isOneToOne: false
            referencedRelation: "itinerary_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "place_options_trip_id_fkey"
            columns: ["trip_id"]
            isOneToOne: false
            referencedRelation: "trips"
            referencedColumns: ["id"]
          },
        ]
      }
      pocket_expenses: {
        Row: {
          amount: number
          description: string | null
          id: string
          kid_id: string
          spent_on: string
          trip_id: string
          updated_at: string
        }
        Insert: {
          amount: number
          description?: string | null
          id?: string
          kid_id: string
          spent_on?: string
          trip_id: string
          updated_at?: string
        }
        Update: {
          amount?: number
          description?: string | null
          id?: string
          kid_id?: string
          spent_on?: string
          trip_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "pocket_expenses_kid_id_fkey"
            columns: ["kid_id"]
            isOneToOne: false
            referencedRelation: "members"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pocket_expenses_trip_id_fkey"
            columns: ["trip_id"]
            isOneToOne: false
            referencedRelation: "trips"
            referencedColumns: ["id"]
          },
        ]
      }
      pocket_money: {
        Row: {
          allowance: number
          currency: string
          id: string
          kid_id: string
          trip_id: string
          updated_at: string
        }
        Insert: {
          allowance: number
          currency?: string
          id?: string
          kid_id: string
          trip_id: string
          updated_at?: string
        }
        Update: {
          allowance?: number
          currency?: string
          id?: string
          kid_id?: string
          trip_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "pocket_money_kid_id_fkey"
            columns: ["kid_id"]
            isOneToOne: false
            referencedRelation: "members"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pocket_money_trip_id_fkey"
            columns: ["trip_id"]
            isOneToOne: false
            referencedRelation: "trips"
            referencedColumns: ["id"]
          },
        ]
      }
      post_photos: {
        Row: {
          photo_id: string
          position: number
          post_id: string
          public_path: string | null
        }
        Insert: {
          photo_id: string
          position?: number
          post_id: string
          public_path?: string | null
        }
        Update: {
          photo_id?: string
          position?: number
          post_id?: string
          public_path?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "post_photos_photo_id_fkey"
            columns: ["photo_id"]
            isOneToOne: false
            referencedRelation: "photos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "post_photos_post_id_fkey"
            columns: ["post_id"]
            isOneToOne: false
            referencedRelation: "posts"
            referencedColumns: ["id"]
          },
        ]
      }
      posts: {
        Row: {
          audience: string[]
          approved_by: string | null
          author_id: string
          body: string
          country_code: string | null
          created_at: string
          day_id: string | null
          id: string
          entry_date: string
          mood: string | null
          place_label: string | null
          public_slug: string | null
          publish_after: string | null
          published_at: string | null
          status: Database["public"]["Enums"]["post_status"]
          title: string | null
          trip_id: string
          updated_at: string
          visibility: Database["public"]["Enums"]["post_visibility"]
        }
        Insert: {
          audience?: string[]
          approved_by?: string | null
          author_id: string
          body?: string
          country_code?: string | null
          created_at?: string
          day_id?: string | null
          id?: string
          entry_date?: string
          mood?: string | null
          place_label?: string | null
          public_slug?: string | null
          publish_after?: string | null
          published_at?: string | null
          status?: Database["public"]["Enums"]["post_status"]
          title?: string | null
          trip_id: string
          updated_at?: string
          visibility?: Database["public"]["Enums"]["post_visibility"]
        }
        Update: {
          audience?: string[]
          approved_by?: string | null
          author_id?: string
          body?: string
          country_code?: string | null
          created_at?: string
          day_id?: string | null
          id?: string
          entry_date?: string
          mood?: string | null
          place_label?: string | null
          public_slug?: string | null
          publish_after?: string | null
          published_at?: string | null
          status?: Database["public"]["Enums"]["post_status"]
          title?: string | null
          trip_id?: string
          updated_at?: string
          visibility?: Database["public"]["Enums"]["post_visibility"]
        }
        Relationships: [
          {
            foreignKeyName: "posts_approved_by_fkey"
            columns: ["approved_by"]
            isOneToOne: false
            referencedRelation: "members"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "posts_author_id_fkey"
            columns: ["author_id"]
            isOneToOne: false
            referencedRelation: "members"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "posts_day_id_fkey"
            columns: ["day_id"]
            isOneToOne: false
            referencedRelation: "itinerary_days"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "posts_trip_id_fkey"
            columns: ["trip_id"]
            isOneToOne: false
            referencedRelation: "trips"
            referencedColumns: ["id"]
          },
        ]
      }
      push_subscriptions: {
        Row: {
          auth: string
          created_at: string
          endpoint: string
          id: string
          member_id: string
          p256dh: string
        }
        Insert: {
          auth: string
          created_at?: string
          endpoint: string
          id?: string
          member_id: string
          p256dh: string
        }
        Update: {
          auth?: string
          created_at?: string
          endpoint?: string
          id?: string
          member_id?: string
          p256dh?: string
        }
        Relationships: [
          {
            foreignKeyName: "push_subscriptions_member_id_fkey"
            columns: ["member_id"]
            isOneToOne: false
            referencedRelation: "members"
            referencedColumns: ["id"]
          },
        ]
      }
      reactions: {
        Row: {
          comment_id: string | null
          created_at: string
          episode_id: string | null
          photo_id: string | null
          id: string
          kind: Database["public"]["Enums"]["reaction_kind"]
          member_id: string
          message_id: string | null
          post_id: string | null
          trip_id: string
        }
        Insert: {
          comment_id?: string | null
          created_at?: string
          episode_id?: string | null
          photo_id?: string | null
          id?: string
          kind: Database["public"]["Enums"]["reaction_kind"]
          member_id: string
          message_id?: string | null
          post_id?: string | null
          trip_id: string
        }
        Update: {
          comment_id?: string | null
          created_at?: string
          episode_id?: string | null
          photo_id?: string | null
          id?: string
          kind?: Database["public"]["Enums"]["reaction_kind"]
          member_id?: string
          message_id?: string | null
          post_id?: string | null
          trip_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "reactions_comment_id_fkey"
            columns: ["comment_id"]
            isOneToOne: false
            referencedRelation: "comments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "reactions_message_id_fkey"
            columns: ["message_id"]
            isOneToOne: false
            referencedRelation: "messages"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "reactions_photo_id_fkey"
            columns: ["photo_id"]
            isOneToOne: false
            referencedRelation: "photos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "reactions_episode_id_fkey"
            columns: ["episode_id"]
            isOneToOne: false
            referencedRelation: "episodes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "reactions_member_id_fkey"
            columns: ["member_id"]
            isOneToOne: false
            referencedRelation: "members"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "reactions_post_id_fkey"
            columns: ["post_id"]
            isOneToOne: false
            referencedRelation: "posts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "reactions_trip_id_fkey"
            columns: ["trip_id"]
            isOneToOne: false
            referencedRelation: "trips"
            referencedColumns: ["id"]
          },
        ]
      }
      routes: {
        Row: {
          color: string | null
          created_at: string
          created_by: string
          day_id: string | null
          id: string
          name: string
          path: Json
          trip_id: string
          updated_at: string
        }
        Insert: {
          color?: string | null
          created_at?: string
          created_by: string
          day_id?: string | null
          id?: string
          name: string
          path?: Json
          trip_id: string
          updated_at?: string
        }
        Update: {
          color?: string | null
          created_at?: string
          created_by?: string
          day_id?: string | null
          id?: string
          name?: string
          path?: Json
          trip_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "routes_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "members"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "routes_day_id_fkey"
            columns: ["day_id"]
            isOneToOne: false
            referencedRelation: "itinerary_days"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "routes_trip_id_fkey"
            columns: ["trip_id"]
            isOneToOne: false
            referencedRelation: "trips"
            referencedColumns: ["id"]
          },
        ]
      }
      trip_ai_settings: {
        Row: {
          monthly_budget_usd: number
          trip_id: string
          updated_at: string
          updated_by: string | null
        }
        Insert: {
          monthly_budget_usd?: number
          trip_id: string
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          monthly_budget_usd?: number
          trip_id?: string
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "trip_ai_settings_trip_id_fkey"
            columns: ["trip_id"]
            isOneToOne: true
            referencedRelation: "trips"
            referencedColumns: ["id"]
          },
        ]
      }
      trip_budget: {
        Row: {
          total_budget: number
          trip_id: string
          updated_at: string
        }
        Insert: {
          total_budget: number
          trip_id: string
          updated_at?: string
        }
        Update: {
          total_budget?: number
          trip_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "trip_budget_trip_id_fkey"
            columns: ["trip_id"]
            isOneToOne: true
            referencedRelation: "trips"
            referencedColumns: ["id"]
          },
        ]
      }
      trips: {
        Row: {
          base_currency: string
          created_at: string
          end_date: string | null
          id: string
          is_active: boolean
          name: string
          start_date: string | null
        }
        Insert: {
          base_currency?: string
          created_at?: string
          end_date?: string | null
          id?: string
          is_active?: boolean
          name: string
          start_date?: string | null
        }
        Update: {
          base_currency?: string
          created_at?: string
          end_date?: string | null
          id?: string
          is_active?: boolean
          name?: string
          start_date?: string | null
        }
        Relationships: []
      }
      visa_requirements: {
        Row: {
          country_code: string
          country_he: string
          created_at: string
          deadline_note: string | null
          fee_note: string | null
          id: string
          max_days: number | null
          notes: string | null
          official_url: string | null
          requirement_type: string
          sort_order: number
          source: string
          status: string
          title_he: string
          trip_id: string
          updated_at: string
          verified_at: string | null
        }
        Insert: {
          country_code: string
          country_he: string
          created_at?: string
          deadline_note?: string | null
          fee_note?: string | null
          id?: string
          max_days?: number | null
          notes?: string | null
          official_url?: string | null
          requirement_type?: string
          sort_order?: number
          source?: string
          status?: string
          title_he: string
          trip_id: string
          updated_at?: string
          verified_at?: string | null
        }
        Update: {
          country_code?: string
          country_he?: string
          created_at?: string
          deadline_note?: string | null
          fee_note?: string | null
          id?: string
          max_days?: number | null
          notes?: string | null
          official_url?: string | null
          requirement_type?: string
          sort_order?: number
          source?: string
          status?: string
          title_he?: string
          trip_id?: string
          updated_at?: string
          verified_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "visa_requirements_trip_id_fkey"
            columns: ["trip_id"]
            isOneToOne: false
            referencedRelation: "trips"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      check_backup_freshness: { Args: never; Returns: Json }
      cron_secret_header: { Args: never; Returns: Json }
      current_member_id: { Args: never; Returns: string }
      current_member_role: {
        Args: never
        Returns: Database["public"]["Enums"]["member_role"]
      }
      day_has_guest_visible_item: {
        Args: { p_day_id: string }
        Returns: boolean
      }
      day_trip_id: { Args: { p_day_id: string }; Returns: string }
      kids_chat_report: { Args: never; Returns: Json }
      kids_game_token: { Args: never; Returns: string }
      kids_game_token_for: { Args: { p_child: string }; Returns: string }
      kids_learning_report: { Args: never; Returns: Json }
      kids_marks: { Args: { p_child: string; p_code: string }; Returns: Json }
      kids_push: {
        Args: { p_child: string; p_code: string; p_payload: Json }
        Returns: string
      }
      kids_set_marks: {
        Args: { p_child: string; p_marks: string[] }
        Returns: string[]
      }
      friend_redeem: {
        Args: {
          p_auth_user_id: string
          p_code_hash: string
          p_device_token_hash: string
          p_email: string
          p_member_id: string
          p_pin_hash: string
        }
        Returns: string | null
      }
      friend_add_kid: {
        Args: { p_kid_member_id: string; p_link_id: string }
        Returns: string | null
      }
      friend_close_chat: { Args: { p_link_id: string }; Returns: boolean }
      friend_remove_code: { Args: { p_link_id: string }; Returns: boolean }
      friend_revoke: { Args: { p_link_id: string }; Returns: boolean }
      guest_chat_open: {
        Args: { p_guest_member_id: string; p_kid_member_id: string }
        Returns: string | null
      }
      functions_base_url: { Args: never; Returns: string }
      mark_friend_read: { Args: { p_link_id: string }; Returns: undefined }
      my_friend_channels: {
        Args: never
        Returns: {
          friend_member_id: string
          friend_name: string
          kid_member_id: string
          kid_name: string
          last_at: string | null
          revoked: boolean
          link_id: string
          trip_id: string
          unread: number
        }[]
      }
      my_friend_link_ids: { Args: never; Returns: string[] }
      guest_join_info: { Args: { p_token: string }; Returns: Json }
      guest_join_open_token: { Args: never; Returns: string | null }
      guest_join_token: {
        Args: { p_reset?: boolean; p_trip_id: string }
        Returns: string
      }
      is_active_guest_of: { Args: { p_trip_id: string }; Returns: boolean }
      is_kid_of: { Args: { p_trip_id: string }; Returns: boolean }
      is_owner_of: { Args: { p_trip_id: string }; Returns: boolean }
      link_member_to_auth_user: {
        Args: never
        Returns: Database["public"]["Enums"]["member_role"]
      }
      mark_wall_read: { Args: { p_trip_id: string }; Returns: number }
      my_groups: { Args: never; Returns: string[] }
      my_guest_labels: { Args: never; Returns: string[] }
      record_content_view: {
        Args: {
          p_at?: string
          p_episode_id?: string
          p_heard_seconds?: number
          p_photo_id?: string
          p_post_id?: string
        }
        Returns: undefined
      }
      set_my_kid_names: {
        Args: { p_kid_names: string[]; p_trip_id: string }
        Returns: string[]
      }
      submit_guest_join: {
        Args: {
          p_email?: string
          p_kid_names?: string[]
          p_name: string
          p_token: string
        }
        Returns: string
      }
      trip_now_country: { Args: { p_trip_id: string }; Returns: string }
      trip_visited_places: {
        Args: { p_trip_id: string }
        Returns: {
          country_code: string | null
          day: string
          lat: number | null
          lng: number | null
          location_name: string | null
        }[]
      }
      unsubscribe_guest_email: { Args: { p_token: string }; Returns: boolean }
      trip_member_names: {
        Args: { p_trip_id: string }
        Returns: {
          created_at: string
          display_name: string
          id: string
          kid_names: string[]
          role: Database["public"]["Enums"]["member_role"]
          trip_id: string
        }[]
      }
    }
    Enums: {
      booking_status: "booked" | "paid" | "cancelled"
      booking_type:
        | "flight"
        | "hotel"
        | "train"
        | "attraction"
        | "car_rental"
        | "other"
      item_status: "planned" | "done" | "cancelled"
      member_role: "owner" | "kid" | "guest"
      message_channel: "family" | "guests"
      photo_status: "pending" | "approved" | "rejected"
      post_status: "draft" | "pending" | "approved"
      post_visibility: "family" | "guests" | "public"
      reaction_kind: "heart" | "smile" | "wow" | "star"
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
      booking_status: ["booked", "paid", "cancelled"],
      booking_type: [
        "flight",
        "hotel",
        "train",
        "attraction",
        "car_rental",
        "other",
      ],
      item_status: ["planned", "done", "cancelled"],
      member_role: ["owner", "kid", "guest"],
      message_channel: ["family", "guests"],
      photo_status: ["pending", "approved", "rejected"],
      post_status: ["draft", "pending", "approved"],
      post_visibility: ["family", "guests", "public"],
      reaction_kind: ["heart", "smile", "wow", "star"],
    },
  },
} as const
