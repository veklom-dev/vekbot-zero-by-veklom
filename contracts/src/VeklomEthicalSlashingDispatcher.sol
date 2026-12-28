// SPDX-License-Identifier: Apache-2.0
pragma solidity >=0.8.24 <0.10.0;

import "./VeklomSecurityBase.sol";

/**
 * @title VeklomEthicalSlashingDispatcher
 * @notice Canonical USDC Bond Escrow & Programmatic 5/5/70/20 Slashing Dispatcher.
 *
 * Security Invariants:
 *  - Pulls real $1,000.00 USDC (1_000_000_000 micro-USDC) via SafeERC20 before activating a bond.
 *  - Zeroes operator bond state BEFORE token distribution (Checks-Effects-Interactions + ReentrancyGuard).
 *  - Requires 4 verified non-zero sink addresses at deployment (no placeholder burn addresses).
 *  - Enforces a 24-hour quarantine lock before unbonding withdrawals.
 */
contract VeklomEthicalSlashingDispatcher is Ownable2StepBase, ReentrancyGuardBase {
    using SafeERC20Lib for IERC20Minimal;

    uint256 public constant OPERATOR_BOND_AMOUNT_MICRO_USDC = 1_000_000_000; // $1,000.00 USDC (6 decimals)
    uint256 public constant QUARANTINE_PERIOD = 24 hours;

    // Canonical 5 / 5 / 70 / 20 basis points (10,000 bps total)
    uint256 public constant BPS_DEFILLAMA = 500;   // 5%  ($50.00)
    uint256 public constant BPS_BASE_SAFE = 500;   // 5%  ($50.00)
    uint256 public constant BPS_COMMUNITY = 7000;  // 70% ($700.00)
    uint256 public constant BPS_FOUNDER   = 2000;  // 20% ($200.00)

    IERC20Minimal public immutable usdcToken;

    // Verified governance/treasury sinks (updatable only via 2-step multisig owner)
    address public defiLlamaPublicGoodsSink;
    address public baseSafeEcosystemSink;
    address public communityRestitutionPool;
    address public founderOperationsVault;

    address public authorityGate;
    address public stakingFactory;

    struct BondEscrow {
        uint256 amount;
        uint64 depositedAt;
        bool active;
    }

    mapping(address => BondEscrow) public bondEscrows;
    mapping(address => uint256) public slashedTotalsByOperator;
    uint256 public totalSlashedBondsCount;
    uint256 public totalSlashedMicroUsdc;

    error ZeroAddressNotAllowed();
    error UnauthorizedAuthorityGate(address caller);
    error UnauthorizedStakingCaller(address caller);
    error BondAlreadyActive(address operator);
    error NoActiveBond(address operator);
    error QuarantineLockActive(uint64 unlockTimestamp, uint256 currentTimestamp);

    event BondEscrowed(address indexed operator, uint256 amount, uint64 unlockTimestamp);
    event BondWithdrawn(address indexed operator, uint256 amount);
    event AuthorityGateUpdated(address indexed newGate);
    event StakingFactoryUpdated(address indexed newFactory);
    event SinksUpdated(
        address defiLlamaSink,
        address baseSafeSink,
        address communityPool,
        address founderVault
    );
    event OperatorBondSlashed(
        address indexed operator,
        bytes32 indexed reasonCode,
        uint256 totalSlashed,
        uint256 defiLlamaShare,
        uint256 baseSafeShare,
        uint256 communityShare,
        uint256 founderShare
    );

    constructor(
        address initialOwner,
        address _usdcToken,
        address _defiLlamaSink,
        address _baseSafeSink,
        address _communityRestitutionPool,
        address _founderOperationsVault
    ) Ownable2StepBase(initialOwner) {
        if (
            _usdcToken == address(0) ||
            _defiLlamaSink == address(0) ||
            _baseSafeSink == address(0) ||
            _communityRestitutionPool == address(0) ||
            _founderOperationsVault == address(0)
        ) {
            revert ZeroAddressNotAllowed();
        }

        usdcToken = IERC20Minimal(_usdcToken);
        defiLlamaPublicGoodsSink = _defiLlamaSink;
        baseSafeEcosystemSink = _baseSafeSink;
        communityRestitutionPool = _communityRestitutionPool;
        founderOperationsVault = _founderOperationsVault;
    }

    modifier onlyAuthorityGate() {
        if (msg.sender != authorityGate) revert UnauthorizedAuthorityGate(msg.sender);
        _;
    }

    function setAuthorityGate(address _authorityGate) external onlyOwner {
        if (_authorityGate == address(0)) revert ZeroAddressNotAllowed();
        authorityGate = _authorityGate;
        emit AuthorityGateUpdated(_authorityGate);
    }

    function setStakingFactory(address _stakingFactory) external onlyOwner {
        if (_stakingFactory == address(0)) revert ZeroAddressNotAllowed();
        stakingFactory = _stakingFactory;
        emit StakingFactoryUpdated(_stakingFactory);
    }

    function updateSinks(
        address _defiLlamaSink,
        address _baseSafeSink,
        address _communityRestitutionPool,
        address _founderOperationsVault
    ) external onlyOwner {
        if (
            _defiLlamaSink == address(0) ||
            _baseSafeSink == address(0) ||
            _communityRestitutionPool == address(0) ||
            _founderOperationsVault == address(0)
        ) {
            revert ZeroAddressNotAllowed();
        }
        defiLlamaPublicGoodsSink = _defiLlamaSink;
        baseSafeEcosystemSink = _baseSafeSink;
        communityRestitutionPool = _communityRestitutionPool;
        founderOperationsVault = _founderOperationsVault;
        emit SinksUpdated(
            _defiLlamaSink,
            _baseSafeSink,
            _communityRestitutionPool,
            _founderOperationsVault
        );
    }

    function hasActiveBond(address operator) external view returns (bool) {
        BondEscrow storage b = bondEscrows[operator];
        return b.active && b.amount >= OPERATOR_BOND_AMOUNT_MICRO_USDC;
    }

    /**
     * @notice Escrows real $1,000.00 USDC from `operator` into this dispatcher.
     * Callable directly by the operator or via the authorized OperatorStakingFactory.
     */
    function escrowBondFor(address operator) external nonReentrant {
        if (operator == address(0)) revert ZeroAddressNotAllowed();
        if (msg.sender != operator && msg.sender != stakingFactory) {
            revert UnauthorizedStakingCaller(msg.sender);
        }
        if (bondEscrows[operator].active) {
            revert BondAlreadyActive(operator);
        }

        // Pull real USDC first, then activate escrow record
        usdcToken.safeTransferFrom(operator, address(this), OPERATOR_BOND_AMOUNT_MICRO_USDC);

        uint64 nowTs = uint64(block.timestamp);
        bondEscrows[operator] = BondEscrow({
            amount: OPERATOR_BOND_AMOUNT_MICRO_USDC,
            depositedAt: nowTs,
            active: true
        });

        emit BondEscrowed(operator, OPERATOR_BOND_AMOUNT_MICRO_USDC, nowTs + uint64(QUARANTINE_PERIOD));
    }

    /**
     * @notice Withdraws unslashed bond after 24-hour quarantine period.
     */
    function withdrawBondFor(address operator) external nonReentrant {
        if (msg.sender != operator && msg.sender != stakingFactory) {
            revert UnauthorizedStakingCaller(msg.sender);
        }
        BondEscrow storage b = bondEscrows[operator];
        if (!b.active || b.amount == 0) revert NoActiveBond(operator);

        uint64 unlockTs = b.depositedAt + uint64(QUARANTINE_PERIOD);
        if (block.timestamp < unlockTs) {
            revert QuarantineLockActive(unlockTs, block.timestamp);
        }

        uint256 refundAmount = b.amount;
        b.amount = 0;
        b.active = false;

        usdcToken.safeTransfer(operator, refundAmount);
        emit BondWithdrawn(operator, refundAmount);
    }

    /**
     * @notice Slashes an operator's active escrowed bond and distributes exact 5/5/70/20 USDC split.
     * Returns the slashed amount (0 if the operator had no active bond).
     * IMPORTANT: AuthorityGate must commit this call WITHOUT reverting afterward so the slash sticks!
     */
    function slashOperatorBond(address operator, bytes32 reasonCode)
        external
        onlyAuthorityGate
        nonReentrant
        returns (uint256 slashedAmount)
    {
        BondEscrow storage b = bondEscrows[operator];
        if (!b.active || b.amount == 0) {
            return 0;
        }

        slashedAmount = b.amount;
        // Effects before interactions (CEI)
        b.amount = 0;
        b.active = false;

        slashedTotalsByOperator[operator] += slashedAmount;
        totalSlashedBondsCount += 1;
        totalSlashedMicroUsdc += slashedAmount;

        (
            uint256 defiLlamaAmount,
            uint256 baseSafeAmount,
            uint256 communityAmount,
            uint256 founderAmount
        ) = calculateDistribution(slashedAmount);

        usdcToken.safeTransfer(defiLlamaPublicGoodsSink, defiLlamaAmount);
        usdcToken.safeTransfer(baseSafeEcosystemSink, baseSafeAmount);
        usdcToken.safeTransfer(communityRestitutionPool, communityAmount);
        usdcToken.safeTransfer(founderOperationsVault, founderAmount);

        emit OperatorBondSlashed(
            operator,
            reasonCode,
            slashedAmount,
            defiLlamaAmount,
            baseSafeAmount,
            communityAmount,
            founderAmount
        );
    }

    /**
     * @notice Exact 5/5/70/20 distribution with zero rounding dust loss.
     */
    function calculateDistribution(uint256 bondAmount)
        public
        pure
        returns (
            uint256 defiLlama,
            uint256 baseSafe,
            uint256 community,
            uint256 founder
        )
    {
        defiLlama = (bondAmount * BPS_DEFILLAMA) / 10000;
        baseSafe = (bondAmount * BPS_BASE_SAFE) / 10000;
        founder = (bondAmount * BPS_FOUNDER) / 10000;
        // Remainder goes to victim/community restitution so sum === bondAmount always
        community = bondAmount - defiLlama - baseSafe - founder;
    }
}
