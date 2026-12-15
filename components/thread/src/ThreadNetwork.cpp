#include "ThreadNetwork.h"

#include "esp_openthread.h"
#include "openthread/border_agent.h"
#include "openthread/dataset.h"
#include "openthread/thread.h"
#include "openthread/thread_ftd.h"
#include "openthread/dataset_ftd.h"
#include "openthread/border_router.h"
#include "freertos/task.h"
#include "openthread/server.h"
#include "esp_log.h"

#include "OtLock.h"

#include <cstring>
#include <algorithm>

namespace {
constexpr const char* TAG = "ThreadNetwork";
    
otNetworkName toNetworkName(const char* name)
{
    otNetworkName result{};
    std::strncpy(result.m8, name, OT_NETWORK_NAME_MAX_SIZE);
    return result;
}

} // namespace

ThreadNetwork::ThreadNetwork(const IThreadStackState &stackState)
    : _stackState(stackState), 
    _joinDone(xSemaphoreCreateBinary()), 
    _discoveryDone(xSemaphoreCreateBinary()), 
    _commissionerActive(xSemaphoreCreateBinary())
{
}

ThreadNetwork::~ThreadNetwork()
{
    vSemaphoreDelete(_joinDone);
}

/*----------------------------------------------------------------------
                            IThreadStatus
----------------------------------------------------------------------*/
std::expected<otDeviceRole, otError> ThreadNetwork::role() const
{
    OtLock lock;
    if (!_stackState.isRunning()) 
        return std::unexpected(OT_ERROR_INVALID_STATE);

    return otThreadGetDeviceRole(esp_openthread_get_instance());
}

std::expected<otIp6Address, otError> ThreadNetwork::rloc() const
{
    OtLock lock;
    if (!_stackState.isRunning()) 
        return std::unexpected(OT_ERROR_INVALID_STATE);

    return *otThreadGetRloc(esp_openthread_get_instance());
}

std::expected<uint16_t, otError> ThreadNetwork::rloc16() const
{
    OtLock lock;
    if (!_stackState.isRunning()) 
        return std::unexpected(OT_ERROR_INVALID_STATE);

    return otThreadGetRloc16(esp_openthread_get_instance());
}

std::expected<otExtAddress, otError> ThreadNetwork::extAddress() const
{
    OtLock lock;
    if (!_stackState.isRunning()) 
        return std::unexpected(OT_ERROR_INVALID_STATE);

    return *otLinkGetExtendedAddress(esp_openthread_get_instance());
}

std::expected<otNetworkName, otError> ThreadNetwork::networkName() const
{
    OtLock lock;
    if (!_stackState.isRunning()) 
        return std::unexpected(OT_ERROR_INVALID_STATE);

    return toNetworkName(otThreadGetNetworkName(esp_openthread_get_instance()));
}

std::expected<otLeaderData, otError> ThreadNetwork::leaderData() const
{
    OtLock lock;
    if (!_stackState.isRunning()) 
        return std::unexpected(OT_ERROR_INVALID_STATE);

    otLeaderData data;
    otError ret = otThreadGetLeaderData(esp_openthread_get_instance(), &data);
    if (ret != OT_ERROR_NONE) 
        return std::unexpected(ret);

    return data;
}

std::expected<uint8_t, otError> ThreadNetwork::routerCount() const
{
    OtLock lock;
    if (!_stackState.isRunning()) 
        return std::unexpected(OT_ERROR_INVALID_STATE);

    int8_t max_router_id = otThreadGetMaxRouterId(esp_openthread_get_instance());
    otRouterInfo router_info;
    uint8_t router_number = 0;
    for (uint8_t i = 0; i <= max_router_id; ++i) {
        if (otThreadGetRouterInfo(esp_openthread_get_instance(), i, &router_info) != OT_ERROR_NONE)
            continue;
        ++router_number;
    }

    return router_number;
}

std::expected<otExtendedPanId, otError> ThreadNetwork::extPanId() const
{
    OtLock lock;
    if (!_stackState.isRunning()) 
        return std::unexpected(OT_ERROR_INVALID_STATE);

    return *otThreadGetExtendedPanId(esp_openthread_get_instance());
}

