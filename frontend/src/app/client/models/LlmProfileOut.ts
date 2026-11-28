/* generated using openapi-typescript-codegen -- do not edit */
/* istanbul ignore file */
/* tslint:disable */
/* eslint-disable */
export type LlmProfileOut = {
    name: string;
    provider: string;
    base_url: string;
    model: string;
    temperature?: number;
    max_tokens?: number;
    connect_timeout_seconds?: number;
    read_timeout_seconds?: number;
    id: string;
    api_key_masked: string;
    is_active: boolean;
    created_at: string;
    updated_at?: (string | null);
};

