#ifndef IAPIMODULE_H_
#define IAPIMODULE_H_

#include <span>
#include "esp_http_server.h"

template <class> struct member_class;
template <class C, class R, class... A>
struct member_class<R (C::*)(A...)> { using type = C; };
template <auto M> using member_class_t = typename member_class<decltype(M)>::type;

struct Route
{
    const char*         uri;
    httpd_method_t      method;
    esp_err_t           (*handler)(httpd_req_t*);
    void*               ctx;

    // factory method for Routes -> creates uri handler parameters from Method parameter 
    // (e.g. Thread.join() gets turned into plain c function pointer using the lambda and parameters)
    template<auto Method>
    static constexpr Route bind(member_class_t<Method>* self, const char* uri, httpd_method_t m) {
        using C = member_class_t<Method>;
        return {uri, m,
                +[](httpd_req_t* r) -> esp_err_t {
                    // Request req{r};
                    return (static_cast<C*>(r->user_ctx)->*Method)(r);
                },
                self};
    }
};

class IApiModule
{
private:
public:
    virtual ~IApiModule() = default;
    virtual std::span<const Route> routes() = 0;
};

#endif // IAPIMODULE_H_