const axios = require('axios');
const { HttpsProxyAgent } = require('https-proxy-agent');
const { samplePrices } = require('./config');

// Route all requests through Clash proxy (required in China)
const agent = new HttpsProxyAgent('http://127.0.0.1:7890');

// ── Fetch live stock prices from Alpha Vantage API ────────────────────────────
async function fetchMarketData(symbols) {
    const apiKey = process.env.ALPHA_VANTAGE_KEY;
    if (!apiKey || apiKey === 'your-alpha-vantage-key-here') {
        throw new Error('ALPHA_VANTAGE_KEY not set in .env file.');
    }

    const prices = {};

    for (const symbol of symbols) {
        try {
            const response = await axios.get(
                `https://www.alphavantage.co/query?function=GLOBAL_QUOTE&symbol=${symbol}&apikey=${apiKey}`,
                { httpsAgent: agent, timeout: 15000 }
            );

            const quote = response.data['Global Quote'];
            if (!quote || !quote['05. price']) {
                console.log(`  ✗ No live data for ${symbol}`);
                continue;
            }

            prices[symbol] = {
                price:     parseFloat(quote['05. price']),
                change24h: parseFloat(quote['10. change percent'].replace('%', '')),
                volume:    parseFloat(quote['06. volume']),
                high:      parseFloat(quote['03. high']),
                low:       parseFloat(quote['04. low']),
                open:      parseFloat(quote['02. open']),
            };
            console.log(`  ✓ ${symbol}: $${prices[symbol].price.toFixed(2)} (${prices[symbol].change24h.toFixed(2)}%)`);
            await new Promise(r => setTimeout(r, 1500));

        } catch (error) {
            console.error(`  ✗ Failed to fetch ${symbol}:`, error.message);
        }
    }

    // Fallback to sample data if Alpha Vantage limit reached
    if (Object.keys(prices).length === 0) {
        console.log('  ℹ Alpha Vantage daily limit reached — using sample price data');
        for (const sym of symbols) {
            if (samplePrices[sym]) prices[sym] = samplePrices[sym];
        }
    }

    return prices;
}

module.exports = { fetchMarketData, agent };
