#ifndef THREADCONTROLLER_H_
#define THREADCONTROLLER_H_

#include "protocol_controller.h"
#include "IThreadStackState.h"

class ThreadController : public IProtocolController, public IThreadStackState
{
private:
public:
    /**
     * @brief Register eventfd VFS, configure and start the OpenThread stack
     *        and the border router.
     *
     * @return `ESP_OK` on success
     */
    esp_err_t start() override;

    /**
     * @brief Gracefully detach from the Thread network, disable IPv6,
     *        and stop the OpenThread stack.
     *
     * @return `ESP_OK` on success
     */
    esp_err_t stop() override;

    /**
     * @brief Query whether the OpenThread stack is currently running.
     *
     * @return true if running
     */
    bool isRunning() override;

    /**
     * @brief Hardware-resets the CC2652 via the RST pin.
     *
     *        Pure hardware pulse — does not touch OpenThread stack state.
     *        The Spinel driver already handles unsolicited RCP resets (see
     *        `rcpFailureHandler`), so the stack resynchronises on its own.
     *
     * @return `ESP_OK`
     */
    esp_err_t resetRcp() override;

    /**
     * @brief Erase the Thread dataset/settings and return to a clean state.
     *
     * @return `ESP_OK` on success
     */
    esp_err_t factoryReset() override;

    /**
     * @brief The CC2652 has no RCP-hosted LED in Thread/OpenThread mode.
     *
     * @return `ESP_ERR_NOT_SUPPORTED`
     */
    esp_err_t setRcpLed(bool ledState) override;

private:
    bool threadActive;

    /** @brief Hardware-resets the CC2652 via the RST pin on RCP failure. */
    static void rcpFailureHandler();

    /** @brief Signals `aContext` (a SemaphoreHandle_t) once otThreadDetachGracefully() completes. */
    static void handleDetachGracefully(void* aContext);
};

#endif // THREADCONTROLLER_H_