import { API_TIMEOUT } from './config.js';

/**
 * Sends an HTTP request through the shared jQuery transport.
 *
 * The returned jqXHR is thenable and keeps jQuery's done/fail callbacks
 * available while callers are migrated to async/await. Set `logFailure` to
 * false when the caller handles a failure and does not need a console log.
 */
export function apiRequest(options) {
  if (!options || typeof options.url !== 'string' || !options.url) {
    throw new TypeError('An API request requires a URL');
  }

  const { logFailure = true, ...ajaxOptions } = options;
  if (typeof logFailure !== 'boolean') {
    throw new TypeError('logFailure must be a boolean');
  }

  const request = $.ajax({
    timeout: API_TIMEOUT,
    ...ajaxOptions,
  });

  if (logFailure) {
    request.fail((jqXHR, textStatus) => {
      _logApiFailure(ajaxOptions, jqXHR, textStatus);
    });
  }

  return request;
}

export function apiGet(endpoint, options = {}) {
  return apiRequest({
    ...options,
    url: endpoint,
    method: 'GET',
    dataType: options.dataType ?? 'json',
  });
}

export function apiPost(endpoint, data = {}, options = {}) {
  return apiRequest({
    ...options,
    url: endpoint,
    method: 'POST',
    contentType: options.contentType ?? 'application/json',
    dataType: options.dataType ?? 'json',
    data: JSON.stringify(data),
  });
}

export function apiPut(endpoint, data = {}, options = {}) {
  return apiRequest({
    ...options,
    url: endpoint,
    method: 'PUT',
    contentType: options.contentType ?? 'application/json',
    dataType: options.dataType ?? 'json',
    data: JSON.stringify(data),
  });
}

export function apiDelete(endpoint, options = {}) {
  return apiRequest({
    ...options,
    url: endpoint,
    method: 'DELETE',
    dataType: options.dataType ?? 'json',
  });
}

function _logApiFailure(options, jqXHR, textStatus) {
  const method = (options.method || options.type || 'GET').toUpperCase();
  const endpoint = options.url.split(/[?#]/, 1)[0];

  console.error(`API request failed: ${method} ${endpoint}`, {
    status: jqXHR.status,
    statusText: jqXHR.statusText || textStatus,
  });
}
