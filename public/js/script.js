// 游戏状态
let gameState = {
    balance: 1000,
    currentBet: {
        type: null,
        amount: 0
    },
    selectedAmount: 0,
    isBettingTime: true,
    timer: 15,
    gamePhase: 'betting'
};

// 提现状态
let withdrawState = {
    amount: 0,
    usdtAddress: '',
    fee: 2,
    minWithdraw: 100,
    maxWithdraw: 10000
};

// Socket连接
const socket = io();

// DOM元素
const balanceEl = document.getElementById('balance');
const diceEls = [document.getElementById('dice1'), document.getElementById('dice2'), document.getElementById('dice3')];
const sumEl = document.getElementById('sum');
// ... 更多DOM元素

// 初始化函数
function init() {
    generateQRCode();
    setupEventListeners();
    initWithdraw();
    socket.emit('getInitialData');
}

// 二维码生成
function generateQRCode() {
    const address = walletAddressEl.value;
    QRCode.toCanvas(document.querySelector('#qrcode canvas'), address, {
        width: 200,
        margin: 2,
        color: {
            dark: '#000000',
            light: '#FFFFFF'
        }
    }, function(error) {
        if (error) console.error(error);
    });
}

// 设置事件监听器
function setupEventListeners() {
    // 投注方向选择
    betOptions.forEach(option => {
        option.addEventListener('click', () => {
            betOptions.forEach(opt => opt.classList.remove('active'));
            option.classList.add('active');
            gameState.currentBet.type = option.dataset.bet;
            updateBetDisplay();
        });
    });

    // 投注金额选择
    amountBtns.forEach(btn => {
        btn.addEventListener('click', () => {
            const amount = parseInt(btn.dataset.amount);
            gameState.selectedAmount = amount;
            
            amountBtns.forEach(b => b.classList.remove('active'));
            btn.classList.add('active');
            
            if (gameState.currentBet.type) {
                gameState.currentBet.amount += amount;
                if (gameState.currentBet.amount > gameState.balance) {
                    gameState.currentBet.amount = gameState.balance;
                    showToast('余额不足！', 'error');
                }
                updateBetDisplay();
            }
        });
    });

    // 确认投注
    placeBetBtn.addEventListener('click', placeBet);

    // 清除投注
    clearBetBtn.addEventListener('click', () => {
        gameState.currentBet = { type: null, amount: 0 };
        gameState.selectedAmount = 0;
        amountBtns.forEach(b => b.classList.remove('active'));
        betOptions.forEach(opt => opt.classList.remove('active'));
        updateBetDisplay();
    });

    // 充值按钮
    document.getElementById('rechargeBtn').addEventListener('click', () => {
        rechargeModal.classList.add('show');
    });

    // 提现按钮
    document.getElementById('withdrawBtn').addEventListener('click', () => {
        if (gameState.balance < withdrawState.minWithdraw) {
            showToast(`最低提现${withdrawState.minWithdraw}分，当前余额不足`, 'error');
            return;
        }
        withdrawModal.classList.add('show');
        resetWithdrawForm();
    });

    // 关闭模态框
    document.querySelectorAll('.close-modal').forEach(btn => {
        btn.addEventListener('click', function() {
            this.closest('.modal').classList.remove('show');
        });
    });

    // 复制地址
    copyAddressBtn.addEventListener('click', () => {
        walletAddressEl.select();
        document.execCommand('copy');
        showToast('地址已复制到剪贴板！', 'success');
    });

    // Socket事件监听
    socket.on('gameState', handleGameStateUpdate);
    socket.on('diceResult', handleDiceResult);
    socket.on('betResult', handleBetResult);
    socket.on('history', handleHistoryUpdate);
    socket.on('recentBets', updateRecentBets);
    socket.on('balanceUpdate', updateBalance);
    socket.on('withdrawRecords', handleWithdrawRecords);
    socket.on('withdrawUpdate', (update) => {
        showToast(`提现申请 ${update.id} 状态更新为: ${update.status}`, 'info');
    });
}

// 初始化提现功能
function initWithdraw() {
    setupWithdrawEventListeners();
    
    withdrawAmountEl.value = withdrawState.minWithdraw;
    withdrawState.amount = withdrawState.minWithdraw;
    updateWithdrawDisplay();
}

// 设置提现事件监听器
function setupWithdrawEventListeners() {
    // 提现金额按钮
    amountBtnsSm.forEach(btn => {
        btn.addEventListener('click', () => {
            const amount = parseInt(btn.dataset.amount);
            withdrawAmountEl.value = amount;
            withdrawState.amount = amount;
            
            amountBtnsSm.forEach(b => b.classList.remove('active'));
            btn.classList.add('active');
            
            updateWithdrawDisplay();
        });
    });

    // 提现金额输入
    withdrawAmountEl.addEventListener('input', (e) => {
        withdrawState.amount = parseInt(e.target.value) || 0;
        updateWithdrawDisplay();
        
        amountBtnsSm.forEach(b => {
            b.classList.toggle('active', parseInt(b.dataset.amount) === withdrawState.amount);
        });
    });

    // USDT地址输入
    usdtAddressEl.addEventListener('input', (e) => {
        withdrawState.usdtAddress = e.target.value.trim();
        validateWithdrawForm();
    });

    // 提交提现申请
    submitWithdrawBtn.addEventListener('click', submitWithdraw);

    // 查看提现记录
    viewRecordsBtn.addEventListener('click', () => {
        withdrawSuccessModal.classList.remove('show');
        showWithdrawRecords();
    });
}

// 更多函数...（这里需要添加之前提供的所有JavaScript函数）

// 页面加载完成后初始化
document.addEventListener('DOMContentLoaded', init);