std::expected<otBorderAgentId, otError> ThreadNetwork::borderAgentId() const
{
    OtLock lock;
    if (!_stackState.isRunning()) 
        return std::unexpected(OT_ERROR_INVALID_STATE);

    otBorderAgentId id;
    otError err = otBorderAgentGetId(esp_openthread_get_instance(), &id);
    if (err != OT_ERROR_NONE) 
        return std::unexpected(err);

    return id;
}

std::expected<NodeInfo, otError> ThreadNetwork::nodeInfo() const
{
    OtLock lock;
    if (!_stackState.isRunning()) 
        return std::unexpected(OT_ERROR_INVALID_STATE);

    otInstance* instance {esp_openthread_get_instance()};

    NodeInfo nodeInfo = {};
    otError ret = otThreadGetLeaderData(instance, &nodeInfo.leaderData);
    if (ret != OT_ERROR_NONE) return std::unexpected(ret);

    nodeInfo.role = otThreadGetDeviceRole(instance);
    nodeInfo.rloc16 = otThreadGetRloc16(instance);
    nodeInfo.extAddress = *otLinkGetExtendedAddress(instance);
    nodeInfo.networkName = toNetworkName(otThreadGetNetworkName(instance));
    nodeInfo.extPanId = *otThreadGetExtendedPanId(instance);
    nodeInfo.rlocAddress = *otThreadGetRloc(instance);

    uint8_t maxRouterId = otThreadGetMaxRouterId(instance);
    otRouterInfo routerInfo;
    nodeInfo.routerCount = 0;
    for (uint8_t i = 0; i <= maxRouterId; ++i) {
        if (otThreadGetRouterInfo(instance, i, &routerInfo) != OT_ERROR_NONE)
            continue;
        ++nodeInfo.routerCount;
    }

    return nodeInfo;
}

std::expected<Properties, otError> ThreadNetwork::properties() const
{
    OtLock lock;
    if (!_stackState.isRunning()) 
        return std::unexpected(OT_ERROR_INVALID_STATE);

    otInstance* instance {esp_openthread_get_instance()};

    Ipv6Properties ipv6Properties;
    ipv6Properties.linkLocalAddress = *otThreadGetLinkLocalIp6Address(instance);
    ipv6Properties.routingLocalAddress = *otThreadGetRloc(instance);
    ipv6Properties.meshLocalAddress = *otThreadGetMeshLocalEid(instance);
    memcpy(&ipv6Properties.meshLocalPrefix, otThreadGetMeshLocalPrefix(instance), sizeof(otIp6Prefix));

    NetworkProperties networkProperties;
    networkProperties.name = toNetworkName(otThreadGetNetworkName(instance));
    networkProperties.panId = otLinkGetPanId(instance); 
    networkProperties.partitionId = otThreadGetPartitionId(instance);
    networkProperties.extPanId = *otThreadGetExtendedPanId(instance);
    otBorderAgentGetId(instance, &networkProperties.borderAgentId);

    StackProperties stackProperties;
    stackProperties.version = otGetVersionString();
    stackProperties.apiVersion = OPENTHREAD_API_VERSION;
    stackProperties.role = otThreadGetDeviceRole(instance);
    otThreadGetPskc(instance, &stackProperties.pskc);

    RcpProperties rcpProperties;
    rcpProperties.channel = otLinkGetChannel(instance);
    otLinkGetFactoryAssignedIeeeEui64(instance, &rcpProperties.eui64); 
    otError err = otPlatRadioGetTransmitPower(instance, &rcpProperties.txPower);
    rcpProperties.version = otPlatRadioGetVersionString(instance);
    if (err != OT_ERROR_NONE) return std::unexpected(err);

    return (Properties){.ipv6 = ipv6Properties, .network = networkProperties, .stack = stackProperties, .rcp = rcpProperties};
}

namespace {
constexpr uint8_t    kAllTlvTypes[]        = {0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 14, 15, 16, 17, 19};
constexpr const char* kAllRoutersMulticast = "ff03::2";
constexpr TickType_t kTopologyCollectTime  = pdMS_TO_TICKS(2000);
}

