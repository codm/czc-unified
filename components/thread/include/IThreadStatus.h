#ifndef ITHREADSTATUS_H_
#define ITHREADSTATUS_H_

#include <cstdint>
#include <expected>

#include "openthread/border_agent.h"
#include "openthread/dataset.h"
#include "openthread/error.h"
#include "openthread/ip6.h"
#include "openthread/thread.h"

#include "threadTypes.h"   // NodeInfo, Properties, Topology

class IThreadStatus {
public:
    virtual ~IThreadStatus() = default;

    [[nodiscard]] virtual std::expected<otDeviceRole, otError>    role() const = 0;
    [[nodiscard]] virtual std::expected<otIp6Address, otError>    rloc() const = 0;
    [[nodiscard]] virtual std::expected<uint16_t, otError>        rloc16() const = 0;
    [[nodiscard]] virtual std::expected<otExtAddress, otError>    extAddress() const = 0;
    [[nodiscard]] virtual std::expected<otNetworkName, otError>   networkName() const = 0;
    [[nodiscard]] virtual std::expected<otLeaderData, otError>    leaderData() const = 0;
    [[nodiscard]] virtual std::expected<uint8_t, otError>         routerCount() const = 0;
    [[nodiscard]] virtual std::expected<otExtendedPanId, otError> extPanId() const = 0;
    [[nodiscard]] virtual std::expected<otBorderAgentId, otError> borderAgentId() const = 0;

    [[nodiscard]] virtual std::expected<NodeInfo, otError>   nodeInfo() const = 0;
    [[nodiscard]] virtual std::expected<Properties, otError> properties() const = 0;
    [[nodiscard]] virtual std::expected<Topology, otError>   topology() const = 0;
};
};

#endif // ITHREADSTATUS_H_