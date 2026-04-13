require('dotenv').config();

const { askDate, askRepeat }       = require('./dateUtils');
const { loadTweetSentiment }       = require('./tweetLoader');
const { fetchMarketData }          = require('./stockFetcher');
const { buildPrompt, getGroqSentiment } = require('./groqClient');
const { displaySentiment }         = require('./display');

// ── Main entry point ──────────────────────────────────────────────────────────
async function main() {
    console.log('🦈  MoneySharks — Weekly Stock Sentiment Analyzer');
    console.log('     No trading. No wallet. No database required.');
    console.log('     Powered by Alpha Vantage + Twitter Dataset + Groq AI');

    // Keep asking until user enters a date that has data in the CSV
    let centerDate     = null;
    let tweetSentiment = {};

    while (Object.keys(tweetSentiment).length === 0) {
        centerDate = await askDate();
        if (!centerDate) continue;

        console.log('\nLoading Twitter sentiment data from CSV...');
        tweetSentiment = loadTweetSentiment(centerDate);

        if (Object.keys(tweetSentiment).length === 0) {
            console.log('  ⚠ No data found for that week. Please try another date.\n');
        }
    }

    const topStocks = Object.keys(tweetSentiment);
    console.log(`\n✅ Top 3 stocks: ${topStocks.join(', ')}\n`);

    try {
        console.log(`[${new Date().toLocaleTimeString()}] Fetching stock prices for ${topStocks.join(', ')}...`);
        const prices = await fetchMarketData(topStocks);

        console.log(`[${new Date().toLocaleTimeString()}] Asking Groq for weekly sentiment analysis...`);
        const prompt = buildPrompt(prices, tweetSentiment, centerDate);
        const result = await getGroqSentiment(prompt);

        displaySentiment(result, tweetSentiment, centerDate);

    } catch (error) {
        console.error(`\n❌ Error: ${error.message}`);
    }

    // Ask if user wants to analyze another week
    const repeat = await askRepeat();
    if (repeat) {
        main();
    } else {
        console.log('\n👋  Goodbye!\n');
        process.exit(0);
    }
}

main();
