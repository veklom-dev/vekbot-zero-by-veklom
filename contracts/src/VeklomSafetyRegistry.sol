// SPDX-License-Identifier: Apache-2.0
pragma solidity >=0.8.24 <0.10.0;

import "./VeklomSecurityBase.sol";

/**
 * @title VeklomSafetyRegistry
 * @notice Public, tamper-evident on-chain "Construction-Site Zero-Loss Safety Board" for Base L2.
 *
 * Radical Transparency Design:
 *  - Every attack clamped by VeklomAuthorityGate automatically increments `totalAttacksIntercepted`
 *    and `totalCapitalProtectedMicroUsdc` on-chain with `deltaC == 0`.
 *  - Authorized attestors anchor one daily RFC 8785 zero-loss checkpoint per UTC day (`currentZeroLossStreakDays`).
 *  - If any real loss ever occurs, `reportVerifiedLossIncident()` permanently records the loss & postmortem hash
 *    and IMMEDIATELY RESETS `currentZeroLossStreakDays = 0` so the public counter can never be faked.
 */
contract VeklomSafetyRegistry is Ownable2StepBase {
    uint256 public currentZeroLossStreakDays;
    uint256 public longestZeroLossStreakDays;
    uint64 public lastAttestedDayIndex;

    uint256 public totalAttacksIntercepted;
    uint256 public totalCapitalProtectedMicroUsdc;
    uint256 public totalSlashedMicroUsdc;
    uint256 public totalConfirmedLossMicroUsdc;
    uint256 public totalIncidentsReported;

    struct DailyAttestation {
        uint64 epoch;
        uint64 timestamp;
        bytes32 rfc8785AuditRoot;
        uint256 attacksInterceptedSnapshot;
        uint256 capitalProtectedSnapshot;
    }

    mapping(address => bool) public authorizedGates;
    mapping(address => bool) public authorizedAttestors;
    mapping(uint64 => DailyAttestation) public attestationsByDay;

    error UnauthorizedGate(address caller);
    error UnauthorizedAttestor(address caller);
    error DayAlreadyAttested(uint64 dayIndex);
    error InvalidAuditRoot();
    error LossAmountMustBePositive();

    event GateAuthorizationUpdated(address indexed gate, bool authorized);
    event AttestorAuthorizationUpdated(address indexed attestor, bool authorized);
    event AttackInterceptedRecorded(
        address indexed gate,
        address indexed actor,
        bytes32 indexed reasonCode,
        uint256 capitalProtectedMicroUsdc,
        uint256 slashedMicroUsdc
    );
    event DailyZeroLossAnchored(
        uint64 indexed dayIndex,
        uint64 indexed epoch,
        bytes32 rfc8785AuditRoot,
        uint256 streakDays,
        uint256 totalCapitalProtectedMicroUsdc
    );
    event VerifiedLossIncidentReported(
        uint64 indexed dayIndex,
        bytes32 indexed postmortemHash,
        uint256 lossMicroUsdc,
        uint256 previousStreakDays
    );

    constructor(address initialOwner) Ownable2StepBase(initialOwner) {}

    function setAuthorizedGate(address gate, bool authorized) external onlyOwner {
        authorizedGates[gate] = authorized;
        emit GateAuthorizationUpdated(gate, authorized);
    }

    function setAuthorizedAttestor(address attestor, bool authorized) external onlyOwner {
        authorizedAttestors[attestor] = authorized;
        emit AttestorAuthorizationUpdated(attestor, authorized);
    }

    /**
     * @notice Called automatically by VeklomAuthorityGate whenever an attack is clamped (Delta C == 0).
     */
    function recordInterceptedAttack(
        address actor,
        bytes32 reasonCode,
        uint256 capitalProtectedMicroUsdc,
        uint256 slashedMicroUsdc
    ) external {
        if (!authorizedGates[msg.sender]) revert UnauthorizedGate(msg.sender);

        totalAttacksIntercepted += 1;
        totalCapitalProtectedMicroUsdc += capitalProtectedMicroUsdc;
        totalSlashedMicroUsdc += slashedMicroUsdc;

        emit AttackInterceptedRecorded(
            msg.sender,
            actor,
            reasonCode,
            capitalProtectedMicroUsdc,
            slashedMicroUsdc
        );
    }

    /**
     * @notice Anchors one verifiable zero-loss day checkpoint (strictly at most once per UTC day).
     */
    function anchorDailyZeroLossAttestation(uint64 epoch, bytes32 rfc8785AuditRoot) external {
        if (!authorizedAttestors[msg.sender] && msg.sender != owner) {
            revert UnauthorizedAttestor(msg.sender);
        }
        if (rfc8785AuditRoot == bytes32(0)) revert InvalidAuditRoot();

        uint64 dayIndex = uint64(block.timestamp / 1 days);
        if (dayIndex <= lastAttestedDayIndex && lastAttestedDayIndex != 0) {
            revert DayAlreadyAttested(dayIndex);
        }

        lastAttestedDayIndex = dayIndex;
        currentZeroLossStreakDays += 1;
        if (currentZeroLossStreakDays > longestZeroLossStreakDays) {
            longestZeroLossStreakDays = currentZeroLossStreakDays;
        }

        attestationsByDay[dayIndex] = DailyAttestation({
            epoch: epoch,
            timestamp: uint64(block.timestamp),
            rfc8785AuditRoot: rfc8785AuditRoot,
            attacksInterceptedSnapshot: totalAttacksIntercepted,
            capitalProtectedSnapshot: totalCapitalProtectedMicroUsdc
        });

        emit DailyZeroLossAnchored(
            dayIndex,
            epoch,
            rfc8785AuditRoot,
            currentZeroLossStreakDays,
            totalCapitalProtectedMicroUsdc
        );
    }

    /**
     * @notice Transparently resets the zero-loss streak to 0 if an actual loss occurs.
     */
    function reportVerifiedLossIncident(bytes32 postmortemHash, uint256 lossMicroUsdc)
        external
        onlyOwner
    {
        if (postmortemHash == bytes32(0)) revert InvalidAuditRoot();
        if (lossMicroUsdc == 0) revert LossAmountMustBePositive();

        uint256 previousStreak = currentZeroLossStreakDays;
        currentZeroLossStreakDays = 0;
        totalConfirmedLossMicroUsdc += lossMicroUsdc;
        totalIncidentsReported += 1;

        emit VerifiedLossIncidentReported(
            uint64(block.timestamp / 1 days),
            postmortemHash,
            lossMicroUsdc,
            previousStreak
        );
    }
}
