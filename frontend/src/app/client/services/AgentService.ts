/* generated using openapi-typescript-codegen -- do not edit */
/* istanbul ignore file */
/* tslint:disable */
/* eslint-disable */
import type { AgentChatRequest } from '../models/AgentChatRequest';
import type { AgentChatResponse } from '../models/AgentChatResponse';
import type { LlmProfileActivate } from '../models/LlmProfileActivate';
import type { LlmProfileCreate } from '../models/LlmProfileCreate';
import type { LlmProfileOut } from '../models/LlmProfileOut';
import type { LlmProfileTestResult } from '../models/LlmProfileTestResult';
import type { LlmProfileUpdate } from '../models/LlmProfileUpdate';
import type { LlmProviderOut } from '../models/LlmProviderOut';
import type { CancelablePromise } from '../core/CancelablePromise';
import { OpenAPI } from '../core/OpenAPI';
import { request as __request } from '../core/request';
export class AgentService {
    /**
     * List Providers
     * @returns LlmProviderOut Successful Response
     * @throws ApiError
     */
    public static listProvidersAgentProvidersGet(): CancelablePromise<Array<LlmProviderOut>> {
        return __request(OpenAPI, {
            method: 'GET',
            url: '/agent/providers',
        });
    }
    /**
     * List Profiles
     * @returns LlmProfileOut Successful Response
     * @throws ApiError
     */
    public static listProfilesAgentProfilesGet(): CancelablePromise<Array<LlmProfileOut>> {
        return __request(OpenAPI, {
            method: 'GET',
            url: '/agent/profiles',
        });
    }
    /**
     * Create Profile
     * @param requestBody
     * @returns LlmProfileOut Successful Response
     * @throws ApiError
     */
    public static createProfileAgentProfilesPost(
        requestBody: LlmProfileCreate,
    ): CancelablePromise<LlmProfileOut> {
        return __request(OpenAPI, {
            method: 'POST',
            url: '/agent/profiles',
            body: requestBody,
            mediaType: 'application/json',
            errors: {
                422: `Validation Error`,
            },
        });
    }
    /**
     * Update Profile
     * @param profileId
     * @param requestBody
     * @returns LlmProfileOut Successful Response
     * @throws ApiError
     */
    public static updateProfileAgentProfilesProfileIdPatch(
        profileId: string,
        requestBody: LlmProfileUpdate,
    ): CancelablePromise<LlmProfileOut> {
        return __request(OpenAPI, {
            method: 'PATCH',
            url: '/agent/profiles/{profile_id}',
            path: {
                'profile_id': profileId,
            },
            body: requestBody,
            mediaType: 'application/json',
            errors: {
                422: `Validation Error`,
            },
        });
    }
    /**
     * Delete Profile
     * @param profileId
     * @returns void
     * @throws ApiError
     */
    public static deleteProfileAgentProfilesProfileIdDelete(
        profileId: string,
    ): CancelablePromise<void> {
        return __request(OpenAPI, {
            method: 'DELETE',
            url: '/agent/profiles/{profile_id}',
            path: {
                'profile_id': profileId,
            },
            errors: {
                422: `Validation Error`,
            },
        });
    }
    /**
     * Activate Profile
     * @param profileId
     * @param requestBody
     * @returns LlmProfileOut Successful Response
     * @throws ApiError
     */
    public static activateProfileAgentProfilesProfileIdActivatePost(
        profileId: string,
        requestBody: LlmProfileActivate,
    ): CancelablePromise<LlmProfileOut> {
        return __request(OpenAPI, {
            method: 'POST',
            url: '/agent/profiles/{profile_id}/activate',
            path: {
                'profile_id': profileId,
            },
            body: requestBody,
            mediaType: 'application/json',
            errors: {
                422: `Validation Error`,
            },
        });
    }
    /**
     * Test Profile
     * @param profileId
     * @returns LlmProfileTestResult Successful Response
     * @throws ApiError
     */
    public static testProfileAgentProfilesProfileIdTestPost(
        profileId: string,
    ): CancelablePromise<LlmProfileTestResult> {
        return __request(OpenAPI, {
            method: 'POST',
            url: '/agent/profiles/{profile_id}/test',
            path: {
                'profile_id': profileId,
            },
            errors: {
                422: `Validation Error`,
            },
        });
    }
    /**
     * Chat
     * @param requestBody
     * @returns AgentChatResponse Successful Response
     * @throws ApiError
     */
    public static chatAgentChatPost(
        requestBody: AgentChatRequest,
    ): CancelablePromise<AgentChatResponse> {
        return __request(OpenAPI, {
            method: 'POST',
            url: '/agent/chat',
            body: requestBody,
            mediaType: 'application/json',
            errors: {
                422: `Validation Error`,
            },
        });
    }
}
