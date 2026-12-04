import { API_TIMEOUT } from "./config.js";

/**
 * Sends an HTTP request through the shared jQuery transport.
 *
 * The returned jqXHR is thenable and keeps jQuery's done/fail callbacks
 * available while callers are migrated to async/await.
 */
export function apiRequest(options) {
    if (!options || typeof options.url !== "string" || !options.url) {
        throw new TypeError("An API request requires a URL");
    }

    const request = $.ajax({
        timeout: API_TIMEOUT,
        ...options
    });

    request.fail((error) => {
        handleApiError(error, options.url);
    });

    return request;
}

export function apiGet(endpoint, options = {}) {
    return apiRequest({
        ...options,
        url: endpoint,
        method: "GET",
        dataType: options.dataType ?? "json"
    });
}

export function apiPost(endpoint, data = {}, options = {}) {
    return apiRequest({
        ...options,
        url: endpoint,
        method: "POST",
        contentType: options.contentType ?? "application/json",
        dataType: options.dataType ?? "json",
        data: JSON.stringify(data)
    });
}

export function apiPut(endpoint, data = {}, options = {}) {
    return apiRequest({
        ...options,
        url: endpoint,
        method: "PUT",
        contentType: options.contentType ?? "application/json",
        dataType: options.dataType ?? "json",
        data: JSON.stringify(data)
    });
}

export function apiDelete(endpoint, options = {}) {
    return apiRequest({
        ...options,
        url: endpoint,
        method: "DELETE",
        dataType: options.dataType ?? "json"
    });
}

function handleApiError(error, endpoint) {
    console.error(`API request failed (${endpoint}):`, error);
}
