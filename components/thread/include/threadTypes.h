#ifndef THREADTYPES_H_
#define THREADTYPES_H_

#include <cstdint>
#include <optional>
#include <string>
#include <variant>
#include <vector>

#include "openthread/border_agent.h"
#include "openthread/dataset.h"
#include "openthread/ip6.h"
#include "openthread/netdiag.h"
#include "openthread/thread.h"

enum class DatasetType : uint8_t {
    Active,
    Pending,
};

enum class DatasetWriteResult : uint8_t {
    Updated,
    Created,
};

struct NodeInfo {
    otDeviceRole    role;
    uint8_t         routerCount;
    uint16_t        rloc16;
    otExtendedPanId extPanId;
    otExtAddress    extAddress;
    otIp6Address    rlocAddress;
    otLeaderData    leaderData;
    otNetworkName   networkName;
};

struct Ipv6Properties {
    otIp6Address linkLocalAddress;
    otIp6Address routingLocalAddress;
    otIp6Address meshLocalAddress;
    otIp6Prefix  meshLocalPrefix;
};

struct NetworkProperties {
    otNetworkName   name;
    otPanId         panId;
    uint32_t        partitionId;
    otExtendedPanId extPanId;
    otBorderAgentId borderAgentId;
};

struct StackProperties {
    std::string  version;
    int          apiVersion;
    otDeviceRole role;
    otPskc       pskc;
};

struct RcpProperties {
    uint8_t      channel;
    otExtAddress eui64;
    int8_t       txPower;
    std::string  version;
};

struct Properties {
    Ipv6Properties    ipv6;
    NetworkProperties network;
    StackProperties   stack;
    RcpProperties     rcp;
};

struct DiscoveredNetwork {
    uint16_t        id;
    otNetworkName   networkName;
    otExtendedPanId extPanId;
    otPanId         panId;
    otExtAddress    extAddress;
    uint8_t         channel;
    int8_t          rssi;
    uint8_t         lqi;
};

struct NodeDiagnostics {
    uint16_t                      rloc16;
    std::vector<otNetworkDiagTlv> tlvs;
};

using Topology = std::vector<NodeDiagnostics>;

struct PrefixConfig {
    otIp6Prefix prefix;
    bool        defaultRoute;
};

struct FormParams {
    otNetworkName               networkName;
    uint8_t                     channel;
    otPanId                     panId;
    otExtendedPanId             extPanId;
    otNetworkKey                networkKey;
    std::optional<PrefixConfig> onMeshPrefix;
};

struct JoinWithNetworkKey {
    uint8_t      channel;
    otPanId      panId;
    otNetworkKey networkKey;
};

struct JoinWithPskd {
    std::string pskd;
};

struct JoinParams {
    std::variant<JoinWithNetworkKey, JoinWithPskd> credential;
    PrefixConfig                                   prefix;
};

#endif // THREADTYPES_H_