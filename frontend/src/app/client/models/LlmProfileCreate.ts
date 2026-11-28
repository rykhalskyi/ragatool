/* generated using openapi-typescript-codegen -- do not edit */
/* istanbul ignore file */
/* tslint:disable */
/* eslint-disable */
export type LlmProfileCreate = {
    name: string;
    provider: string;
    base_url: string;
    model: string;
    temperature?: number;
    max_tokens?: number;
    connect_timeout_seconds?: number;
    read_timeout_seconds?: number;
    api_key: string;
    is_active?: boolean;
};

