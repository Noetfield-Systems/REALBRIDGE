// SPDX-License-Identifier: MIT
pragma solidity 0.8.28;
/// Nontransferable fictional community units. Local and Base Sepolia only; never production rights.
contract GenesisTestDistributor {
    bytes32 public immutable campaign;
    bytes32 public immutable root;
    uint256 public immutable cap;
    uint64 public immutable start;
    uint64 public immutable cliff;
    uint64 public immutable end;
    uint256 public totalClaimed;
    mapping(address=>uint256) public balanceOf;
    event Claimed(address indexed account,uint256 amount,uint256 cumulative);
    constructor(bytes32 campaign_,bytes32 root_,uint256 cap_,uint64 start_,uint64 cliff_,uint64 end_) {
        require(block.chainid==84532||block.chainid==31337,"TESTNET_ONLY");
        require(campaign_!=bytes32(0)&&root_!=bytes32(0)&&cap_>0,"CONFIG");
        require(start_<=cliff_&&cliff_<=end_&&end_>start_,"SCHEDULE");
        campaign=campaign_;root=root_;cap=cap_;start=start_;cliff=cliff_;end=end_;
    }
    function leaf(address account,uint256 allocation) public view returns(bytes32) {
        return sha256(abi.encodePacked(campaign,account,allocation));
    }
    function valid(address account,uint256 allocation,bytes32[] calldata proof) public view returns(bool) {
        bytes32 n=leaf(account,allocation);
        for(uint256 i;i<proof.length;i++){bytes32 p=proof[i];n=n<p?sha256(abi.encodePacked(n,p)):sha256(abi.encodePacked(p,n));}
        return n==root;
    }
    function vested(uint256 allocation) public view returns(uint256) {
        require(allocation<=cap,"ALLOCATION");
        if(block.timestamp<cliff)return 0;
        if(block.timestamp>=end)return allocation;
        uint256 elapsed=block.timestamp-start;
        uint256 duration=end-start;
        return (allocation/duration)*elapsed + ((allocation%duration)*elapsed)/duration;
    }
    function claim(uint256 allocation,bytes32[] calldata proof) external {
        require(allocation>0&&allocation<=cap&&valid(msg.sender,allocation,proof),"PROOF");
        uint256 v=vested(allocation);uint256 old=balanceOf[msg.sender];
        require(v>old,"NOTHING_VESTED");
        uint256 delta=v-old;
        require(delta<=cap-totalClaimed,"CAP");
        balanceOf[msg.sender]=v;totalClaimed+=delta;emit Claimed(msg.sender,delta,v);
    }
}
