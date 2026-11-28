// SPDX-License-Identifier: MIT
pragma solidity 0.8.28;
import "../contracts/SandboxBusinessMarket.sol";
interface VmDeploy {function envUint(string calldata) external returns(uint256);function startBroadcast(uint256) external;function stopBroadcast() external;}
contract DeploySandbox {
    VmDeploy constant vm=VmDeploy(address(uint160(uint256(keccak256("hevm cheat code")))));
    function run() external returns(SandboxBusinessMarket market) {
        require(block.chainid==84532,"BASE_SEPOLIA_ONLY");
        vm.startBroadcast(vm.envUint("TESTNET_DEPLOYER_KEY"));
        market=new SandboxBusinessMarket();
        vm.stopBroadcast();
    }
}
