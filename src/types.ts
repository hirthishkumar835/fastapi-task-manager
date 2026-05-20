export interface Task {
  id: number;
  user_id: number;
  title: string;
  description: string;
  completed: boolean;
  created_at: string;
}

export interface AuthResponse {
  access_token: string;
  token_type: string;
  user?: {
    id: number;
    username: string;
  };
}

export interface TaskListResponse {
  total: number;
  limit: number;
  offset: number;
  tasks: Task[];
}
