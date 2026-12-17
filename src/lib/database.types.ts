
export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

export type Database = {
  
  "graphql_public": {
          Tables: {
            [_ in never]: never
          }
          Views: {
            [_ in never]: never
          }
          Functions: {
            "graphql":
{ Args: { "extensions"?: Json,"operationName"?: string,"query"?: string,"variables"?: Json }; Returns: Json
                           }
          }
          Enums: {
            [_ in never]: never
          }
          CompositeTypes: {
            [_ in never]: never
          }
        },"public": {
          Tables: {
            "booking_busy": {
                  Row: {
                    "booking_id": string,"id": string,"period": unknown,"staff_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "booking_id": string,"id"?: string,"period": unknown,"staff_id": string
                  }
                  Update: {
                    "booking_id"?: string,"id"?: string,"period"?: unknown,"staff_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "booking_busy_booking_id_fkey"
      columns: ["booking_id"]
isOneToOne: false
      referencedRelation: "bookings"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "booking_busy_staff_id_fkey"
      columns: ["staff_id"]
isOneToOne: false
      referencedRelation: "staff"
      referencedColumns: ["id"]
    }
                  ]
                },"booking_services": {
                  Row: {
                    "booking_id": string,"position": number,"price": number,"service_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "booking_id": string,"position": number,"price": number,"service_id": string
                  }
                  Update: {
                    "booking_id"?: string,"position"?: number,"price"?: number,"service_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "booking_services_booking_id_fkey"
      columns: ["booking_id"]
isOneToOne: false
      referencedRelation: "bookings"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "booking_services_service_id_fkey"
      columns: ["service_id"]
isOneToOne: false
      referencedRelation: "services"
      referencedColumns: ["id"]
    }
                  ]
                },"bookings": {
                  Row: {"note": string | null,
                    "cancelled_at": string | null,"cancelled_by": string | null,"client_user_id": string | null,"created_at": string,"created_by": string | null,"ends_at": string,"id": string,"no_show_at": string | null,"reminder_queued_at": string | null,"salon_client_id": string,"salon_id": string,"source": string,"staff_id": string,"starts_at": string,"status": string,"total_price": number
                  }
                  ComputedFields: never
                  Insert: {
                    "cancelled_at"?: string | null,"cancelled_by"?: string | null,"client_user_id"?: string | null,"created_at"?: string,"created_by"?: string | null,"ends_at": string,"id"?: string,"no_show_at"?: string | null,"reminder_queued_at"?: string | null,"salon_client_id": string,"salon_id": string,"source": string,"staff_id": string,"starts_at": string,"status"?: string,"total_price": number
                  }
                  Update: {
                    "cancelled_at"?: string | null,"cancelled_by"?: string | null,"client_user_id"?: string | null,"created_at"?: string,"created_by"?: string | null,"ends_at"?: string,"id"?: string,"no_show_at"?: string | null,"reminder_queued_at"?: string | null,"salon_client_id"?: string,"salon_id"?: string,"source"?: string,"staff_id"?: string,"starts_at"?: string,"status"?: string,"total_price"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "bookings_salon_client_id_fkey"
      columns: ["salon_client_id"]
isOneToOne: false
      referencedRelation: "salon_clients"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "bookings_salon_id_fkey"
      columns: ["salon_id"]
isOneToOne: false
      referencedRelation: "salons"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "bookings_staff_id_fkey"
      columns: ["staff_id"]
isOneToOne: false
      referencedRelation: "staff"
      referencedColumns: ["id"]
    }
                  ]
                },"packages": { Row: { "id": string,"salon_id": string,"name": string,"description": string | null,"price": number,"active": boolean }; Insert: never; Update: { "active"?: boolean }; Relationships: [] },"package_services": { Row: { "package_id": string,"position": number,"service_id": string }; Insert: never; Update: never; Relationships: [{ foreignKeyName: "package_services_package_id_fkey"; columns: ["package_id"]; isOneToOne: false; referencedRelation: "packages"; referencedColumns: ["id"] }] },"profiles": {
                  Row: {
                    "avatar_path": string | null,"created_at": string,"full_name": string,"id": string,"interests": string[] | null,"locale": string,"phone": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"full_name": string,"id": string,"interests"?: string[] | null,"locale"?: string,"phone": string
                  }
                  Update: {
                    "created_at"?: string,"full_name"?: string,"id"?: string,"interests"?: string[] | null,"locale"?: string,"phone"?: string
                  }
                  Relationships: [
                    
                  ]
                },"salon_clients": {
                  Row: {
                    "created_at": string,"full_name": string,"id": string,"notes": string | null,"phone": string,"salon_id": string,"user_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"full_name": string,"id"?: string,"notes"?: string | null,"phone": string,"salon_id": string,"user_id"?: string | null
                  }
                  Update: {
                    "created_at"?: string,"full_name"?: string,"id"?: string,"notes"?: string | null,"phone"?: string,"salon_id"?: string,"user_id"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "salon_clients_salon_id_fkey"
      columns: ["salon_id"]
isOneToOne: false
      referencedRelation: "salons"
      referencedColumns: ["id"]
    }
                  ]
                },"salon_members": {
                  Row: {
                    "role": string,"salon_id": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "role": string,"salon_id": string,"user_id": string
                  }
                  Update: {
                    "role"?: string,"salon_id"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "salon_members_salon_id_fkey"
      columns: ["salon_id"]
isOneToOne: false
      referencedRelation: "salons"
      referencedColumns: ["id"]
    }
                  ]
                },"salon_photos": {
                  Row: {
                    "created_at": string,"id": string,"path": string,"position": number,"salon_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"id"?: string,"path": string,"position"?: number,"salon_id": string
                  }
                  Update: {
                    "created_at"?: string,"id"?: string,"path"?: string,"position"?: number,"salon_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "salon_photos_salon_id_fkey"
      columns: ["salon_id"]
isOneToOne: false
      referencedRelation: "salons"
      referencedColumns: ["id"]
    }
                  ]
                },"salon_private": {
                  Row: {
                    "notification_email": string | null,"salon_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "notification_email"?: string | null,"salon_id": string
                  }
                  Update: {
                    "notification_email"?: string | null,"salon_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "salon_private_salon_id_fkey"
      columns: ["salon_id"]
isOneToOne: true
      referencedRelation: "salons"
      referencedColumns: ["id"]
    }
                  ]
                },"favourites": { Row: { "salon_id": string,"user_id": string,"created_at": string }; Insert: { "salon_id": string }; Update: never; Relationships: [] },"waitlist": { Row: { "id": string,"user_id": string,"salon_id": string,"staff_id": string | null,"service_ids": (string)[],"day": string,"created_at": string }; Insert: { "salon_id": string,"staff_id"?: string | null,"service_ids": (string)[],"day": string }; Update: never; Relationships: [] },"staff_photos": { Row: { "id": string,"staff_id": string,"path": string,"created_at": string }; Insert: { "staff_id": string,"path": string }; Update: never; Relationships: [] },"reviews": { Row: {"staff_comment": string | null,"staff_id": string | null,"staff_rating": number | null, "author_name": string,"booking_id": string | null,"comment": string | null,"created_at": string,"id": string,"rating": number,"salon_id": string,"staff_name": string | null }, Insert: { "author_name": string,"rating": number,"salon_id": string }, Update: { "rating"?: number }, Relationships: [ { foreignKeyName: "reviews_booking_id_fkey", columns: ["booking_id"], isOneToOne: true, referencedRelation: "bookings", referencedColumns: ["id"] }, { foreignKeyName: "reviews_salon_id_fkey", columns: ["salon_id"], isOneToOne: false, referencedRelation: "salons", referencedColumns: ["id"] } ] },"salons": {
                  Row: {
                    "address": string | null,"categories": string[],"booking_horizon_days": number,"cancel_cutoff_minutes": number,"category": string,"city": string | null,"created_at": string,"description": string | null,"id": string,"latitude": number | null,"longitude": number | null,"min_notice_minutes": number,"name": string,"phone": string | null,"price_mode": string,"slot_step_minutes": number
                  }
                  ComputedFields: never
                  Insert: {
                    "address"?: string | null,"categories"?: string[],"booking_horizon_days"?: number,"cancel_cutoff_minutes"?: number,"category"?: string,"city"?: string | null,"created_at"?: string,"description"?: string | null,"id"?: string,"latitude"?: number | null,"longitude"?: number | null,"min_notice_minutes"?: number,"name": string,"phone"?: string | null,"price_mode"?: string,"slot_step_minutes"?: number
                  }
                  Update: {
                    "address"?: string | null,"categories"?: string[],"booking_horizon_days"?: number,"cancel_cutoff_minutes"?: number,"category"?: string,"city"?: string | null,"created_at"?: string,"description"?: string | null,"id"?: string,"latitude"?: number | null,"longitude"?: number | null,"min_notice_minutes"?: number,"name"?: string,"phone"?: string | null,"price_mode"?: string,"slot_step_minutes"?: number
                  }
                  Relationships: [
                    
                  ]
                },"services": {
                  Row: {
                    "active": boolean,"category": string | null,"cleanup_minutes": number,"color": string | null,"featured": boolean,"finish_minutes": number,"id": string,"name": string,"price": number,"salon_id": string,"wait_minutes": number,"work_minutes": number
                  }
                  ComputedFields: never
                  Insert: {
                    "active"?: boolean,"category"?: string | null,"cleanup_minutes"?: number,"color"?: string | null,"featured"?: boolean,"finish_minutes"?: number,"id"?: string,"name": string,"price": number,"salon_id": string,"wait_minutes"?: number,"work_minutes": number
                  }
                  Update: {
                    "active"?: boolean,"category"?: string | null,"cleanup_minutes"?: number,"color"?: string | null,"featured"?: boolean,"finish_minutes"?: number,"id"?: string,"name"?: string,"price"?: number,"salon_id"?: string,"wait_minutes"?: number,"work_minutes"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "services_salon_id_fkey"
      columns: ["salon_id"]
isOneToOne: false
      referencedRelation: "salons"
      referencedColumns: ["id"]
    }
                  ]
                },"staff": {
                  Row: {
                    "active": boolean,"display_name": string,"id": string,"photo_path": string | null,"salon_id": string,"user_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "active"?: boolean,"display_name": string,"id"?: string,"photo_path"?: string | null,"salon_id": string,"user_id"?: string | null
                  }
                  Update: {
                    "active"?: boolean,"display_name"?: string,"id"?: string,"photo_path"?: string | null,"salon_id"?: string,"user_id"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "staff_salon_id_fkey"
      columns: ["salon_id"]
isOneToOne: false
      referencedRelation: "salons"
      referencedColumns: ["id"]
    }
                  ]
                },"staff_invites": {
                  Row: {
                    "accepted_at": string | null,"created_at": string,"email": string,"id": string,"salon_id": string,"staff_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "accepted_at"?: string | null,"created_at"?: string,"email": string,"id"?: string,"salon_id": string,"staff_id": string
                  }
                  Update: {
                    "accepted_at"?: string | null,"created_at"?: string,"email"?: string,"id"?: string,"salon_id"?: string,"staff_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "staff_invites_salon_id_fkey"
      columns: ["salon_id"]
isOneToOne: false
      referencedRelation: "salons"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "staff_invites_staff_id_fkey"
      columns: ["staff_id"]
isOneToOne: false
      referencedRelation: "staff"
      referencedColumns: ["id"]
    }
                  ]
                },"staff_services": {
                  Row: {
                    "price": number | null,"service_id": string,"staff_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "price"?: number | null,"service_id": string,"staff_id": string
                  }
                  Update: {
                    "price"?: number | null,"service_id"?: string,"staff_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "staff_services_service_id_fkey"
      columns: ["service_id"]
isOneToOne: false
      referencedRelation: "services"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "staff_services_staff_id_fkey"
      columns: ["staff_id"]
isOneToOne: false
      referencedRelation: "staff"
      referencedColumns: ["id"]
    }
                  ]
                },"time_off": {
                  Row: {
                    "id": string,"note": string | null,"period": unknown,"reason": string,"staff_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "id"?: string,"note"?: string | null,"period": unknown,"reason"?: string,"staff_id": string
                  }
                  Update: {
                    "id"?: string,"note"?: string | null,"period"?: unknown,"reason"?: string,"staff_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "time_off_staff_id_fkey"
      columns: ["staff_id"]
isOneToOne: false
      referencedRelation: "staff"
      referencedColumns: ["id"]
    }
                  ]
                },"working_hours": {
                  Row: {
                    "end_time": string,"id": string,"staff_id": string,"start_time": string,"weekday": number
                  }
                  ComputedFields: never
                  Insert: {
                    "end_time": string,"id"?: string,"staff_id": string,"start_time": string,"weekday": number
                  }
                  Update: {
                    "end_time"?: string,"id"?: string,"staff_id"?: string,"start_time"?: string,"weekday"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "working_hours_staff_id_fkey"
      columns: ["staff_id"]
isOneToOne: false
      referencedRelation: "staff"
      referencedColumns: ["id"]
    }
                  ]
                }
          }
          Views: {
            [_ in never]: never
          }
          Functions: {
            "booking_client_end":
{ Args: { "p_service_ids": (string)[],"p_start": string }; Returns: string
                           },
"booking_segments":
{ Args: { "p_service_ids": (string)[],"p_start": string }; Returns: {
              "period": unknown
            }[]
                           },
"cancel_booking":
{ Args: { "p_booking_id": string }; Returns: undefined
                           },
"set_no_show":
{ Args: { "p_booking_id": string,"p_no_show": boolean }; Returns: undefined
                           },
"claim_staff_invites":
{ Args: Record<PropertyKey, never>; Returns: number
                           },
"create_booking":
{ Args: { "p_salon_id": string,"p_service_ids": (string)[],"p_staff_id": string,"p_starts_at": string }; Returns: string
                           },
"create_manual_booking":
{ Args: { "p_client_name": string,"p_client_phone": string,"p_salon_id": string,"p_service_ids": (string)[],"p_staff_id": string,"p_starts_at": string }; Returns: string
                           },
"salons_with_free_time": { Args: { "p_date": string,"p_from"?: string,"p_to"?: string }; Returns: string[] },"save_package": { Args: { "p_salon_id": string,"p_name": string,"p_description": string,"p_price": number,"p_service_ids": string[],"p_id"?: string }; Returns: string },"create_package_booking": { Args: { "p_package_id": string,"p_staff_id": string,"p_starts_at": string }; Returns: string },"get_free_days": { Args: { "p_salon_id": string,"p_service_ids": string[],"p_from": string,"p_days": number,"p_staff_id"?: string }; Returns: { "day": string; "free": number }[] },"client_move_booking": { Args: { "p_booking_id": string; "p_starts_at": string }; Returns: undefined },"delete_my_account": { Args: never; Returns: undefined },"remove_staff": { Args: { "p_staff_id": string }; Returns: undefined },"client_list": { Args: { "p_salon_id": string }; Returns: { "id": string; "full_name": string; "phone": string; "has_app": boolean; "visits": number; "spent": number; "last_visit": string | null; "next_visit": string | null; "cancelled": number }[] },"salon_stats": { Args: { "p_salon_id": string,"p_from": string,"p_to": string }; Returns: { "staff_id": string; "staff_name": string; "weekday": number; "bookings": number; "income": number; "cancelled": number }[] },"salon_new_clients": { Args: { "p_salon_id": string,"p_from": string,"p_to": string }; Returns: number },"quote_booking": { Args: { "p_salon_id": string,"p_service_ids": string[],"p_starts_at": string,"p_staff_id"?: string }; Returns: { "total": number; "list_total": number; "promotion_names": string | null }[] },"salon_promotions": { Args: { "p_salon_id": string }; Returns: { "id": string; "kind": string; "name": string; "percent": number; "starts_on": string; "ends_on": string; "weekdays": number[] | null; "from_time": string | null; "to_time": string | null; "max_uses": number | null; "spots_left": number | null; "service_ids": string[] }[] },"save_promotion": { Args: { "p_salon_id": string,"p_kind": string,"p_name": string,"p_percent": number,"p_starts_on": string,"p_ends_on": string,"p_weekdays": number[] | null,"p_from_time": string | null,"p_to_time": string | null,"p_max_uses": number | null,"p_service_ids": string[],"p_id"?: string }; Returns: string },"remove_promotion": { Args: { "p_id": string }; Returns: undefined },"set_my_avatar": { Args: { "p_path": string | null }; Returns: undefined },"booking_avatars": { Args: { "p_booking_ids": string[] }; Returns: { "booking_id": string; "path": string }[] },"set_booking_photos": { Args: { "p_booking_id": string,"p_paths": string[] }; Returns: undefined },"set_booking_note": { Args: { "p_booking_id": string,"p_note": string }; Returns: undefined },"create_review": { Args: { "p_booking_id": string,"p_rating": number,"p_comment"?: string }; Returns: string },"create_salon":
{ Args: { "p_address": string,"p_city": string,"p_name": string,"p_phone": string }; Returns: string
                           },
"get_available_slots":
{ Args: { "p_date": string,"p_ignore_booking"?: string,"p_now"?: string,"p_salon_id": string,"p_service_ids": (string)[],"p_staff_id"?: string }; Returns: {
              "staff_id": string,"starts_at": string
            }[]
                           },
"is_salon_member":
{ Args: { "p_salon": string }; Returns: boolean
                           },
"is_salon_owner":
{ Args: { "p_salon": string }; Returns: boolean
                           },
"move_booking":
{ Args: { "p_booking_id": string,"p_staff_id": string,"p_starts_at": string }; Returns: undefined
                           },
"normalize_phone":
{ Args: { "p": string }; Returns: string
                           },
"replace_working_hours":
{ Args: { "p_rows": Json,"p_staff_id": string }; Returns: undefined
                           },
"set_service_staff":
{ Args: { "p_service_id": string,"p_staff_ids": (string)[],"p_prices"?: (number | null)[] | null }; Returns: undefined
                           },
"set_staff_services":
{ Args: { "p_service_ids": (string)[],"p_staff_id": string }; Returns: undefined
                           }
          }
          Enums: {
            [_ in never]: never
          }
          CompositeTypes: {
            [_ in never]: never
          }
        }
}

type DatabaseWithoutInternals = Omit<Database, '__InternalSupabase'>

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
  ? (DefaultSchema["Tables"] & DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
      Row: infer R
    }
    ? R
    : never
  : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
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
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never
> = DefaultSchemaEnumNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
  ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
  : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never
> = PublicCompositeTypeNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
  ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
  : never

export const Constants = {
  "graphql_public": {
          Enums: {
            
          }
        },"public": {
          Enums: {
            
          }
        }
} as const
