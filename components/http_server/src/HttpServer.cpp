#include "HttpServer.h"
#include "esp_check.h"

HttpServer::~HttpServer()
{
    if (handle) {
        httpd_stop(handle);
    }
}

void HttpServer::addApiModule(IApiModule *apiModule)
{
    for (const Route& route : apiModule->routes()) {
        httpd_uri_t uri {
            .uri = route.uri,
            .method = route.method,
            .handler = route.handler,
            .user_ctx = route.ctx,
        };
        server_routes.push_back(uri);
    }
}

esp_err_t HttpServer::start()
{
    httpd_config_t config   = HTTPD_DEFAULT_CONFIG();
    config.max_uri_handlers = server_routes.size();
    config.uri_match_fn     = httpd_uri_match_wildcard;
    config.stack_size       = 8 * 1024;

    ESP_RETURN_ON_ERROR(httpd_start(&handle, &config), TAG, "httpd_start failed");
    for (const httpd_uri_t& route : server_routes) {
        ESP_RETURN_ON_ERROR(httpd_register_uri_handler(handle, &route), TAG, "register %s failed", route.uri);
    }
    return ESP_OK;
}