require('dotenv').config();
const http  = require('http');
const axios = require('axios');
const fs    = require('fs');
const path  = require('path');

const { loadTweetSentiment }            = require('./tweetLoader');
const { fetchMarketData, agent }        = require('./stockFetcher');
const { buildPrompt, getGroqSentiment } = require('./groqClient');
const { parseCSVDate, formatDate }      = require('./dateUtils');

const PORT = 3000;

// ── Generate synthetic candles from CSV weekly data ───────────────────────────
// Used as fallback when Alpha Vantage does not return historical data
function generateSyntheticCandles(symbol, centerDate, tweetSentiment) {
    const ts = tweetSentiment[symbol];
    if (!ts) return [];

    const avgReturn = parseFloat(ts.avgReturn1d) / 100 || 0.001;
    const avgVol    = parseFloat(ts.avgVolatility) || 15;

    // Base prices per symbol (approximate 2017-2019 prices)
    const basePrices = {
        'AAPL': 155, 'GOOGL': 1050, 'MSFT': 90, 'AMZN': 1200,
        'META': 160, 'TSLA': 50,   'NVDA': 200, 'TWTR': 28, 'NFLX': 300
    };
    let price = basePrices[symbol] || 100;

    const center = new Date(centerDate);
    const from   = new Date(center); from.setDate(from.getDate() - 20);
    const candles = [];

    for (let i = 0; i < 30; i++) {
        const d = new Date(from);
        d.setDate(from.getDate() + i);

        // Skip weekends
        if (d.getDay() === 0 || d.getDay() === 6) continue;

        // Simulate daily price movement
        const dailyMove  = (Math.random() - 0.48) * (avgVol / 100) * price;
        const open       = price;
        const close      = Math.max(open * 0.9, price + dailyMove);
        const high       = Math.max(open, close) * (1 + Math.random() * 0.005);
        const low        = Math.min(open, close) * (1 - Math.random() * 0.005);
        const vol        = Math.floor(Math.random() * 30000000 + 5000000);

        candles.push({
            x:    d.toISOString().split('T')[0],
            o:    parseFloat(open.toFixed(2)),
            h:    parseFloat(high.toFixed(2)),
            l:    parseFloat(low.toFixed(2)),
            c:    parseFloat(close.toFixed(2)),
            vol,
            date: d,
            synthetic: true
        });

        price = close;
    }

    console.log(`  ℹ Using synthetic candles for ${symbol} (${candles.length} days)`);
    return candles;
}

// ── Fetch OHLC candlestick data via Clash proxy ───────────────────────────────
async function fetchCandlestickData(symbol, centerDate, tweetSentiment) {
    const apiKey = process.env.ALPHA_VANTAGE_KEY;

    // Try both endpoints
    const endpoints = [
        `https://www.alphavantage.co/query?function=TIME_SERIES_DAILY_ADJUSTED&symbol=${symbol}&outputsize=full&apikey=${apiKey}`,
        `https://www.alphavantage.co/query?function=TIME_SERIES_DAILY&symbol=${symbol}&outputsize=full&apikey=${apiKey}`
    ];

    for (const url of endpoints) {
        try {
            console.log(`  Fetching candlestick for ${symbol}...`);
            const response = await axios.get(url, {
                httpsAgent: agent,
                timeout: 20000
            });

            const data = response.data;

            // Check for API error messages
            if (data['Note'] || data['Information']) {
                console.log(`  ✗ Alpha Vantage rate limit hit for ${symbol}: ${data['Note'] || data['Information']}`);
                break;
            }

            // Try both series key formats
            const series = data['Time Series (Daily Adjusted)'] || data['Time Series (Daily)'];

            if (!series || Object.keys(series).length === 0) {
                console.log(`  ✗ No series data for ${symbol}, trying next endpoint...`);
                continue;
            }

            // Log the date range available
            const dates = Object.keys(series).sort();
            console.log(`  Alpha Vantage returned ${dates.length} days for ${symbol}: ${dates[0]} to ${dates[dates.length-1]}`);

            const center = new Date(centerDate);
            const from   = new Date(center); from.setDate(from.getDate() - 20);
            const to     = new Date(center); to.setDate(to.getDate() + 10);

            const priceKey = data['Time Series (Daily Adjusted)'] ? '5. adjusted close' : '4. close';

            const candles = Object.entries(series)
                .map(([date, v]) => ({
                    x:    date,
                    o:    parseFloat(v['1. open']),
                    h:    parseFloat(v['2. high']),
                    l:    parseFloat(v['3. low']),
                    c:    parseFloat(v[priceKey] || v['4. close']),
                    vol:  parseFloat(v['6. volume'] || v['5. volume']),
                    date: new Date(date)
                }))
                .filter(c => c.date >= from && c.date <= to)
                .sort((a, b) => a.date - b.date);

            if (candles.length > 0) {
                console.log(`  ✓ Candlestick ${symbol}: ${candles.length} real candles`);
                return candles;
            }

            console.log(`  ✗ No candles in date range for ${symbol} (${formatDate(from)} - ${formatDate(to)})`);

        } catch (err) {
            console.error(`  ✗ Candlestick fetch failed for ${symbol}:`, err.message);
        }
    }

    // Fallback: generate synthetic candles based on tweet sentiment data
    return generateSyntheticCandles(symbol, centerDate, tweetSentiment);
}

