// SPDX-License-Identifier: Apache-2.0
pragma solidity >=0.8.24 <0.10.0;

interface IERC20Minimal {
    function transfer(address recipient, uint256 amount) external returns (bool);
    function transferFrom(address sender, address recipient, uint256 amount) external returns (bool);
    function balanceOf(address account) external view returns (uint256);
}

/**
 * @title SafeERC20Lib
 * @notice Minimal safe ERC-20 transfer helpers handling both standard and non-returning tokens.
 */
library SafeERC20Lib {
    error SafeTransferFailed(address token, address to, uint256 amount);
    error SafeTransferFromFailed(address token, address from, address to, uint256 amount);

    function safeTransfer(IERC20Minimal token, address to, uint256 amount) internal {
        (bool ok, bytes memory data) = address(token).call(
            abi.encodeWithSelector(IERC20Minimal.transfer.selector, to, amount)
        );
        if (!ok || (data.length != 0 && !abi.decode(data, (bool)))) {
            revert SafeTransferFailed(address(token), to, amount);
        }
    }

    function safeTransferFrom(
        IERC20Minimal token,
        address from,
        address to,
        uint256 amount
    ) internal {
        (bool ok, bytes memory data) = address(token).call(
            abi.encodeWithSelector(IERC20Minimal.transferFrom.selector, from, to, amount)
        );
        if (!ok || (data.length != 0 && !abi.decode(data, (bool)))) {
            revert SafeTransferFromFailed(address(token), from, to, amount);
        }
    }
}

/**
 * @title ReentrancyGuardBase
 * @notice Gas-efficient 1/2 state lock preventing re-entrant execution.
 */
abstract contract ReentrancyGuardBase {
    uint256 private constant NOT_ENTERED = 1;
    uint256 private constant ENTERED = 2;
    uint256 private _reentrancyStatus = NOT_ENTERED;

    error ReentrancyGuardReentrantCall();

    modifier nonReentrant() {
        if (_reentrancyStatus == ENTERED) {
            revert ReentrancyGuardReentrantCall();
        }
        _reentrancyStatus = ENTERED;
        _;
        _reentrancyStatus = NOT_ENTERED;
    }
}

/**
 * @title Ownable2StepBase
 * @notice Two-step governance/multisig ownership transfer preventing accidental key bricking.
 */
abstract contract Ownable2StepBase {
    address public owner;
    address public pendingOwner;

    error OwnableUnauthorizedAccount(address caller);
    error OwnableInvalidOwner(address candidate);

    event OwnershipTransferStarted(address indexed previousOwner, address indexed newOwner);
    event OwnershipTransferred(address indexed previousOwner, address indexed newOwner);

    constructor(address initialOwner) {
        if (initialOwner == address(0)) revert OwnableInvalidOwner(address(0));
        owner = initialOwner;
        emit OwnershipTransferred(address(0), initialOwner);
    }

    modifier onlyOwner() {
        if (msg.sender != owner) revert OwnableUnauthorizedAccount(msg.sender);
        _;
    }

    function transferOwnership(address newOwner) external onlyOwner {
        if (newOwner == address(0)) revert OwnableInvalidOwner(address(0));
        pendingOwner = newOwner;
        emit OwnershipTransferStarted(owner, newOwner);
    }

    function acceptOwnership() external {
        if (msg.sender != pendingOwner) revert OwnableUnauthorizedAccount(msg.sender);
        address oldOwner = owner;
        owner = pendingOwner;
        pendingOwner = address(0);
        emit OwnershipTransferred(oldOwner, owner);
    }
}

/**
 * @title ECDSAVerifierLib
 * @notice Malleability-safe ECDSA signature recovery (rejects high-s & invalid v values).
 */
library ECDSAVerifierLib {
    // secp256k1n / 2
    uint256 private constant HALF_SECP256K1_N =
        0x7FFFFFFFFFFFFFFFFFFFFFFFFFFFFFFF5D576E7357A4501DDFE92F46681B20A0;

    function tryRecover(bytes32 digest, bytes calldata signature)
        internal
        pure
        returns (address recovered, bool valid)
    {
        if (signature.length != 65) {
            return (address(0), false);
        }

        bytes32 r;
        bytes32 s;
        uint8 v;

        assembly {
            r := calldataload(signature.offset)
            s := calldataload(add(signature.offset, 32))
            v := byte(0, calldataload(add(signature.offset, 64)))
        }

        if (uint256(s) > HALF_SECP256K1_N) {
            return (address(0), false);
        }
        if (v != 27 && v != 28) {
            return (address(0), false);
        }

        recovered = ecrecover(digest, v, r, s);
        if (recovered == address(0)) {
            return (address(0), false);
        }
        return (recovered, true);
    }
}