std::expected<Topology, otError> ThreadNetwork::topology() const
{
    // 1. Clear old results and send both requests (under the lock).
    {
        OtLock lock;
        if (!_stackState.isRunning()) {
            return std::unexpected(OT_ERROR_INVALID_STATE);
        }
        otInstance* instance = esp_openthread_get_instance();
        topologyResults.clear();

        otIp6Address self = *otThreadGetRloc(instance);
        otError err = otThreadSendDiagnosticGet(instance, &self, kAllTlvTypes, sizeof(kAllTlvTypes),
                                                &ThreadNetwork::handleDiagnosticResponse,
                                                const_cast<ThreadNetwork*>(this));
        if (err != OT_ERROR_NONE) {
            return std::unexpected(err);
        }

        otIp6Address allRouters;
        err = otIp6AddressFromString(kAllRoutersMulticast, &allRouters);
        if (err != OT_ERROR_NONE) {
            return std::unexpected(err);
        }
        err = otThreadSendDiagnosticGet(instance, &allRouters, kAllTlvTypes, sizeof(kAllTlvTypes),
                                        &ThreadNetwork::handleDiagnosticResponse,
                                        const_cast<ThreadNetwork*>(this));
        if (err != OT_ERROR_NONE) {
            return std::unexpected(err);
        }
    }   // lock released here

    // 2. Wait WITHOUT the lock so the OT task can deliver the responses.
    vTaskDelay(kTopologyCollectTime);

    // 3. Take the results (under the lock).
    OtLock lock;
    Topology result = std::move(topologyResults);
    topologyResults.clear();
    return result;
}

void ThreadNetwork::handleDiagnosticResponse(otError error, otMessage* message,
                                             const otMessageInfo*, void* context)
{
    // Runs in the OT task, which already holds the OT lock.
    if (error != OT_ERROR_NONE) {
        return;
    }
    auto* self = static_cast<ThreadNetwork*>(context);

    NodeDiagnostics node{};
    bool hasRloc16 = false;
    otNetworkDiagIterator iterator = OT_NETWORK_DIAGNOSTIC_ITERATOR_INIT;
    otNetworkDiagTlv tlv;
    while (otThreadGetNextDiagnosticTlv(message, &iterator, &tlv) == OT_ERROR_NONE) {
        if (tlv.mType == OT_NETWORK_DIAGNOSTIC_TLV_SHORT_ADDRESS) {
            node.rloc16 = tlv.mData.mAddr16;
            hasRloc16 = true;
        }
        node.tlvs.push_back(tlv);
    }
    if (!hasRloc16) {
        return;   // no address → we can't place it in the topology
    }

    // The border router answers both requests: replace instead of adding twice.
    auto existing = std::find_if(self->topologyResults.begin(), self->topologyResults.end(),
                                 [&](const NodeDiagnostics& n) { return n.rloc16 == node.rloc16; });
    if (existing != self->topologyResults.end()) {
        *existing = std::move(node);
    } else {
        self->topologyResults.push_back(std::move(node));
    }
}

/*----------------------------------------------------------------------
                            IDatasetManager
----------------------------------------------------------------------*/
std::expected<otOperationalDatasetTlvs, otError> ThreadNetwork::getDataset(DatasetType type) const
{
    OtLock lock;
    if (!_stackState.isRunning()) 
        return std::unexpected(OT_ERROR_INVALID_STATE);

    otInstance* instance {esp_openthread_get_instance()};
    
    otOperationalDatasetTlvs operationalDataset = {};
    otError err {OT_ERROR_NONE};
    if (type == DatasetType::Active) err = otDatasetGetActiveTlvs(instance, &operationalDataset);
    else if (type == DatasetType::Pending) err = otDatasetGetPendingTlvs(instance, &operationalDataset);

    if (err != OT_ERROR_NONE) return std::unexpected(err);
    return operationalDataset;
}

