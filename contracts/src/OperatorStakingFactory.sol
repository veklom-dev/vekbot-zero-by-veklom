// SPDX-License-Identifier: Apache-2.0
pragma solidity >=0.8.24 <0.10.0;

import "./VeklomSecurityBase.sol";
import "./VeklomAuthorityGate.sol";
import "./VeklomEthicalSlashingDispatcher.sol";

/**
 * @title OperatorStakingFactory
 * @notice Pulls real $1,000.00 USDC operator bonds into VeklomEthicalSlashingDispatcher
 *         and atomically registers/revokes operator authorization on VeklomAuthorityGate.
 */
contract OperatorStakingFactory is ReentrancyGuardBase {
    uint256 public constant REQUIRED_BOND = 1_000_000_000; // $1,000.00 USDC (6 decimals)

    VeklomAuthorityGate public immutable authorityGate;
    VeklomEthicalSlashingDispatcher public immutable slashingDispatcher;

    error ZeroAddressNotAllowed();

    event OperatorBonded(address indexed operator, uint256 amount);
    event OperatorUnbonded(address indexed operator, uint256 amount);

    constructor(address _authorityGate, address _slashingDispatcher) {
        if (_authorityGate == address(0) || _slashingDispatcher == address(0)) {
            revert ZeroAddressNotAllowed();
        }
        authorityGate = VeklomAuthorityGate(_authorityGate);
        slashingDispatcher = VeklomEthicalSlashingDispatcher(_slashingDispatcher);
    }

    /**
     * @notice Escrows real $1,000 USDC from msg.sender (requires prior USDC approval to slashingDispatcher)
     *         and registers msg.sender as an active bonded operator on AuthorityGate.
     */
    function depositOperatorBond() external nonReentrant {
        slashingDispatcher.escrowBondFor(msg.sender);
        authorityGate.setBondedOperator(msg.sender, true);
        emit OperatorBonded(msg.sender, REQUIRED_BOND);
    }

    /**
     * @notice Revokes operator permission and refunds unslashed bond after 24-hour quarantine.
     */
    function withdrawOperatorBond() external nonReentrant {
        authorityGate.setBondedOperator(msg.sender, false);
        slashingDispatcher.withdrawBondFor(msg.sender);
        emit OperatorUnbonded(msg.sender, REQUIRED_BOND);
    }
}
