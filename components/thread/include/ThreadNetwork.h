#ifndef THREADNETWORK_H_
#define THREADNETWORK_H_

#include "freertos/FreeRTOS.h"
#include "freertos/semphr.h"
#include "IDatasetManager.h"
#include "INetworkFormation.h"
#include "IThreadStatus.h"
#include "IThreadStackState.h"

#include <expected>

class ThreadNetwork : public IDatasetManager,
                      public INetworkFormation,
                      public IThreadStatus
{
private:
    const IThreadStackState& _stackState;
    static void handleDiagnosticResponse(otError error, otMessage* message,
                                         const otMessageInfo* info, void* context);

    mutable Topology topologyResults;

    std::expected<void, otError> applyNetworkKey(const JoinWithNetworkKey& credential);
    std::expected<void, otError> runJoiner(const JoinWithPskd& credential);
    std::expected<void, otError> startThreadWithPrefix(const PrefixConfig& prefix);
    static void handleJoinResult(otError error, void* context);
    
    static void handleActiveScanEvent(otActiveScanResult *aResult, void *aContext); 

    static void handleCommissionerStateChanged(otCommissionerState state, void* context);
    static void handleCommissionerJoinerEvent(otCommissionerJoinerEvent event, const otJoinerInfo*, const otExtAddress*, void*);

    SemaphoreHandle_t _joinDone{nullptr};
    otError _joinResult{OT_ERROR_GENERIC}; // written by the OT task, guarded by the OT lock
    
    SemaphoreHandle_t _discoveryDone{nullptr};
    std::vector<DiscoveredNetwork> _discoverResults;
    
    SemaphoreHandle_t _commissionerActive{nullptr};
public:
    explicit ThreadNetwork(const IThreadStackState& stackState);
    ~ThreadNetwork() override;

    ThreadNetwork(const ThreadNetwork&) = delete;
    ThreadNetwork& operator=(const ThreadNetwork&) = delete;

    // IThreadStatus
    std::expected<otDeviceRole, otError>    role() const override;
    std::expected<otIp6Address, otError>    rloc() const override;
    std::expected<uint16_t, otError>        rloc16() const override;
    std::expected<otExtAddress, otError>    extAddress() const override;
    std::expected<otNetworkName, otError>   networkName() const override;
    std::expected<otLeaderData, otError>    leaderData() const override;
    std::expected<uint8_t, otError>         routerCount() const override;
    std::expected<otExtendedPanId, otError> extPanId() const override;
    std::expected<otBorderAgentId, otError> borderAgentId() const override;
    std::expected<NodeInfo, otError>        nodeInfo() const override;
    std::expected<Properties, otError>      properties() const override;
    std::expected<Topology, otError>        topology() const override;
 
    // IDatasetManager
    std::expected<otOperationalDatasetTlvs, otError> getDataset(DatasetType type) const override;
    std::expected<DatasetWriteResult, otError> setDataset(DatasetType type, const otOperationalDataset& changes) override;
 
    // INetworkFormation
    std::expected<void, otError> form(const FormParams& params) override;
    std::expected<void, otError> join(const JoinParams& params) override;
    std::expected<std::vector<DiscoveredNetwork>, otError> discover() override;
    std::expected<void, otError> addOnMeshPrefix(const PrefixConfig& config) override;
    std::expected<void, otError> removeOnMeshPrefix(const otIp6Prefix& prefix) override;
    std::expected<void, otError> setEnabled(bool enabled) override;
    std::expected<void, otError> allowJoiner(const std::string& pskd, uint32_t timeoutSeconds) override;
};

#endif // THREADNETWORK_H_