std::expected<DatasetWriteResult, otError> ThreadNetwork::setDataset(DatasetType type,
                                                                     const otOperationalDataset& changes)
{
    OtLock lock;
    if (!_stackState.isRunning()) {
        return std::unexpected(OT_ERROR_INVALID_STATE);
    }
    otInstance* instance = esp_openthread_get_instance();
    const bool isActive  = (type == DatasetType::Active);

    // The active dataset may only be replaced while Thread is disabled.
    if (isActive && otThreadGetDeviceRole(instance) != OT_DEVICE_ROLE_DISABLED) {
        return std::unexpected(OT_ERROR_INVALID_STATE);
    }

    // 1. Load the current dataset as the base for the update.
    otOperationalDatasetTlvs tlvs{};
    otError err = isActive ? otDatasetGetActiveTlvs(instance, &tlvs)
                           : otDatasetGetPendingTlvs(instance, &tlvs);

    // 2. No dataset yet: start from a freshly generated network.
    DatasetWriteResult result = DatasetWriteResult::Updated;
    if (err == OT_ERROR_NOT_FOUND) {
        otOperationalDataset fresh{};
        err = otDatasetCreateNewNetwork(instance, &fresh);
        if (err != OT_ERROR_NONE) {
            return std::unexpected(err);
        }
        otDatasetConvertToTlvs(&fresh, &tlvs);
        result = DatasetWriteResult::Created;
    } else if (err != OT_ERROR_NONE) {
        return std::unexpected(err);
    }

    // 3. Apply only the fields flagged in changes.mComponents.
    err = otDatasetUpdateTlvs(&changes, &tlvs);
    if (err != OT_ERROR_NONE) {
        return std::unexpected(err);
    }

    // 4. Store (OpenThread persists it to NVS).
    err = isActive ? otDatasetSetActiveTlvs(instance, &tlvs)
                   : otDatasetSetPendingTlvs(instance, &tlvs);
    if (err != OT_ERROR_NONE) {
        return std::unexpected(err);
    }
    return result;
}

/*----------------------------------------------------------------------
                            INetworkFormation
----------------------------------------------------------------------*/
std::expected<void, otError> ThreadNetwork::form(const FormParams &params)
{
    OtLock lock;
    if (!_stackState.isRunning()) {
        return std::unexpected(OT_ERROR_INVALID_STATE);
    }
    otInstance* instance = esp_openthread_get_instance();
    otOperationalDataset dataset;
    
    otError ret = OT_ERROR_FAILED;
    ret = otThreadSetEnabled(instance, false);
    if (ret != OT_ERROR_NONE) {
        ESP_LOGE(TAG, "Failed to stop Thread");
        return std::unexpected(ret);
    }
    ESP_LOGI(TAG, "thread stop");

    ret = otIp6SetEnabled(instance, false);
    if (ret != OT_ERROR_NONE) {
        ESP_LOGE(TAG, "Failed to execute config down");
        return std::unexpected(ret);
    }
    ESP_LOGI(TAG, "ifconfig down");

    ret = otDatasetCreateNewNetwork(instance, &dataset);
    if (ret != OT_ERROR_NONE) {
        ESP_LOGE(TAG, "Failed to create new network");
        return std::unexpected(ret);
    }
    dataset.mNetworkName = params.networkName;
    dataset.mNetworkKey = params.networkKey;
    dataset.mChannel = params.channel;
    dataset.mExtendedPanId = params.extPanId;
    dataset.mPanId = params.panId;
    ESP_LOGI(TAG, "dataset init new");

    ret = otDatasetSetActive(instance, &dataset);
    if (ret != OT_ERROR_NONE) {
        ESP_LOGW(TAG, "Failed to set active dataset");
        return std::unexpected(ret);
    }
    ESP_LOGI(TAG, "dataset submit active");
    
    ret = otIp6SetEnabled(instance, true);
    if (ret != OT_ERROR_NONE) {
        ESP_LOGW(TAG, "Failed to execute ifconfig up");
        return std::unexpected(ret);
    }
    ESP_LOGI(TAG, "ifconfig up");
    
    ret = otThreadSetEnabled(instance, true);
    if (ret != OT_ERROR_NONE) {
        ESP_LOGW(TAG, "Failed to start thread");
        return std::unexpected(ret);
    }
    ESP_LOGI(TAG, "thread start");
    return {};
}

namespace {
constexpr const char* kVendorName      = "codm";
constexpr const char* kVendorModel     = "czc";
constexpr const char* kVendorSwVersion = "1.0.0";
constexpr TickType_t  kJoinTimeout     = pdMS_TO_TICKS(15000);
}
std::expected<void, otError> ThreadNetwork::applyNetworkKey(const JoinWithNetworkKey& credential)
{
    OtLock lock;
    if (!_stackState.isRunning()) {
        return std::unexpected(OT_ERROR_INVALID_STATE);
    }
    otInstance* instance = esp_openthread_get_instance();

    otError err = otIp6SetEnabled(instance, false);
    if (err != OT_ERROR_NONE) {
        return std::unexpected(err);
    }

    otOperationalDataset dataset{};
    err = otDatasetCreateNewNetwork(instance, &dataset);
    if (err != OT_ERROR_NONE) {
        return std::unexpected(err);
    }
    dataset.mChannel    = credential.channel;
    dataset.mPanId      = credential.panId;
    dataset.mNetworkKey = credential.networkKey;

    err = otDatasetSetActive(instance, &dataset);
    if (err != OT_ERROR_NONE) {
        return std::unexpected(err);
    }

    err = otIp6SetEnabled(instance, true);
    if (err != OT_ERROR_NONE) {
        return std::unexpected(err);
    }
    return {};
}

