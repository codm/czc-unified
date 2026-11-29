#ifndef HTTPSERVER_H_
#define HTTPSERVER_H_

#include <vector>
#include "IApiModule.h"

class HttpServer
{
private:
    static constexpr const char* TAG = "http-server";

    httpd_handle_t handle {nullptr};
    std::vector<httpd_uri_t> server_routes;
public:
    HttpServer();
    ~HttpServer();

    // server must not be copied 
    HttpServer(const HttpServer&) = delete;
    HttpServer& operator=(const HttpServer&) = delete;

    void addApiModule(IApiModule* apiModule);
    esp_err_t start();
};

#endif // HTTPSERVER_H_