// SPDX-License-Identifier: MIT
pragma solidity 0.8.28;
import "../contracts/SandboxBusinessMarket.sol";
interface VmTest { function chainId(uint256) external; }
contract Actor {
    function claim(SandboxMockUSD m) external {m.claim();}
    function approve(SandboxMockUSD m,address spender,uint256 a) external {m.approve(spender,a);}
    function buy(SandboxBusinessMarket m,uint256 a) external {m.buy(a);}
    function mint(SandboxBusinessUnits u,uint256 a) external {u.mint(address(this),a);}
}
contract SandboxBusinessMarketTest {
    VmTest constant vm=VmTest(address(uint160(uint256(keccak256("hevm cheat code")))));
    SandboxBusinessMarket m;
    SandboxMockUSD c;
    SandboxBusinessUnits u;
    Actor a;
    function setUp() public {m=new SandboxBusinessMarket();c=m.mockUSD();u=m.units();a=new Actor();}
    function testMockCheckout() public {
        a.claim(c);a.approve(c,address(m),150e6);a.buy(m,150e6);
        require(c.balanceOf(address(a))==850e6,"credit");
        require(c.balanceOf(address(m))==150e6,"receipt");
        require(u.balanceOf(address(a))==150e6 && u.totalSupply()==150e6,"units");
        require(c.allowance(address(a),address(m))==0,"allowance");
    }
    function testRejectBelowMinimum() public {
        a.claim(c);a.approve(c,address(m),99e6);
        try a.buy(m,99e6) {revert("unexpected purchase");} catch {}
        require(u.totalSupply()==0,"no mint");
    }
    function testRejectWithoutApproval() public {
        a.claim(c);
        try a.buy(m,100e6) {revert("unexpected purchase");} catch {}
        require(u.totalSupply()==0 && c.balanceOf(address(a))==1000e6,"unchanged");
    }
    function testRejectRepeatFaucet() public {
        a.claim(c);try a.claim(c) {revert("duplicate faucet");} catch {}
        require(c.balanceOf(address(a))==1000e6,"only once");
    }
    function testRejectDirectMint() public {
        try a.mint(u,100e6) {revert("unexpected mint");} catch {}
        require(u.totalSupply()==0,"no mint");
    }
    function testRejectMainnet() public {
        vm.chainId(1);
        try new SandboxBusinessMarket() returns (SandboxBusinessMarket market) {revert("unexpected mainnet deployment");} catch {}
        vm.chainId(31337);
    }
}