std::expected<void, otError> ThreadNetwork::runJoiner(const JoinWithPskd& credential)
{
    xSemaphoreTake(_joinDone, 0);   // drop a stale signal from an earlier timed-out join

    {
        OtLock lock;
        if (!_stackState.isRunning()) {
            return std::unexpected(OT_ERROR_INVALID_STATE);
        }
        otInstance* instance = esp_openthread_get_instance();

        otError err = otIp6SetEnabled(instance, false);
        if (err != OT_ERROR_NONE) {
            return std::unexpected(err);
        }
        err = otIp6SetEnabled(instance, true);
        if (err != OT_ERROR_NONE) {
            return std::unexpected(err);
        }

        _joinResult = OT_ERROR_GENERIC;
        err = otJoinerStart(instance, credential.pskd.c_str(), nullptr, kVendorName, kVendorModel,
                            kVendorSwVersion, nullptr, &ThreadNetwork::handleJoinResult, this);
        if (err != OT_ERROR_NONE) {
            return std::unexpected(err);
        }
    }   // lock released: the OT task can now run the joiner and call handleJoinResult

    if (xSemaphoreTake(_joinDone, kJoinTimeout) != pdTRUE) {
        OtLock lock;
        otJoinerStop(esp_openthread_get_instance());
        return std::unexpected(OT_ERROR_RESPONSE_TIMEOUT);
    }

    OtLock lock;
    if (_joinResult != OT_ERROR_NONE) {
        return std::unexpected(_joinResult);
    }
    return {};
}

void ThreadNetwork::handleJoinResult(otError error, void* context)
{
    // Runs in the OT task, which already holds the OT lock.
    auto* self = static_cast<ThreadNetwork*>(context);
    self->_joinResult = error;
    xSemaphoreGive(self->_joinDone);
}

std::expected<void, otError> ThreadNetwork::startThreadWithPrefix(const PrefixConfig& prefix)
{
    OtLock lock;
    if (!_stackState.isRunning()) {
        return std::unexpected(OT_ERROR_INVALID_STATE);
    }
    otInstance* instance = esp_openthread_get_instance();

    otError err = otThreadSetEnabled(instance, true);
    if (err != OT_ERROR_NONE) {
        return std::unexpected(err);
    }

    otBorderRouterConfig config{};
    config.mPrefix       = prefix.prefix;
    config.mPreference   = OT_ROUTE_PREFERENCE_MED;
    config.mPreferred    = true;
    config.mSlaac        = true;
    config.mStable       = true;
    config.mOnMesh       = true;
    config.mDefaultRoute = prefix.defaultRoute;

    err = otBorderRouterAddOnMeshPrefix(instance, &config);
    if (err != OT_ERROR_NONE) {
        return std::unexpected(err);
    }
    err = otBorderRouterRegister(instance);
    if (err != OT_ERROR_NONE) {
        return std::unexpected(err);
    }
    return {};
}

std::expected<void, otError> ThreadNetwork::join(const JoinParams& params)
{
    std::expected<void, otError> credentialResult;
    if (const auto* key = std::get_if<JoinWithNetworkKey>(&params.credential)) {
        credentialResult = applyNetworkKey(*key);
    } else {
        credentialResult = runJoiner(std::get<JoinWithPskd>(params.credential));
    }
    if (!credentialResult) {
        return credentialResult;
    }
    return startThreadWithPrefix(params.prefix);
}

