/* generated using openapi-typescript-codegen -- do not edit */
/* istanbul ignore file */
/* tslint:disable */
/* eslint-disable */
import type { TokenCreate } from '../models/TokenCreate';
import type { TokenCreated } from '../models/TokenCreated';
import type { TokenOut } from '../models/TokenOut';
import type { CancelablePromise } from '../core/CancelablePromise';
import { OpenAPI } from '../core/OpenAPI';
import { request as __request } from '../core/request';
export class TokensService {
    /**
     * List Tokens
     * @returns TokenOut Successful Response
     * @throws ApiError
     */
    public static listTokensTokensGet(): CancelablePromise<Array<TokenOut>> {
        return __request(OpenAPI, {
            method: 'GET',
            url: '/tokens',
        });
    }
    /**
     * Create Token
     * @param requestBody
     * @returns TokenCreated Successful Response
     * @throws ApiError
     */
    public static createTokenTokensPost(
        requestBody: TokenCreate,
    ): CancelablePromise<TokenCreated> {
        return __request(OpenAPI, {
            method: 'POST',
            url: '/tokens',
            body: requestBody,
            mediaType: 'application/json',
            errors: {
                422: `Validation Error`,
            },
        });
    }
    /**
     * Revoke Token
     * @param tokenId
     * @returns void
     * @throws ApiError
     */
    public static revokeTokenTokensTokenIdDelete(
        tokenId: string,
    ): CancelablePromise<void> {
        return __request(OpenAPI, {
            method: 'DELETE',
            url: '/tokens/{token_id}',
            path: {
                'token_id': tokenId,
            },
            errors: {
                422: `Validation Error`,
            },
        });
    }
}
