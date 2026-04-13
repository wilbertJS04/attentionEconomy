const axios = require('axios');
const { agent } = require('./stockFetcher');
const { formatDate } = require('./dateUtils');

// ── Build the prompt sent to Groq ─────────────────────────────────────────────
function buildPrompt(prices, tweetSentiment, centerDate) {
    const topStocks = Object.keys(tweetSentiment);

    const lines = [
        `You are a professional stock market analyst with expertise in social media sentiment analysis.`,
        `Analyze the following data combining stock prices AND Twitter sentiment for the week of ${formatDate(centerDate)}.`,
        ``,
        `=== TOP 3 MOST TWEETED STOCKS (WEEK OF ${formatDate(centerDate)}) ===`,
        `Ranked by tweet volume: ${topStocks.join(' > ')}`,
        ``,
        `=== STOCK PRICE + TWITTER SENTIMENT DATA ===`,
    ];

    for (const symbol of topStocks) {
        const data = prices[symbol];
        const ts   = tweetSentiment[symbol];

        if (data) {
            lines.push(`\n${symbol} (${ts?.stockName || symbol}) - Price Data:`);
            lines.push(`  Current Price : $${data.price.toFixed(2)}`);
            lines.push(`  Daily Change  : ${data.change24h.toFixed(2)}%`);
            lines.push(`  Daily High    : $${data.high.toFixed(2)}`);
            lines.push(`  Daily Low     : $${data.low.toFixed(2)}`);
            lines.push(`  Open Price    : $${data.open.toFixed(2)}`);
            lines.push(`  Volume        : ${data.volume.toFixed(0)}`);
        }

        if (ts) {
            lines.push(`\n${symbol} - Twitter Sentiment (${ts.tweetCount} tweets this week):`);
            lines.push(`  Overall Sentiment  : ${ts.sentimentLabel.toUpperCase()}`);
            lines.push(`  Avg 1-Day Return   : ${ts.avgReturn1d}%`);
            lines.push(`  Avg Volatility     : ${ts.avgVolatility}`);
            if (ts.sampleTweets.length > 0) {
                lines.push(`  Sample Tweets:`);
                ts.sampleTweets.forEach((t, i) => lines.push(`    ${i+1}. "${t}"`));
            }
        }
    }

    lines.push(`\n=== YOUR TASK ===`);
    lines.push(`Using BOTH price data AND Twitter sentiment for the week of ${formatDate(centerDate)}:`);
    lines.push(`1. Determine overall sentiment for each stock (bullish, bearish, or neutral)`);
    lines.push(`2. Assign a confidence score between 0.0 and 1.0`);
    lines.push(`3. Give a 1-2 sentence reasoning combining price action AND tweet sentiment`);
    lines.push(`4. Write a DETAILED market summary of at least 5 sentences that:`);
    lines.push(`   - Mentions each of the 3 stocks by name and ticker`);
    lines.push(`   - Explains how tweet volume that week correlates with price movement`);
    lines.push(`   - Describes the overall market mood based on weekly social sentiment`);
    lines.push(`   - Highlights any divergence between price signals and tweet sentiment`);
    lines.push(`   - Gives a forward-looking outlook based on the combined weekly data`);
    lines.push(``);
    lines.push(`Reply ONLY with valid JSON in exactly this format, no extra text:`);

    const exampleSentiment = {};
    topStocks.forEach(sym => {
        exampleSentiment[sym] = {
            direction: "bullish",
            confidence: 0.75,
            price_signal: "bullish",
            tweet_signal: "positive",
            reasoning: `${sym} price action and weekly Twitter sentiment analyzed together.`
        };
    });

    lines.push(JSON.stringify({
        sentiment: exampleSentiment,
        market_summary: "Detailed 5-sentence summary for the week..."
    }, null, 2));

    return lines.join('\n');
}

// ── Send prompt to Groq and return parsed JSON response ───────────────────────
async function getGroqSentiment(prompt) {
    const apiKey = process.env.GROQ_API_KEY;
    if (!apiKey || apiKey.trim() === '') {
        throw new Error('GROQ_API_KEY not set in .env file. Please add it.');
    }

    const response = await axios.post(
        'https://api.groq.com/openai/v1/chat/completions',
        {
            model: 'llama-3.3-70b-versatile',
            messages: [{ role: 'user', content: prompt }],
            max_tokens: 2000,
            temperature: 0.2
        },
        {
            headers: {
                'Authorization': `Bearer ${apiKey}`,
                'Content-Type': 'application/json'
            },
            httpsAgent: agent,
            timeout: 30000
        }
    );

    const text  = response.data.choices[0].message.content;
    const clean = text.replace(/```json\n?/g, '').replace(/```\n?/g, '').trim();
    return JSON.parse(clean);
}

module.exports = { buildPrompt, getGroqSentiment };
