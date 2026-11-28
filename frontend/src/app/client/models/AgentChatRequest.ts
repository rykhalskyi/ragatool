/* generated using openapi-typescript-codegen -- do not edit */
/* istanbul ignore file */
/* tslint:disable */
/* eslint-disable */
import type { AgentChatHistoryMessage } from './AgentChatHistoryMessage';
export type AgentChatRequest = {
    message: string;
    history?: Array<AgentChatHistoryMessage>;
    collection_name?: (string | null);
};

