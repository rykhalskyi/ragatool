export interface AgentToolCall {
  id: string;
  name: string;
  arguments: unknown;
  status: 'success' | 'error' | string;
  result_preview: string;
}

export interface AgentChatResponse {
  message: string;
  model: string;
  tool_calls: AgentToolCall[];
  usage: {
    prompt_tokens: number;
    completion_tokens: number;
    total_tokens: number;
  };
  warnings: string[];
}

export interface AgentChatHistoryMessage {
  role: 'user' | 'assistant';
  content: string;
}

export interface AgentChatRequest {
  message: string;
  history: AgentChatHistoryMessage[];
  collection_id: string | null;
  collection_name: string | null;
}

export interface AgentStreamEvent {
  type: 'start' | 'tool_call' | 'tool_result' | 'answer' | 'done' | 'error';
  id?: string;
  name?: string;
  arguments?: unknown;
  status?: string;
  result_preview?: string;
  message?: string;
  model?: string;
  usage?: AgentChatResponse['usage'];
  warnings?: string[];
}

export type AgentMessageRole = 'user' | 'assistant' | 'tool' | 'warning' | 'error';

export interface AgentMessage {
  id: string;
  role: AgentMessageRole;
  content: string;
  createdAt: number;
  toolCall?: AgentToolCall;
  toolCalls?: AgentToolCall[];
  warnings?: string[];
}

export interface AgentChat {
  id: string;
  title: string;
  createdAt: number;
  updatedAt: number;
  messages: AgentMessage[];
}

export interface AgentCollectionContext {
  id: string;
  name: string;
}
