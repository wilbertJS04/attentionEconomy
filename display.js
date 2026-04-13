const { formatDate } = require('./dateUtils');

// ── Print sentiment analysis results to terminal ──────────────────────────────
function displaySentiment(result, tweetSentiment, centerDate) {
    const directionEmoji = { bullish: '🟢', bearish: '🔴', neutral: '🟡' };
    const rankEmoji      = ['🥇', '🥈', '🥉'];

    console.log('\n' + '═'.repeat(65));
    console.log(`📊  WEEKLY SENTIMENT — WEEK OF ${formatDate(centerDate)}`);
    console.log(`🕐  Generated: ${new Date().toLocaleString()}`);
    console.log('═'.repeat(65));

    let rank = 0;
    for (const [stock, data] of Object.entries(result.sentiment)) {
        const emoji      = directionEmoji[data.direction] || '⚪';
        const confidence = (data.confidence * 100).toFixed(0);
        const bar        = '█'.repeat(Math.round(data.confidence * 10)) + '░'.repeat(10 - Math.round(data.confidence * 10));
        const ts         = tweetSentiment[stock];

        console.log(`\n${rankEmoji[rank] || '  '} ${emoji}  ${stock.padEnd(6)} ${data.direction.toUpperCase().padEnd(8)} [${bar}] ${confidence}%`);
        console.log(`     🐦 Tweet Volume  : ${ts?.tweetCount || 0} tweets this week`);
        console.log(`     📈 Price Signal  : ${data.price_signal || 'N/A'}`);
        console.log(`     💬 Tweet Signal  : ${data.tweet_signal || 'N/A'}`);
        console.log(`     📌 ${data.reasoning}`);
        rank++;
    }

    console.log('\n' + '─'.repeat(65));
    console.log(`📝  WEEKLY MARKET SUMMARY (Week of ${formatDate(centerDate)}):`);
    console.log('─'.repeat(65));

    // Word-wrap summary at 63 characters
    const words = result.market_summary.split(' ');
    let line = '     ';
    for (const word of words) {
        if ((line + word).length > 63) {
            console.log(line);
            line = '     ' + word + ' ';
        } else {
            line += word + ' ';
        }
    }
    if (line.trim()) console.log(line);

    console.log('\n' + '═'.repeat(65) + '\n');
}

module.exports = { displaySentiment };
