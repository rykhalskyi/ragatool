/* generated using openapi-typescript-codegen -- do not edit */
/* istanbul ignore file */
/* tslint:disable */
/* eslint-disable */
import type { AgentToolCallOut } from './AgentToolCallOut';
import type { AgentUsage } from './AgentUsage';
export type AgentChatResponse = {
    message: string;
    model: string;
    tool_calls?: Array<AgentToolCallOut>;
    usage?: AgentUsage;
    warnings?: Array<string>;
};

