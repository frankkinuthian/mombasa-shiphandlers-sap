export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

export interface Database {
  public: {
    Tables: {
      messages: {
        Row: {
          id: string;
          gmail_message_id: string;
          from_email: string;
          subject: string;
          received_at: string;
          status: "pending" | "processing" | "completed" | "failed";
          raw_data: Json;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          gmail_message_id: string;
          from_email: string;
          subject: string;
          received_at: string;
          status?: "pending" | "processing" | "completed" | "failed";
          raw_data: Json;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          gmail_message_id?: string;
          from_email?: string;
          subject?: string;
          received_at?: string;
          status?: "pending" | "processing" | "completed" | "failed";
          raw_data?: Json;
          created_at?: string;
          updated_at?: string;
        };
      };
      customers: {
        Row: {
          id: string;
          email: string;
          name: string | null;
          sap_customer_code: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          email: string;
          name?: string | null;
          sap_customer_code?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          email?: string;
          name?: string | null;
          sap_customer_code?: string | null;
          created_at?: string;
          updated_at?: string;
        };
      };
      agent_runs: {
        Row: {
          id: string;
          message_id: string | null;
          agent_type: string;
          status: "running" | "completed" | "failed";
          input_data: Json | null;
          output_data: Json | null;
          error_message: string | null;
          started_at: string;
          completed_at: string | null;
        };
        Insert: {
          id?: string;
          message_id?: string | null;
          agent_type: string;
          status: "running" | "completed" | "failed";
          input_data?: Json | null;
          output_data?: Json | null;
          error_message?: string | null;
          started_at?: string;
          completed_at?: string | null;
        };
        Update: {
          id?: string;
          message_id?: string | null;
          agent_type?: string;
          status?: "running" | "completed" | "failed";
          input_data?: Json | null;
          output_data?: Json | null;
          error_message?: string | null;
          started_at?: string;
          completed_at?: string | null;
        };
      };
      system_logs: {
        Row: {
          id: string;
          level: "info" | "warning" | "error";
          message: string;
          metadata: Json | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          level: "info" | "warning" | "error";
          message: string;
          metadata?: Json | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          level?: "info" | "warning" | "error";
          message?: string;
          metadata?: Json | null;
          created_at?: string;
        };
      };
    };
  };
}
