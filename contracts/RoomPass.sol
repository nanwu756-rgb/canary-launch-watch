// SPDX-License-Identifier: GPL-3.0-only
pragma solidity 0.8.30;

import {ERC20} from "@openzeppelin/contracts/token/ERC20/ERC20.sol";

/// @notice A fixed invitation roster for a local exercise, with no market or issuer privileges.
/// @dev Holders are deterministic labels. There is no assumption that anyone owns these addresses.
contract RoomPass is ERC20 {
    error InvalidSize();
    error InvalidCommitment();
    error DuplicateHolder();
    error NonTransferable();

    uint256 private constant FIELD =
        21888242871839275222246405745257275088548364400416034343698204186575808495617;

    constructor(bytes32 roomId, uint256[] memory members) ERC20("Canary Room Pass", "ROOM") {
        if (members.length < 3 || members.length > 8) revert InvalidSize();
        for (uint256 i = 0; i < members.length; ++i) {
            uint256 commitment = members[i];
            if (commitment == 0 || commitment >= FIELD) revert InvalidCommitment();
            address holder = address(uint160(uint256(keccak256(abi.encode(roomId, commitment)))));
            if (holder == address(0)) revert ERC20InvalidReceiver(holder);
            if (balanceOf(holder) != 0) revert DuplicateHolder();
            _mint(holder, 1);
        }
    }

    function decimals() public pure override returns (uint8) {
        return 0;
    }

    function transfer(address, uint256) public pure override returns (bool) {
        revert NonTransferable();
    }

    function approve(address, uint256) public pure override returns (bool) {
        revert NonTransferable();
    }

    function transferFrom(address, address, uint256) public pure override returns (bool) {
        revert NonTransferable();
    }
}
