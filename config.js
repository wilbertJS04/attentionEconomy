// ── Stock name to ticker mapping ──────────────────────────────────────────────
const stockMap = {
    'apple':     'AAPL',
    'amazon':    'AMZN',
    'google':    'GOOGL',
    'alphabet':  'GOOGL',
    'microsoft': 'MSFT',
    'tesla':     'TSLA',
    'netflix':   'NFLX',
    'facebook':  'META',
    'meta':      'META',
    'twitter':   'TWTR',
    'nvidia':    'NVDA',
};

// ── Sample price data (used when Alpha Vantage limit is reached) ──────────────
const samplePrices = {
    'AAPL':  { price: 248.80, change24h: -1.62, volume: 45000000, high: 250.10, low: 245.30, open: 249.50 },
    'GOOGL': { price: 274.34, change24h: -2.34, volume: 28000000, high: 278.00, low: 272.10, open: 276.80 },
    'MSFT':  { price: 356.77, change24h: -2.51, volume: 32000000, high: 360.00, low: 354.20, open: 359.00 },
    'AMZN':  { price: 185.50, change24h: -1.10, volume: 35000000, high: 188.00, low: 183.00, open: 187.00 },
    'TSLA':  { price: 172.30, change24h:  1.20, volume: 90000000, high: 175.00, low: 169.00, open: 170.50 },
    'META':  { price: 510.20, change24h:  0.80, volume: 18000000, high: 514.00, low: 506.00, open: 508.00 },
    'NVDA':  { price: 875.40, change24h:  2.10, volume: 42000000, high: 882.00, low: 868.00, open: 870.00 },
};

module.exports = { stockMap, samplePrices };