void ThreadNetwork::handleActiveScanEvent(otActiveScanResult *aResult, void *aContext)
{
    auto self {static_cast<ThreadNetwork*>(aContext)};
    if ((aResult) == nullptr) {
        xSemaphoreGive(self->_discoveryDone);
        return;
    }
    DiscoveredNetwork network{};
    network.id          = static_cast<uint16_t>(self->_discoverResults.size() + 1);   // 1-based, like the frontend expects
    network.networkName = aResult->mNetworkName;
    network.extPanId    = aResult->mExtendedPanId;
    network.panId       = aResult->mPanId;
    network.extAddress  = aResult->mExtAddress;
    network.channel     = aResult->mChannel;
    network.rssi        = aResult->mRssi;
    network.lqi         = aResult->mLqi;
    self->_discoverResults.push_back(network);
}

namespace {
constexpr uint32_t   kAllChannels    = 0;   // 0 = scan every supported channel
constexpr TickType_t kDiscoverTimeout = pdMS_TO_TICKS(10000);
}
std::expected<std::vector<DiscoveredNetwork>, otError> ThreadNetwork::discover()
{
    xSemaphoreTake(_discoveryDone, 0);   // drop a stale signal from an earlier timed-out scan

    {
        OtLock lock;
        if (!_stackState.isRunning()) {
            return std::unexpected(OT_ERROR_INVALID_STATE);
        }
        _discoverResults.clear();

        otError ret = otThreadDiscover(esp_openthread_get_instance(), kAllChannels, OT_PANID_BROADCAST,
                                       false, false, &ThreadNetwork::handleActiveScanEvent, this);
        if (ret != OT_ERROR_NONE) {
            ESP_LOGE(TAG, "Failed to start Thread discovery: %s", otThreadErrorToString(ret));
            return std::unexpected(ret);
        }
    }   // lock released: the OT task can now deliver scan results

    if (xSemaphoreTake(_discoveryDone, kDiscoverTimeout) != pdTRUE) {
        ESP_LOGE(TAG, "Thread discovery timed out");
        return std::unexpected(OT_ERROR_RESPONSE_TIMEOUT);
    }

    OtLock lock;
    return _discoverResults;   // copy while protected
}

std::expected<void, otError> ThreadNetwork::addOnMeshPrefix(const PrefixConfig &config)
{
    otBorderRouterConfig brConfig {};
    brConfig.mPreferred = true;
    brConfig.mSlaac = true;
    brConfig.mStable = true;
    brConfig.mOnMesh = true;
    brConfig.mDefaultRoute = config.defaultRoute;
    brConfig.mPrefix = config.prefix;
    
    OtLock lock;
    if (!_stackState.isRunning()) {
        return std::unexpected(OT_ERROR_INVALID_STATE);
    }
 
    otError ret {otBorderRouterAddOnMeshPrefix(esp_openthread_get_instance(), &brConfig)};
    if (ret != OT_ERROR_NONE) {
        ESP_LOGE(TAG, "Failedto add mesh prefix");
        return std::unexpected(ret);
    }

    return {};
}

std::expected<void, otError> ThreadNetwork::removeOnMeshPrefix(const otIp6Prefix &prefix)
{
    OtLock lock;
    if (!_stackState.isRunning()) {
        return std::unexpected(OT_ERROR_INVALID_STATE);
    }
    
    otInstance* instance {esp_openthread_get_instance()};
    otError ret {otBorderRouterRemoveOnMeshPrefix(instance, &prefix)};
    if (ret != OT_ERROR_NONE) {
        ESP_LOGE(TAG, "Failed to remove thread prefix");
        return std::unexpected(ret);
    }
#if OPENTHREAD_CONFIG_BORDER_ROUTER_ENABLE
    ret = otBorderRouterRegister(instance);
#else
    ret = otServerRegister(instance);
#endif
    if (ret != OT_ERROR_NONE) {
        ESP_LOGE(TAG, "Failed to register in data net");
        return std::unexpected(ret);
    }

    return {};
}

