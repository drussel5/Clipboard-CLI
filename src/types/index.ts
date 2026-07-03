export interface User {
  id: string;
  username: string;
  password_hash: string;
  created_at: string;
}

export interface Snippet {
  id: string;
  user_id: string;
  title: string;
  content: string;
  language: string | null;
  tags: string;
  created_at: string;
  updated_at: string;
}

export interface Secret {
  id: string;
  user_id: string;
  key: string;
  encrypted_value: string;
  iv: string;
  auth_tag: string;
  created_at: string;
  updated_at: string;
}

export interface ShareLink {
  id: string;
  token: string;
  snippet_id: string;
  user_id: string;
  expires_at: string;
  created_at: string;
  view_count: number;
  max_views: number | null;
}

export interface JwtPayload {
  userId: string;
  username: string;
}

export interface ApiResponse<T = unknown> {
  success: boolean;
  data?: T;
  error?: string;
  meta?: Record<string, unknown>;
}

export interface PaginationParams {
  page: number;
  limit: number;
}

export interface SnippetCreateInput {
  title: string;
  content: string;
  language?: string;
  tags?: string[];
}

export interface SnippetUpdateInput {
  title?: string;
  content?: string;
  language?: string;
  tags?: string[];
}

export interface SecretCreateInput {
  key: string;
  value: string;
}

export interface ShareLinkCreateInput {
  snippet_id: string;
  expires_in_hours?: number;
  max_views?: number;
}
