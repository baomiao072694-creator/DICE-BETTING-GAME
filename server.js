const express = require('express');
const http = require('http');
const socketIo = require('socket.io');
const sqlite3 = require('sqlite3').verbose();
const path = require('path');

const app = express();
const server = http.createServer(app);
const io = socketIo(server);
const PORT = process.env.PORT || 3000;

// 数据库初始化
const db = new sqlite3.Database('./game.db');

// 创建数据库表（之前提供的完整代码）
db.serialize(() => {
    // 创建用户表
    db.run(`CREATE TABLE IF NOT EXISTS users (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        username TEXT UNIQUE,
        balance INTEGER DEFAULT 1000,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )`);
    
    // 创建游戏记录表
    db.run(`CREATE TABLE IF NOT EXISTS game_history (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        dice1 INTEGER,
        dice2 INTEGER,
        dice3 INTEGER,
        sum INTEGER,
        type TEXT,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )`);
    
    // 创建投注记录表
    db.run(`CREATE TABLE IF NOT EXISTS bets (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        user_id INTEGER,
        game_id INTEGER,
        bet_type TEXT,
        amount INTEGER,
        payout INTEGER,
        win BOOLEAN,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY(user_id) REFERENCES users(id)
    )`);
    
    // 创建提现记录表
    db.run(`CREATE TABLE IF NOT EXISTS withdraw_records (
        id TEXT PRIMARY KEY,
        user_id INTEGER,
        amount INTEGER,
        fee INTEGER DEFAULT 2,
        receive_amount INTEGER,
        usdt_address TEXT,
        status TEXT DEFAULT 'pending',
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        processed_at DATETIME,
        admin_notes TEXT,
        FOREIGN KEY(user_id) REFERENCES users(id)
    )`);
    
    // 创建默认用户
    db.run(`INSERT OR IGNORE INTO users (username, balance) VALUES ('player1', 1000)`);
});

// 中间件设置
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// 静态文件服务
app.use(express.static(path.join(__dirname, 'public')));

// 设置视图引擎（可选）
app.set('views', path.join(__dirname, 'views'));
app.set('view engine', 'html');

// 路由
app.get('/', (req, res) => {
    res.sendFile(path.join(__dirname, 'views', 'index.html'));
});

app.get('/admin', (req, res) => {
    res.sendFile(path.join(__dirname, 'views', 'admin.html'));
});

// API端点（这里只写一部分，完整代码请参考之前的回复）
app.post('/api/recharge', (req, res) => {
    const { username, amount } = req.body;
    
    db.run('UPDATE users SET balance = balance + ? WHERE username = ?', 
        [amount, username], 
        function(err) {
            if (err) {
                res.status(500).json({ error: err.message });
                return;
            }
            
            if (this.changes > 0) {
                io.emit('balanceUpdate', { username, amount });
                res.json({ success: true, message: '充值成功' });
            } else {
                res.status(404).json({ error: '用户不存在' });
            }
        });
});

app.post('/api/withdraw', (req, res) => {
    const { userId, withdrawData } = req.body;
    
    db.get('SELECT balance FROM users WHERE id = ?', [userId], (err, row) => {
        if (err || !row) {
            res.status(400).json({ error: '用户不存在' });
            return;
        }
        
        if (row.balance < withdrawData.amount) {
            res.status(400).json({ error: '余额不足' });
            return;
        }
        
        db.run('UPDATE users SET balance = balance - ? WHERE id = ?',
            [withdrawData.amount, userId], 
            function(err) {
                if (err) {
                    res.status(500).json({ error: '提现失败' });
                    return;
                }
                
                db.run(`INSERT INTO withdraw_records 
                        (id, user_id, amount, fee, receive_amount, usdt_address, status) 
                        VALUES (?, ?, ?, ?, ?, ?, ?)`,
                    [withdrawData.id, userId, withdrawData.amount, 
                     withdrawData.fee, withdrawData.receive, 
                     withdrawData.usdtAddress, 'pending'],
                    function(err) {
                        if (err) {
                            db.run('UPDATE users SET balance = balance + ? WHERE id = ?',
                                [withdrawData.amount, userId]);
                            res.status(500).json({ error: '保存记录失败' });
                            return;
                        }
                        
                        io.to(userId.toString()).emit('balanceUpdate', row.balance - withdrawData.amount);
                        io.emit('newWithdraw', {
                            id: withdrawData.id,
                            userId,
                            amount: withdrawData.amount,
                            usdtAddress: withdrawData.usdtAddress
                        });
                        
                        res.json({ 
                            success: true, 
                            message: '提现申请已提交',
                            withdrawId: withdrawData.id
                        });
                    });
            });
    });
});

// 更多API端点...（根据之前提供的完整代码添加）

// 游戏状态
let gameState = {
    isBettingTime: true,
    timer: 15,
    gamePhase: 'betting',
    currentBets: new Map()
};

let gameTimer;

// 游戏逻辑函数
function startGame() {
    // 每60秒开奖一次
    setInterval(() => {
        gameState.gamePhase = 'betting';
        gameState.isBettingTime = true;
        gameState.timer = 15;
        
        io.emit('gameState', gameState);
        
        gameTimer = setInterval(() => {
            gameState.timer--;
            
            if (gameState.timer <= 0) {
                clearInterval(gameTimer);
                drawLottery();
            } else {
                io.emit('gameState', gameState);
            }
        }, 1000);
    }, 60000);
}

function drawLottery() {
    // 开奖逻辑（之前提供的完整代码）
    // 这里需要添加之前提供的完整drawLottery函数代码
}

// Socket.io连接处理
io.on('connection', (socket) => {
    console.log('用户连接:', socket.id);
    
    let userId = 1;
    
    // 获取初始数据
    socket.on('getInitialData', () => {
        socket.emit('gameState', gameState);
        
        db.all('SELECT * FROM game_history ORDER BY created_at DESC LIMIT 20', (err, rows) => {
            if (!err) socket.emit('history', rows);
        });
        
        db.get('SELECT balance FROM users WHERE id = ?', [userId], (err, row) => {
            if (!err && row) socket.emit('balanceUpdate', row.balance);
        });
    });
    
    // 下注处理
    socket.on('placeBet', (betData) => {
        // 下注逻辑（之前提供的完整代码）
    });
    
    // 提现处理
    socket.on('submitWithdraw', (withdrawData) => {
        // 提现逻辑（之前提供的完整代码）
    });
    
    // 断开连接
    socket.on('disconnect', () => {
        console.log('用户断开:', socket.id);
    });
});

// 启动服务器
server.listen(PORT, () => {
    console.log(`✅ 服务器运行在 http://localhost:${PORT}`);
    console.log(`🔧 后台管理: http://localhost:${PORT}/admin`);
    console.log(`🎮 玩家界面: http://localhost:${PORT}`);
    
    // 启动游戏
    startGame();
});

// 错误处理
process.on('uncaughtException', (err) => {
    console.error('未捕获的异常:', err);
});

process.on('unhandledRejection', (reason, promise) => {
    console.error('未处理的Promise拒绝:', reason);
});