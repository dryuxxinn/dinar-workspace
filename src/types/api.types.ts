export interface PaginationMeta {
  page: number;
  limit: number;
  total: number;
  total_pages: number;
}

export interface ApiSuccessResponse<T> {
  data: T;
  meta?: {
    message?: string;
  };
  pagination?: PaginationMeta;
}

export interface ApiErrorResponse {
  error: {
    code: string;
    message: string;
  };
}
