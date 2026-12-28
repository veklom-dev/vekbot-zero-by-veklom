// SPDX-License-Identifier: Apache-2.0
pragma solidity >=0.8.24 <0.10.0;

import "../src/VeklomSecurityBase.sol";

interface Vm {
    function prank(address msgSender) external;
    function startPrank(address msgSender) external;
    function stopPrank() external;
    function warp(uint256 newTimestamp) external;
    function addr(uint256 privateKey) external pure returns (address);
    function sign(uint256 privateKey, bytes32 digest) external pure returns (uint8 v, bytes32 r, bytes32 s);
    function expectRevert(bytes4 revertData) external;
    function expectRevert(bytes calldata revertData) external;
    function assume(bool condition) external pure;
}

abstract contract VeklomTestBase {
    Vm internal constant vm = Vm(address(uint160(uint256(keccak256("hevm cheat code")))));

    error AssertionFailed(string message);

    function assertEq(uint256 a, uint256 b, string memory msgText) internal pure {
        if (a != b) revert AssertionFailed(msgText);
    }

    function assertEq(address a, address b, string memory msgText) internal pure {
        if (a != b) revert AssertionFailed(msgText);
    }

    function assertEq(bytes32 a, bytes32 b, string memory msgText) internal pure {
        if (a != b) revert AssertionFailed(msgText);
    }

    function assertTrue(bool condition, string memory msgText) internal pure {
        if (!condition) revert AssertionFailed(msgText);
    }

    function assertFalse(bool condition, string memory msgText) internal pure {
        if (condition) revert AssertionFailed(msgText);
    }
}

contract MockUSDC is IERC20Minimal {
    string public constant name = "USD Coin";
    string public constant symbol = "USDC";
    uint8 public constant decimals = 6;

    mapping(address => uint256) public override balanceOf;
    mapping(address => mapping(address => uint256)) public allowance;

    function mint(address to, uint256 amount) external {
        balanceOf[to] += amount;
    }

    function approve(address spender, uint256 amount) external returns (bool) {
        allowance[msg.sender][spender] = amount;
        return true;
    }

    function transfer(address recipient, uint256 amount) external override returns (bool) {
        require(balanceOf[msg.sender] >= amount, "USDC: insufficient balance");
        balanceOf[msg.sender] -= amount;
        balanceOf[recipient] += amount;
        return true;
    }

    function transferFrom(address sender, address recipient, uint256 amount)
        external
        override
        returns (bool)
    {
        require(balanceOf[sender] >= amount, "USDC: insufficient balance");
        require(allowance[sender][msg.sender] >= amount, "USDC: insufficient allowance");
        allowance[sender][msg.sender] -= amount;
        balanceOf[sender] -= amount;
        balanceOf[recipient] += amount;
        return true;
    }
}
