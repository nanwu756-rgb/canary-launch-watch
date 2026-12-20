// SPDX-License-Identifier: GPL-3.0-only
pragma solidity 0.8.30;

import {ERC20} from "@openzeppelin/contracts/token/ERC20/ERC20.sol";

/// @notice A fixed, public allocation of no-value BSC testnet credentials.
/// @dev Independent Canary pilot. The MORE OpenFour fork token is a reference only.
contract CanaryPilot is ERC20 {
    address public constant referenceToken = 0x54cFa364f251c062cd018216Ba26fa99b5868bEE;

    error WrongChain();
    error InvalidSize();
    error InvalidParticipant();
    error DuplicateParticipant();
    error NonTransferable();

    constructor(address[] memory participants) ERC20("Canary Pilot - No Value", "PILOT") {
        if (block.chainid != 97) revert WrongChain();
        if (participants.length < 5 || participants.length > 8) revert InvalidSize();
        for (uint256 i = 0; i < participants.length; ++i) {
            address participant = participants[i];
            // Code absence at construction cannot establish personal control.
            if (participant == address(0) || participant == address(this) || participant.code.length != 0) {
                revert InvalidParticipant();
            }
            if (balanceOf(participant) != 0) revert DuplicateParticipant();
            _mint(participant, 1);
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
