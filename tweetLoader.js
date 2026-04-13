const fs   = require('fs');
const path = require('path');
const { stockMap }           = require('./config');
const { parseCSVDate, formatDate } = require('./dateUtils');

// ── Load and filter tweets for the 7-day window around centerDate ─────────────
function loadTweetSentiment(centerDate) {
    const csvPath = path.join(__dirname, 'tweetsData.csv');
    if (!fs.existsSync(csvPath)) {
        console.log('  ⚠ tweetsData.csv not found');
        return {};
    }

    const content = fs.readFileSync(csvPath, 'utf8');
    const lines   = content.split('\n').filter(l => l.trim());

    // 7-day window: centerDate ± 3 days
    const weekStart = new Date(centerDate);
    weekStart.setDate(weekStart.getDate() - 3);
    const weekEnd = new Date(centerDate);
    weekEnd.setDate(weekEnd.getDate() + 3);

    console.log(`\n  📅 Analyzing week: ${formatDate(weekStart)} → ${formatDate(weekEnd)}`);

    const sentimentByStock = {};
    let weekCount = 0;

    for (let i = 1; i < lines.length; i++) {
        const cols      = lines[i].split(',');
        if (cols.length < 14) continue;

        const tweet     = (cols[1] || '').trim();
        const stockName = (cols[2] || '').trim().toLowerCase();
        const date      = parseCSVDate(cols[3]);

        if (!date || date < weekStart || date > weekEnd) continue;
        weekCount++;

        // Clamp return to ±50% to filter out data outliers
        const rawReturn1d  = parseFloat(cols[5])  || 0;
        const return1d     = Math.max(-0.5, Math.min(0.5, rawReturn1d));
        const volatility   = parseFloat(cols[10]) || 0;
        const lstmPolarity = Math.max(-1, Math.min(1, parseFloat(cols[12]) || 0));
        const textPolarity = Math.max(-1, Math.min(1, parseFloat(cols[13]) || 0));

        // Match stock name to ticker symbol
        let ticker = null;
        for (const [key, sym] of Object.entries(stockMap)) {
            if (stockName.includes(key)) { ticker = sym; break; }
        }
        if (!ticker) continue;

        if (!sentimentByStock[ticker]) {
            sentimentByStock[ticker] = {
                tweets: [], lstmSum: 0, textSum: 0,
                returnSum: 0, volatilitySum: 0, count: 0,
                stockName: (cols[2] || '').trim().split('&')[0].trim().substring(0, 30)
            };
        }

        if (tweet.length > 10) sentimentByStock[ticker].tweets.push(tweet.substring(0, 120));
        sentimentByStock[ticker].lstmSum       += lstmPolarity;
        sentimentByStock[ticker].textSum       += textPolarity;
        sentimentByStock[ticker].returnSum     += return1d;
        sentimentByStock[ticker].volatilitySum += volatility;
        sentimentByStock[ticker].count++;
    }

    console.log(`  📊 Total tweets found this week: ${weekCount}`);

    if (weekCount === 0) {
        console.log(`\n  ⚠ No tweets found for this week.`);
        console.log(`  ℹ CSV data range is approximately 2016–2019.`);
        console.log(`  ℹ Try a date like: 15/03/2018 or 01/06/2017\n`);
        return {};
    }

    return buildSummary(sentimentByStock, formatDate(centerDate));
}

// ── Aggregate tweet data, compute averages, return top 3 by volume ────────────
function buildSummary(sentimentByStock, periodLabel) {
    const sorted = Object.entries(sentimentByStock)
        .sort(([, a], [, b]) => b.count - a.count)
        .slice(0, 3);

    console.log(`\n  🏆 Top 3 most tweeted stocks (week of ${periodLabel}):`);

    const summary = {};
    for (const [ticker, data] of sorted) {
        if (data.count === 0) continue;

        const avgLSTM   = data.lstmSum       / data.count;
        const avgText   = data.textSum       / data.count;
        const avgReturn = data.returnSum     / data.count;
        const avgVol    = data.volatilitySum / data.count;
        const combined  = (avgLSTM + avgText) / 2;
        const label     = combined > 0.05  ? 'positive' :
                          combined < -0.05 ? 'negative' : 'neutral';

        summary[ticker] = {
            stockName:     data.stockName,
            tweetCount:    data.count,
            sentimentLabel: label,
            avgReturn1d:   (avgReturn * 100).toFixed(2) + '%',
            avgVolatility: avgVol.toFixed(4),
            sampleTweets:  data.tweets.slice(0, 3)
        };

        console.log(`  ✓ #${Object.keys(summary).length} ${ticker} (${data.stockName}): ${data.count} tweets | ${label}`);
    }

    return summary;
}

module.exports = { loadTweetSentiment };