std::expected<void, otError> ThreadNetwork::setEnabled(bool enabled)
{
    OtLock lock;
    if (!_stackState.isRunning()) {
        return std::unexpected(OT_ERROR_INVALID_STATE);
    }
    
    otError ret {OT_ERROR_GENERIC};
    otInstance* instance {esp_openthread_get_instance()};
    if (enabled) {
        if (!otIp6IsEnabled(instance)) {
            ret = otIp6SetEnabled(instance, true);
            if (ret != OT_ERROR_NONE) {
                ESP_LOGE(TAG, "Invalid state");
                return std::unexpected(ret);
            }
        }
        ret = otThreadSetEnabled(instance, true);
        if (ret != OT_ERROR_NONE) {
            ESP_LOGE(TAG, "Invalid state");
            return std::unexpected(ret);
        } 
    } else {
        ret = otThreadSetEnabled(instance, false);
        if (ret != OT_ERROR_NONE) {
            ESP_LOGE(TAG, "Invalid state");
            return std::unexpected(ret);
        }
        ret = otThreadSetEnabled(instance, false);
        if (ret != OT_ERROR_NONE) {
            ESP_LOGE(TAG, "Invalid state");
            return std::unexpected(ret);
        }   
    }

    return {};
}

void handleCommissionerJoinEvent(otCommissionerJoinerEvent event, const otJoinerInfo *info,
                                const otExtAddress *address, void *aContext) {
    static const char *const kEventStrings[] = {
        "start",    // (0) OT_COMMISSIONER_JOINER_START
        "connect",  // (1) OT_COMMISSIONER_JOINER_CONNECTED
        "finalize", // (2) OT_COMMISSIONER_JOINER_FINALIZE
        "end",      // (3) OT_COMMISSIONER_JOINER_END
        "remove",   // (4) OT_COMMISSIONER_JOINER_REMOVED
    };

    ESP_LOGI(TAG, "Commissioner: Joiner %s", kEventStrings[(uint8_t)event]);
    if (address) {
        ESP_LOGI(TAG, "Commissioner: Joiner address %x:%x:%x:%x:%x:%x:%x:%x", address->m8[7], address->m8[6],
                 address->m8[5], address->m8[4], address->m8[3], address->m8[2], address->m8[1], address->m8[0]);
    }
}

void ThreadNetwork::handleCommissionerStateChanged(otCommissionerState state, void *context)
{
    // Runs in the OT task, which already holds the OT lock.
    auto* self = static_cast<ThreadNetwork*>(context);
    if (state == OT_COMMISSIONER_STATE_ACTIVE) {
        xSemaphoreGive(self->_commissionerActive);
    }
    ESP_LOGD(TAG, "Commissioner State: %d", state);
}

namespace {
constexpr TickType_t kCommissionerStartTimeout = pdMS_TO_TICKS(10000);
}
std::expected<void, otError> ThreadNetwork::allowJoiner(const std::string& pskd, uint32_t timeoutSeconds)
{
    xSemaphoreTake(_commissionerActive, 0);   // drop a stale signal

    // 1. Start the commissioner if it is not running yet.
    bool needToWait = false;
    {
        OtLock lock;
        if (!_stackState.isRunning()) {
            return std::unexpected(OT_ERROR_INVALID_STATE);
        }
        otInstance* instance = esp_openthread_get_instance();

        switch (otCommissionerGetState(instance)) {
        case OT_COMMISSIONER_STATE_ACTIVE:
            break;
        case OT_COMMISSIONER_STATE_PETITION:
            needToWait = true;
            break;
        case OT_COMMISSIONER_STATE_DISABLED: {
            otError err = otCommissionerStart(instance, &ThreadNetwork::handleCommissionerStateChanged,
                                              &ThreadNetwork::handleCommissionerJoinerEvent, this);
            if (err != OT_ERROR_NONE) {
                return std::unexpected(err);
            }
            needToWait = true;
            break;
        }
        }
    }   // lock released: the petition to the leader can now run

    // 2. Wait until the leader has accepted us as commissioner.
    if (needToWait && xSemaphoreTake(_commissionerActive, kCommissionerStartTimeout) != pdTRUE) {
        return std::unexpected(OT_ERROR_RESPONSE_TIMEOUT);
    }

    // 3. Allow any joiner (nullptr = wildcard EUI-64) that knows this PSKd.
    OtLock lock;
    otInstance* instance = esp_openthread_get_instance();
    if (otCommissionerGetState(instance) != OT_COMMISSIONER_STATE_ACTIVE) {
        return std::unexpected(OT_ERROR_INVALID_STATE);
    }
    otError err = otCommissionerAddJoiner(instance, nullptr, pskd.c_str(), timeoutSeconds);
    if (err != OT_ERROR_NONE) {
        return std::unexpected(err);
    }
    return {};
}