import { Injectable, computed, signal } from '@angular/core';
import { getApiUrl } from '../../environments/runtime-config';
import { LlmProfile } from '../settings/llm-profiles/llm-profile.models';
import { LlmProfilesService } from '../settings/llm-profiles/llm-profiles.service';
import {
  AgentChat,
  AgentChatHistoryMessage,
  AgentChatRequest,
  AgentMessage,
  AgentStreamEvent,
  AgentToolCall,
} from './agent.models';
import { CurrentCollectionService } from './current-collection.service';

const CHATS_KEY = 'ragatool.agent.chats.v1';
const ACTIVE_CHAT_KEY = 'ragatool.agent.active-chat.v1';
const MAX_CHATS = 50;
const MAX_MESSAGES_PER_CHAT = 200;
const MAX_HISTORY_MESSAGES = 20;

function newId(): string {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) {
    return crypto.randomUUID();
  }
  return `${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

@Injectable({ providedIn: 'root' })
export class AgentService {
  private readonly _chats = signal<AgentChat[]>([]);
  private readonly _activeChatId = signal<string | null>(null);
  private readonly _isSending = signal(false);
  private readonly _profiles = signal<LlmProfile[]>([]);

  readonly chats = this._chats.asReadonly();
  readonly activeChatId = this._activeChatId.asReadonly();
  readonly isSending = this._isSending.asReadonly();
  readonly profiles = this._profiles.asReadonly();

  readonly activeChat = computed(
    () => this._chats().find((chat) => chat.id === this._activeChatId()) ?? null
  );
  readonly messages = computed(() => this.activeChat()?.messages ?? []);
  readonly activeProfile = computed(
    () => this._profiles().find((profile) => profile.is_active) ?? null
  );

  private abortController: AbortController | null = null;
  private cancelled = false;

  constructor(
    private readonly llmProfiles: LlmProfilesService,
    private readonly currentCollection: CurrentCollectionService
  ) {
    this.restoreChats();
    void this.loadProfiles();
  }

  newChat(): void {
    const now = Date.now();
    const chat: AgentChat = {
      id: newId(),
      title: 'New chat',
      createdAt: now,
      updatedAt: now,
      messages: [],
    };
    this._chats.update((chats) => [...chats, chat].slice(-MAX_CHATS));
    this._activeChatId.set(chat.id);
    this.persistChats();
  }

  selectChat(id: string): void {
    if (!this._chats().some((chat) => chat.id === id)) {
      return;
    }
    this._activeChatId.set(id);
    this.persistChats();
  }

  deleteChat(id: string): void {
    const remaining = this._chats().filter((chat) => chat.id !== id);
    this._chats.set(remaining);
    if (this._activeChatId() === id) {
      this._activeChatId.set(remaining.length ? remaining[remaining.length - 1].id : null);
    }
    if (remaining.length === 0) {
      this.newChat();
      return;
    }
    this.persistChats();
  }

  async loadProfiles(): Promise<void> {
    try {
      this._profiles.set(await this.llmProfiles.listProfiles());
    } catch {
      this._profiles.set([]);
    }
  }

  async send(text: string): Promise<void> {
    const content = text.trim();
    if (!content || this._isSending()) {
      return;
    }

    let chat = this.activeChat();
    if (!chat) {
      this.newChat();
      chat = this.activeChat();
    }
    if (!chat) {
      return;
    }

    const chatId = chat.id;
    const history: AgentChatHistoryMessage[] = chat.messages
      .filter((message) => message.role === 'user' || message.role === 'assistant')
      .slice(-MAX_HISTORY_MESSAGES)
      .map((message) => ({
        role: message.role as 'user' | 'assistant',
        content: message.content,
      }));

    this.appendMessage(chatId, {
      id: newId(),
      role: 'user',
      content,
      createdAt: Date.now(),
    });

    const selectedCollection = this.currentCollection.collection();
    const request: AgentChatRequest = {
      message: content,
      history,
      collection_id: selectedCollection?.id ?? null,
      collection_name: selectedCollection?.name ?? null,
    };

    const controller = new AbortController();
    this.abortController = controller;
    this.cancelled = false;
    this._isSending.set(true);

    try {
      const response = await fetch(`${getApiUrl()}/agent/chat/stream`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(request),
        credentials: 'include',
        signal: controller.signal,
      });
      if (!response.ok) {
        throw new Error(await this.httpError(response));
      }
      if (!response.body) {
        throw new Error('The agent returned an empty response.');
      }
      await this.consumeStream(chatId, response.body);
    } catch (error) {
      if (this.cancelled || this.isAbortError(error)) {
        this.appendMessage(chatId, {
          id: newId(),
          role: 'warning',
          content: 'Request cancelled.',
          createdAt: Date.now(),
        });
        this.finalizeRunningToolCalls(chatId, 'cancelled');
      } else {
        this.appendMessage(chatId, {
          id: newId(),
          role: 'error',
          content: this.errorMessage(error),
          createdAt: Date.now(),
        });
        this.finalizeRunningToolCalls(chatId, 'error');
      }
    } finally {
      if (this.abortController === controller) {
        this.abortController = null;
      }
      this._isSending.set(false);
    }
  }

  cancel(): void {
    if (!this.abortController) {
      return;
    }
    this.cancelled = true;
    this.abortController.abort();
    this.abortController = null;
  }

  private async consumeStream(
    chatId: string,
    body: ReadableStream<Uint8Array>
  ): Promise<void> {
    const reader = body.getReader();
    const decoder = new TextDecoder();
    let buffer = '';
    try {
      while (true) {
        const { value, done } = await reader.read();
        if (done) {
          break;
        }
        buffer += decoder.decode(value, { stream: true });
        buffer = this.drainEvents(chatId, buffer);
      }
      buffer += decoder.decode();
      if (buffer.trim()) {
        this.drainEvents(chatId, `${buffer}\n\n`);
      }
    } finally {
      reader.releaseLock();
    }
  }

  private drainEvents(chatId: string, buffer: string): string {
    let index = buffer.indexOf('\n\n');
    while (index !== -1) {
      const frame = buffer.slice(0, index);
      buffer = buffer.slice(index + 2);
      this.handleFrame(chatId, frame);
      index = buffer.indexOf('\n\n');
    }
    return buffer;
  }

  private handleFrame(chatId: string, frame: string): void {
    for (const line of frame.split('\n')) {
      const trimmed = line.trim();
      if (!trimmed.startsWith('data:')) {
        continue;
      }
      const payload = trimmed.slice(5).trim();
      if (!payload) {
        continue;
      }
      let event: AgentStreamEvent;
      try {
        event = JSON.parse(payload) as AgentStreamEvent;
      } catch {
        continue;
      }
      this.applyEvent(chatId, event);
    }
  }

  private applyEvent(chatId: string, event: AgentStreamEvent): void {
    switch (event.type) {
      case 'tool_call':
        this.appendToolCall(chatId, event);
        break;
      case 'tool_result':
        this.updateToolCall(chatId, event);
        break;
      case 'answer':
        this.appendMessage(chatId, {
          id: newId(),
          role: 'assistant',
          content:
            event.message?.trim() || 'The agent returned an empty response.',
          createdAt: Date.now(),
          warnings: event.warnings ?? [],
        });
        break;
      case 'error':
        this.appendMessage(chatId, {
          id: newId(),
          role: 'error',
          content: event.message?.trim() || 'The agent request failed.',
          createdAt: Date.now(),
        });
        this.finalizeRunningToolCalls(chatId, 'error');
        break;
      case 'done':
        this.finalizeRunningToolCalls(chatId, 'error');
        break;
      default:
        break;
    }
  }

  private appendToolCall(chatId: string, event: AgentStreamEvent): void {
    const toolCall: AgentToolCall = {
      id: event.id ?? newId(),
      name: event.name ?? 'unknown',
      arguments: event.arguments ?? {},
      status: event.status ?? 'running',
      result_preview: event.result_preview ?? '',
    };
    this.appendMessage(chatId, {
      id: newId(),
      role: 'tool',
      content: '',
      createdAt: Date.now(),
      toolCall,
    });
  }

  private updateToolCall(chatId: string, event: AgentStreamEvent): void {
    const callId = event.id;
    if (!callId) {
      return;
    }
    this._chats.update((chats) =>
      chats.map((chat) => {
        if (chat.id !== chatId) {
          return chat;
        }
        let changed = false;
        const messages = chat.messages.map((message) => {
          if (message.role !== 'tool' || message.toolCall?.id !== callId) {
            return message;
          }
          changed = true;
          return {
            ...message,
            toolCall: {
              ...message.toolCall,
              name: event.name ?? message.toolCall.name,
              status: event.status ?? message.toolCall.status,
              result_preview:
                event.result_preview ?? message.toolCall.result_preview,
            },
          };
        });
        return changed
          ? { ...chat, updatedAt: Date.now(), messages }
          : chat;
      })
    );
    this.persistChats();
  }

  /**
   * Mark any tool call that never received a result as finished, so a cancelled
   * or failed stream cannot leave a "running" badge stuck in the transcript
   * (and in local storage across reloads).
   */
  private finalizeRunningToolCalls(chatId: string, status: string): void {
    let changedAny = false;
    this._chats.update((chats) =>
      chats.map((chat) => {
        if (chat.id !== chatId) {
          return chat;
        }
        let changed = false;
        const messages = chat.messages.map((message) => {
          if (message.role !== 'tool' || message.toolCall?.status !== 'running') {
            return message;
          }
          changed = true;
          return {
            ...message,
            toolCall: {
              ...message.toolCall,
              status,
            },
          };
        });
        if (!changed) {
          return chat;
        }
        changedAny = true;
        return { ...chat, updatedAt: Date.now(), messages };
      })
    );
    if (changedAny) {
      this.persistChats();
    }
  }

  private isAbortError(error: unknown): boolean {
    return (
      error instanceof DOMException
        ? error.name === 'AbortError'
        : error instanceof Error && error.name === 'AbortError'
    );
  }

  private async httpError(response: Response): Promise<string> {
    try {
      const data = (await response.json()) as { detail?: unknown };
      if (typeof data.detail === 'string' && data.detail.trim()) {
        return data.detail;
      }
    } catch {
      // Ignore non-JSON error bodies.
    }
    return `The agent request failed (HTTP ${response.status}).`;
  }

  private appendMessage(chatId: string, message: AgentMessage): void {
    this._chats.update((chats) =>
      chats.map((chat) => {
        if (chat.id !== chatId) {
          return chat;
        }
        const messages = [...chat.messages, message].slice(-MAX_MESSAGES_PER_CHAT);
        const title =
          chat.title === 'New chat' && message.role === 'user'
            ? this.titleFrom(message.content)
            : chat.title;
        return {
          ...chat,
          title,
          updatedAt: Date.now(),
          messages,
        };
      })
    );
    this.persistChats();
  }

  private titleFrom(text: string): string {
    const collapsed = text.replace(/\s+/g, ' ').trim();
    return collapsed.length <= 60 ? collapsed : `${collapsed.slice(0, 57)}...`;
  }

  private errorMessage(error: unknown): string {
    if (error instanceof TypeError) {
      return 'Could not reach Ragatool. Check that the backend is running.';
    }
    if (error instanceof Error && error.message.trim()) {
      return error.message;
    }
    return 'The agent request failed unexpectedly.';
  }

  private restoreChats(): void {
    try {
      const raw = localStorage.getItem(CHATS_KEY);
      const parsed = raw ? (JSON.parse(raw) as AgentChat[]) : [];
      if (Array.isArray(parsed) && parsed.length > 0) {
        const chats = parsed
          .filter((chat) => chat && typeof chat.id === 'string')
          .slice(-MAX_CHATS)
          .map((chat) => ({
            ...chat,
            messages: Array.isArray(chat.messages)
              ? chat.messages.slice(-MAX_MESSAGES_PER_CHAT)
              : [],
          }));
        this._chats.set(chats);
        const active = localStorage.getItem(ACTIVE_CHAT_KEY);
        const activeExists = chats.some((chat) => chat.id === active);
        this._activeChatId.set(activeExists ? active : chats[chats.length - 1].id);
        return;
      }
    } catch {
      // Fall through to a fresh chat.
    }
    this.newChat();
  }

  private persistChats(): void {
    const sanitized = this._chats()
      .slice(-MAX_CHATS)
      .map((chat) => ({
        ...chat,
        messages: chat.messages.slice(-MAX_MESSAGES_PER_CHAT),
      }));

    try {
      localStorage.setItem(CHATS_KEY, JSON.stringify(sanitized));
      if (this._activeChatId()) {
        localStorage.setItem(ACTIVE_CHAT_KEY, this._activeChatId() as string);
      }
    } catch {
      // Ignore quota/availability errors; history remains in memory.
    }
  }
}
