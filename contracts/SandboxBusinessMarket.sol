// SPDX-License-Identifier: MIT
pragma solidity 0.8.28;

/// @notice TESTNET ONLY. Mock credits are not USDC, fiat or any claim on an asset.
contract SandboxMockUSD {
    string public constant name = "REALBRIDGE Sandbox Credit";
    string public constant symbol = "RBTEST";
    uint8 public constant decimals = 6;
    uint256 public constant FAUCET = 1_000 * 1e6;
    uint256 public totalSupply;
    mapping(address => bool) public claimed;
    mapping(address => uint256) public balanceOf;
    mapping(address => mapping(address => uint256)) public allowance;
    event Transfer(address indexed from, address indexed to, uint256 value);
    event Approval(address indexed owner, address indexed spender, uint256 value);
    constructor() { require(block.chainid == 84532 || block.chainid == 31337, "TESTNET_ONLY"); }
    function claim() external {
        require(!claimed[msg.sender], "ALREADY_CLAIMED");
        claimed[msg.sender] = true;
        balanceOf[msg.sender] += FAUCET; totalSupply += FAUCET;
        emit Transfer(address(0), msg.sender, FAUCET);
    }
    function approve(address spender, uint256 value) external returns (bool) {
        require(spender != address(0), "ZERO_SPENDER");
        allowance[msg.sender][spender] = value;
        emit Approval(msg.sender, spender, value); return true;
    }
    function transfer(address to, uint256 amount) external returns (bool) {
        _transfer(msg.sender,to,amount); return true;
    }
    function transferFrom(address from,address to,uint256 amount) external returns (bool) {
        require(allowance[from][msg.sender] >= amount, "ALLOWANCE");
        allowance[from][msg.sender] -= amount;
        emit Approval(from,msg.sender,allowance[from][msg.sender]);
        _transfer(from,to,amount); return true;
    }
    function _transfer(address from,address to,uint256 amount) private {
        require(to != address(0) && balanceOf[from] >= amount,"BALANCE_OR_RECIPIENT");
        balanceOf[from] -= amount; balanceOf[to] += amount;
        emit Transfer(from,to,amount);
    }
}

/// @notice Non-transferable fictional units, not production security tokens.
contract SandboxBusinessUnits {
    string public constant name = "REALBRIDGE Fictional Business Units";
    string public constant symbol = "RBDEMO";
    uint8 public constant decimals = 6;
    uint256 public totalSupply;
    address public immutable market;
    mapping(address => uint256) public balanceOf;
    event Transfer(address indexed from,address indexed to,uint256 value);
    constructor() {
        require(block.chainid == 84532 || block.chainid == 31337,"TESTNET_ONLY");
        market=msg.sender;
    }
    function mint(address to,uint256 value) external {
        require(msg.sender==market && to!=address(0),"MARKET_ONLY");
        balanceOf[to]+=value; totalSupply+=value;
        emit Transfer(address(0),to,value);
    }
}

/// @notice One fictional offering. No actual funds, ownership or yield.
contract SandboxBusinessMarket {
    uint256 public constant sandboxMarker = 0x524253414e44424f58;
    uint256 public constant MINIMUM = 100 * 1e6;
    uint256 public constant CAP = 250_000 * 1e6;
    SandboxMockUSD public immutable mockUSD;
    SandboxBusinessUnits public immutable units;
    event SandboxPurchase(address indexed buyer,uint256 mockCredits,uint256 fictionalUnits);
    constructor() {
        require(block.chainid == 84532 || block.chainid == 31337,"TESTNET_ONLY");
        mockUSD=new SandboxMockUSD(); units=new SandboxBusinessUnits();
    }
    function buy(uint256 amount) external {
        require(amount>=MINIMUM,"BELOW_MINIMUM");
        require(amount<=CAP-units.totalSupply(),"CAP_EXCEEDED");
        require(mockUSD.transferFrom(msg.sender,address(this),amount),"MOCK_PAYMENT");
        units.mint(msg.sender,amount);
        emit SandboxPurchase(msg.sender,amount,amount);
    }
}
