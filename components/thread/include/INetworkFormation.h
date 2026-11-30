#ifndef INETWORKFORMATION_H_
#define INETWORKFORMATION_H_

#include <expected>
#include <vector>

#include "openthread/commissioner.h"
#include "openthread/error.h"
#include "openthread/ip6.h"

#include "threadTypes.h"

class INetworkFormation {
public:
    virtual ~INetworkFormation() = default;

    /// Destructive: replaces any existing network (Thread off, new active dataset, Thread on).
    [[nodiscard]] virtual std::expected<void, otError> form(const FormParams& params) = 0;

    /// Blocks until the joiner reports a result or the timeout expires (OT_ERROR_RESPONSE_TIMEOUT).
    [[nodiscard]] virtual std::expected<void, otError> join(const JoinParams& params) = 0;

    /// Blocks for the duration of the scan. An empty list is a success.
    [[nodiscard]] virtual std::expected<std::vector<DiscoveredNetwork>, otError> discover() = 0;

    [[nodiscard]] virtual std::expected<void, otError> addOnMeshPrefix(const PrefixConfig& config) = 0;
    [[nodiscard]] virtual std::expected<void, otError> removeOnMeshPrefix(const otIp6Prefix& prefix) = 0;

    /// Toggles only the Thread interface; the stack keeps running (not the same as stop()).
    [[nodiscard]] virtual std::expected<void, otError> setEnabled(bool enabled) = 0;

    [[nodiscard]] virtual std::expected<otCommissionerState, otError> commissionerState() const = 0;
};

#endif // INETWORKFORMATION_H_