// ── HTTP Server ───────────────────────────────────────────────────────────────
const server = http.createServer(async (req, res) => {

    if (req.method === 'GET' && req.url === '/') {
        const html = fs.readFileSync(path.join(__dirname, 'public', 'index.html'));
        res.writeHead(200, { 'Content-Type': 'text/html' });
        res.end(html);
        return;
    }

    if (req.method === 'POST' && req.url === '/analyze') {
        let body = '';
        req.on('data', chunk => body += chunk);
        req.on('end', async () => {
            try {
                const { date } = JSON.parse(body);
                const centerDate = parseCSVDate(date);

                if (!centerDate || isNaN(centerDate.getTime())) {
                    res.writeHead(400, { 'Content-Type': 'application/json' });
                    res.end(JSON.stringify({ error: 'Invalid date format. Use DD/MM/YYYY' }));
                    return;
                }

                console.log(`[${new Date().toLocaleTimeString()}] Analyzing week of ${date}...`);

                const tweetSentiment = loadTweetSentiment(centerDate);
                if (Object.keys(tweetSentiment).length === 0) {
                    res.writeHead(404, { 'Content-Type': 'application/json' });
                    res.end(JSON.stringify({ error: `No tweet data found for week of ${date}. Try a date between 2016-2019.` }));
                    return;
                }

                const topStocks = Object.keys(tweetSentiment);
                console.log(`  Top stocks: ${topStocks.join(', ')}`);

                const prices = await fetchMarketData(topStocks);

                // Fetch candlesticks one by one
                const candlesticks = {};
                for (const sym of topStocks) {
                    candlesticks[sym] = await fetchCandlestickData(sym, centerDate, tweetSentiment);
                    await new Promise(r => setTimeout(r, 1500));
                }

                const prompt = buildPrompt(prices, tweetSentiment, centerDate);
                const result = await getGroqSentiment(prompt);

                res.writeHead(200, { 'Content-Type': 'application/json' });
                res.end(JSON.stringify({
                    date, topStocks, tweetSentiment, prices, candlesticks, result
                }));

            } catch (err) {
                console.error('Error:', err.message);
                res.writeHead(500, { 'Content-Type': 'application/json' });
                res.end(JSON.stringify({ error: err.message }));
            }
        });
        return;
    }

    res.writeHead(404);
    res.end('Not found');
});

server.listen(PORT, () => {
    console.log('  SentimentMarket - Weekly Stock Sentiment Analyzer');
    console.log(`  Frontend: http://localhost:${PORT}\n`);
});
