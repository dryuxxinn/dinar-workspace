export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

export type UserRole = "head_of_media" | "creative" | "marketing";

export type ProjectStatus = "planning" | "active" | "completed" | "archived";

export type TaskStatus =
  | "brief"
  | "in_production"
  | "in_review"
  | "management_review"
  | "revision"
  | "approved"
  | "ready_to_publish"
  | "completed"
  | "cancelled";

export type TaskPriority = "low" | "medium" | "high" | "urgent";

export type ReviewDecision =
  | "revision_requested"
  | "approved"
  | "management_review"
  | "completed";

export type ResourceType = "google_drive" | "external_link" | "reference";

export type DependencyType = "finish_to_start" | "start_to_start";

export type Database = {
  __InternalSupabase: {
    PostgrestVersion: "12";
  };
  public: {
    Tables: {
      profiles: {
        Row: {
          id: string;
          full_name: string;
          email: string;
          avatar_url: string | null;
          role: UserRole;
          is_active: boolean;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id: string;
          full_name: string;
          email: string;
          avatar_url?: string | null;
          role?: UserRole;
          is_active?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          full_name?: string;
          email?: string;
          avatar_url?: string | null;
          role?: UserRole;
          is_active?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      projects: {
        Row: {
          id: string;
          name: string;
          description: string | null;
          status: ProjectStatus;
          start_date: string | null;
          end_date: string | null;
          created_by: string;
          created_at: string;
          updated_at: string;
          archived_at: string | null;
        };
        Insert: {
          id?: string;
          name: string;
          description?: string | null;
          status?: ProjectStatus;
          start_date?: string | null;
          end_date?: string | null;
          created_by: string;
          created_at?: string;
          updated_at?: string;
          archived_at?: string | null;
        };
        Update: {
          id?: string;
          name?: string;
          description?: string | null;
          status?: ProjectStatus;
          start_date?: string | null;
          end_date?: string | null;
          created_by?: string;
          created_at?: string;
          updated_at?: string;
          archived_at?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "projects_created_by_fkey";
            columns: ["created_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      tasks: {
        Row: {
          id: string;
          project_id: string | null;
          custom_project_label: string | null;
          title: string;
          description: string | null;
          status: TaskStatus;
          priority: TaskPriority;
          start_date: string | null;
          due_date: string | null;
          publish_at: string | null;
          publication_url: string | null;
          created_by: string;
          submitted_for_review_at: string | null;
          completed_at: string | null;
          archived_at: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          project_id?: string | null;
          custom_project_label?: string | null;
          title: string;
          description?: string | null;
          status?: TaskStatus;
          priority?: TaskPriority;
          start_date?: string | null;
          due_date?: string | null;
          publish_at?: string | null;
          publication_url?: string | null;
          created_by: string;
          submitted_for_review_at?: string | null;
          completed_at?: string | null;
          archived_at?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          project_id?: string | null;
          custom_project_label?: string | null;
          title?: string;
          description?: string | null;
          status?: TaskStatus;
          priority?: TaskPriority;
          start_date?: string | null;
          due_date?: string | null;
          publish_at?: string | null;
          publication_url?: string | null;
          created_by?: string;
          submitted_for_review_at?: string | null;
          completed_at?: string | null;
          archived_at?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "tasks_project_id_fkey";
            columns: ["project_id"];
            isOneToOne: false;
            referencedRelation: "projects";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "tasks_created_by_fkey";
            columns: ["created_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      task_assignments: {
        Row: {
          id: string;
          task_id: string;
          user_id: string;
          is_primary: boolean;
          assigned_by: string;
          assigned_at: string;
        };
        Insert: {
          id?: string;
          task_id: string;
          user_id: string;
          is_primary?: boolean;
          assigned_by: string;
          assigned_at?: string;
        };
        Update: {
          id?: string;
          task_id?: string;
          user_id?: string;
          is_primary?: boolean;
          assigned_by?: string;
          assigned_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "task_assignments_task_id_fkey";
            columns: ["task_id"];
            isOneToOne: false;
            referencedRelation: "tasks";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "task_assignments_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      task_reviews: {
        Row: {
          id: string;
          task_id: string;
          reviewer_id: string;
          decision: ReviewDecision;
          feedback: string | null;
          reviewed_at: string;
          updated_at: string | null;
        };
        Insert: {
          id?: string;
          task_id: string;
          reviewer_id: string;
          decision: ReviewDecision;
          feedback?: string | null;
          reviewed_at?: string;
          updated_at?: string | null;
        };
        Update: {
          id?: string;
          task_id?: string;
          reviewer_id?: string;
          decision?: ReviewDecision;
          feedback?: string | null;
          reviewed_at?: string;
          updated_at?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "task_reviews_task_id_fkey";
            columns: ["task_id"];
            isOneToOne: false;
            referencedRelation: "tasks";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "task_reviews_reviewer_id_fkey";
            columns: ["reviewer_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      task_status_history: {
        Row: {
          id: string;
          task_id: string;
          from_status: TaskStatus | null;
          to_status: TaskStatus;
          changed_by: string;
          note: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          task_id: string;
          from_status?: TaskStatus | null;
          to_status: TaskStatus;
          changed_by: string;
          note?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          task_id?: string;
          from_status?: TaskStatus | null;
          to_status?: TaskStatus;
          changed_by?: string;
          note?: string | null;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "task_status_history_task_id_fkey";
            columns: ["task_id"];
            isOneToOne: false;
            referencedRelation: "tasks";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "task_status_history_changed_by_fkey";
            columns: ["changed_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      task_resources: {
        Row: {
          id: string;
          task_id: string;
          name: string;
          url: string;
          resource_type: ResourceType;
          added_by: string;
          created_at: string;
        };
        Insert: {
          id?: string;
          task_id: string;
          name: string;
          url: string;
          resource_type?: ResourceType;
          added_by: string;
          created_at?: string;
        };
        Update: {
          id?: string;
          task_id?: string;
          name?: string;
          url?: string;
          resource_type?: ResourceType;
          added_by?: string;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "task_resources_task_id_fkey";
            columns: ["task_id"];
            isOneToOne: false;
            referencedRelation: "tasks";
            referencedColumns: ["id"];
          },
        ];
      };
      task_checklists: {
        Row: {
          id: string;
          task_id: string;
          title: string;
          is_completed: boolean;
          completed_by: string | null;
          completed_at: string | null;
          position: number;
          created_at: string;
        };
        Insert: {
          id?: string;
          task_id: string;
          title: string;
          is_completed?: boolean;
          completed_by?: string | null;
          completed_at?: string | null;
          position?: number;
          created_at?: string;
        };
        Update: {
          id?: string;
          task_id?: string;
          title?: string;
          is_completed?: boolean;
          completed_by?: string | null;
          completed_at?: string | null;
          position?: number;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "task_checklists_task_id_fkey";
            columns: ["task_id"];
            isOneToOne: false;
            referencedRelation: "tasks";
            referencedColumns: ["id"];
          },
        ];
      };
      activity_logs: {
        Row: {
          id: string;
          user_id: string | null;
          entity_type: string;
          entity_id: string;
          action: string;
          details: Json | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          user_id?: string | null;
          entity_type: string;
          entity_id: string;
          action: string;
          details?: Json | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string | null;
          entity_type?: string;
          entity_id?: string;
          action?: string;
          details?: Json | null;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "activity_logs_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      notifications: {
        Row: {
          id: string;
          user_id: string;
          title: string;
          message: string;
          type: string;
          reference_type: string | null;
          reference_id: string | null;
          is_read: boolean;
          created_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          title: string;
          message: string;
          type: string;
          reference_type?: string | null;
          reference_id?: string | null;
          is_read?: boolean;
          created_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          title?: string;
          message?: string;
          type?: string;
          reference_type?: string | null;
          reference_id?: string | null;
          is_read?: boolean;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "notifications_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      task_dependencies: {
        Row: {
          id: string;
          task_id: string;
          depends_on_task_id: string;
          dependency_type: DependencyType;
          created_by: string;
          created_at: string;
        };
        Insert: {
          id?: string;
          task_id: string;
          depends_on_task_id: string;
          dependency_type?: DependencyType;
          created_by: string;
          created_at?: string;
        };
        Update: {
          id?: string;
          task_id?: string;
          depends_on_task_id?: string;
          dependency_type?: DependencyType;
          created_by?: string;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "task_dependencies_task_id_fkey";
            columns: ["task_id"];
            isOneToOne: false;
            referencedRelation: "tasks";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "task_dependencies_depends_on_task_id_fkey";
            columns: ["depends_on_task_id"];
            isOneToOne: false;
            referencedRelation: "tasks";
            referencedColumns: ["id"];
          },
        ];
      };
      brief_templates: {
        Row: {
          id: string;
          name: string;
          category: string;
          objective: string | null;
          output_specs: string | null;
          brief_body: string;
          default_priority: TaskPriority;
          default_checklists: Json;
          reference_notes: string | null;
          is_active: boolean;
          created_by: string;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          name: string;
          category?: string;
          objective?: string | null;
          output_specs?: string | null;
          brief_body: string;
          default_priority?: TaskPriority;
          default_checklists?: Json;
          reference_notes?: string | null;
          is_active?: boolean;
          created_by: string;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          name?: string;
          category?: string;
          objective?: string | null;
          output_specs?: string | null;
          brief_body?: string;
          default_priority?: TaskPriority;
          default_checklists?: Json;
          reference_notes?: string | null;
          is_active?: boolean;
          created_by?: string;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "brief_templates_created_by_fkey";
            columns: ["created_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      task_comments: {
        Row: {
          id: string;
          task_id: string;
          user_id: string;
          body: string;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          task_id: string;
          user_id: string;
          body: string;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          task_id?: string;
          user_id?: string;
          body?: string;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "task_comments_task_id_fkey";
            columns: ["task_id"];
            isOneToOne: false;
            referencedRelation: "tasks";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "task_comments_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      storage_files: {
        Row: {
          id: string;
          task_id: string;
          bucket_id: string;
          file_path: string;
          file_name: string;
          mime_type: string;
          size_bytes: number;
          uploaded_by: string;
          created_at: string;
        };
        Insert: {
          id?: string;
          task_id: string;
          bucket_id?: string;
          file_path: string;
          file_name: string;
          mime_type: string;
          size_bytes: number;
          uploaded_by: string;
          created_at?: string;
        };
        Update: {
          id?: string;
          task_id?: string;
          bucket_id?: string;
          file_path?: string;
          file_name?: string;
          mime_type?: string;
          size_bytes?: number;
          uploaded_by?: string;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "storage_files_task_id_fkey";
            columns: ["task_id"];
            isOneToOne: false;
            referencedRelation: "tasks";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "storage_files_uploaded_by_fkey";
            columns: ["uploaded_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      notification_preferences: {
        Row: {
          user_id: string;
          email_enabled: boolean;
          email_on_assigned: boolean;
          email_on_qc: boolean;
          email_on_deadline: boolean;
          updated_at: string;
        };
        Insert: {
          user_id: string;
          email_enabled?: boolean;
          email_on_assigned?: boolean;
          email_on_qc?: boolean;
          email_on_deadline?: boolean;
          updated_at?: string;
        };
        Update: {
          user_id?: string;
          email_enabled?: boolean;
          email_on_assigned?: boolean;
          email_on_qc?: boolean;
          email_on_deadline?: boolean;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "notification_preferences_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: true;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      workspace_settings: {
        Row: {
          id: string;
          workspace_name: string;
          workspace_subtitle: string;
          tagline: string;
          team_hub_label: string;
          logo_url: string | null;
          logo_path: string | null;
          allow_cross_team_task_visibility: boolean;
          updated_by: string | null;
          updated_at: string;
        };
        Insert: {
          id?: string;
          workspace_name?: string;
          workspace_subtitle?: string;
          tagline?: string;
          team_hub_label?: string;
          logo_url?: string | null;
          logo_path?: string | null;
          allow_cross_team_task_visibility?: boolean;
          updated_by?: string | null;
          updated_at?: string;
        };
        Update: {
          id?: string;
          workspace_name?: string;
          workspace_subtitle?: string;
          tagline?: string;
          team_hub_label?: string;
          logo_url?: string | null;
          logo_path?: string | null;
          allow_cross_team_task_visibility?: boolean;
          updated_by?: string | null;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "workspace_settings_updated_by_fkey";
            columns: ["updated_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      workspace_assets: {
        Row: {
          id: string;
          title: string;
          category: string;
          drive_url: string;
          links: Json;
          description: string | null;
          project_id: string | null;
          created_by: string;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          title: string;
          category?: string;
          drive_url: string;
          links?: Json;
          description?: string | null;
          project_id?: string | null;
          created_by: string;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          title?: string;
          category?: string;
          drive_url?: string;
          links?: Json;
          description?: string | null;
          project_id?: string | null;
          created_by?: string;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "workspace_assets_project_id_fkey";
            columns: ["project_id"];
            isOneToOne: false;
            referencedRelation: "projects";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "workspace_assets_created_by_fkey";
            columns: ["created_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
    };
    Views: {
      [_ in never]: never;
    };
    Functions: {
      create_task_with_assignments: {
        Args: {
          p_project_id?: string | null;
          p_title: string;
          p_description?: string | null;
          p_priority?: TaskPriority;
          p_start_date?: string | null;
          p_due_date?: string | null;
          p_publish_at?: string | null;
          p_assignee_ids?: string[] | null;
          p_primary_assignee_id?: string | null;
          p_custom_project_label?: string | null;
        };
        Returns: Database["public"]["Tables"]["tasks"]["Row"];
      };
      set_primary_task_assignee: {
        Args: {
          p_task_id: string;
          p_user_id: string;
        };
        Returns: Database["public"]["Tables"]["task_assignments"]["Row"][];
      };
      transition_task_workflow: {
        Args: {
          p_task_id: string;
          p_action: string;
          p_feedback?: string | null;
          p_note?: string | null;
          p_publication_url?: string | null;
          p_resource_urls?: string[] | null;
        };
        Returns: Database["public"]["Tables"]["tasks"]["Row"];
      };
      current_user_role: {
        Args: Record<PropertyKey, never>;
        Returns: string;
      };
      is_active_user: {
        Args: Record<PropertyKey, never>;
        Returns: boolean;
      };
      is_head_of_media: {
        Args: Record<PropertyKey, never>;
        Returns: boolean;
      };
      is_assigned_to_task: {
        Args: { p_task_id: string };
        Returns: boolean;
      };
      has_project_access: {
        Args: { p_project_id: string };
        Returns: boolean;
      };
      log_workspace_activity: {
        Args: {
          p_entity_type: string;
          p_entity_id: string;
          p_action: string;
          p_details?: Json | null;
        };
        Returns: undefined;
      };
      get_workspace_shell_counts: {
        Args: Record<PropertyKey, never>;
        Returns: Array<{
          active_tasks: number;
          pending_approvals: number;
          unread_notifications: number;
        }>;
      };
    };
    Enums: {
      [_ in never]: never;
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
};

export type ProfileRow = Database["public"]["Tables"]["profiles"]["Row"];
export type ProjectRow = Database["public"]["Tables"]["projects"]["Row"];
export type TaskRow = Database["public"]["Tables"]["tasks"]["Row"];
export type TaskAssignmentRow =
  Database["public"]["Tables"]["task_assignments"]["Row"];
export type TaskReviewRow = Database["public"]["Tables"]["task_reviews"]["Row"];
export type TaskStatusHistoryRow =
  Database["public"]["Tables"]["task_status_history"]["Row"];
export type TaskResourceRow =
  Database["public"]["Tables"]["task_resources"]["Row"];
export type TaskChecklistRow =
  Database["public"]["Tables"]["task_checklists"]["Row"];
export type ActivityLogRow =
  Database["public"]["Tables"]["activity_logs"]["Row"];
export type NotificationRow =
  Database["public"]["Tables"]["notifications"]["Row"];
export type TaskDependencyRow =
  Database["public"]["Tables"]["task_dependencies"]["Row"];
export type BriefTemplateRow =
  Database["public"]["Tables"]["brief_templates"]["Row"];
export type TaskCommentRow =
  Database["public"]["Tables"]["task_comments"]["Row"];
export type StorageFileRow =
  Database["public"]["Tables"]["storage_files"]["Row"];
export type NotificationPreferenceRow =
  Database["public"]["Tables"]["notification_preferences"]["Row"];
export type WorkspaceSettingsRow =
  Database["public"]["Tables"]["workspace_settings"]["Row"];
export type WorkspaceAssetRow =
  Database["public"]["Tables"]["workspace_assets"]["Row"];
