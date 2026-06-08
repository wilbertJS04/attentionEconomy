[README.md](https://github.com/user-attachments/files/28707595/README.md)
# 📈 Attention Economy
### LLM-Powered Stock Sentiment & Price Divergence Analyser
---

## What It Does

Attention Economy analyses the relationship between **Twitter social media sentiment** and **actual stock price movements**, with a focus on detecting cases where the two signals **contradict each other** (Sentiment-Price Divergence).

When Twitter is bullish but the price is bearish (or vice versa), the system flags a **divergence event**, treats the tweet signal as a potential leading indicator, and generates a natural-language explanation of why the crowd may be ahead of the market.

**Key result from backtesting across 25 sessions (2014–2022):**
- Divergence-flagged predictions: **75% accuracy** (+25 pp above random baseline)
- Aligned-signal predictions: **42% accuracy** (−8 pp below baseline)
- FinBERT F1 improvement over keyword scoring: **0.64 → 0.87 (+0.23)**

---

## Architecture

```
┌─────────────────────────────────────────────────────────┐
│                    PRESENTATION LAYER                    │
│              public/index.html  (Dashboard)              │
└─────────────────────┬───────────────────────────────────┘
                      │ HTTP (JSON)
┌─────────────────────▼───────────────────────────────────┐
│                  BUSINESS LOGIC LAYER                    │
│  server.js      ─  HTTP routing & orchestration         │
│  tweetLoader.js ─  CSV/StockNet ingestion + FinBERT     │
│  groqClient.js  ─  Divergence detection + LLM prompt    │
│  stockFetcher.js ─  Alpha Vantage OHLC retrieval        │
│  tracker.js     ─  Accuracy persistence & scorecard     │
│  dateUtils.js   ─  Date parsing utilities               │
└─────────────────────┬───────────────────────────────────┘
                      │
┌─────────────────────▼───────────────────────────────────┐
│                      DATA LAYER                          │
│  stock_tweets.csv        (2018–2022, 6 tickers)         │
│  data/preprocessed/      (StockNet 2014–2015, 88 tickers)│
│  trackerStore.json       (prediction history)           │
│  Alpha Vantage API       (live OHLC prices)             │
│  HuggingFace API         (FinBERT sentiment scoring)    │
│  Groq API                (LLaMA 3.3 70B reasoning)      │
└─────────────────────────────────────────────────────────┘
```

---

## How Divergence Detection Works

The core algorithm runs at three independent layers to prevent any single failure from corrupting results:

```
1. DETECTION  (groqClient.js)
   divergent = priceDir ≠ neutral
            AND tweetDir ≠ neutral
            AND priceDir ≠ tweetDir

2. INSTRUCTION  (LLM prompt)
   "CRITICAL RULE: if divergence detected,
    direction MUST follow the tweet signal."

3. SANITISATION  (server.js)
   hasDivergence recomputed from raw signals
   after LLM response — overrides any hallucinated label
```

---

## Quick Start

### Prerequisites

- [Node.js](https://nodejs.org) v18 or later
- API keys for Alpha Vantage, Groq, and HuggingFace (all free tiers)

### 1. Clone the repo

```bash
git clone https://github.com/YOUR_USERNAME/attention-economy.git
cd attention-economy
```

### 2. Install dependencies

```bash
npm install
```

### 3. Configure API keys

Create a `.env` file in the project root:

```env
ALPHA_VANTAGE_KEY=your_key_here
GROQ_API_KEY=your_key_here
HF_API_KEY=your_key_here
```

| Key | Get it from | Cost |
|---|---|---|
| `ALPHA_VANTAGE_KEY` | [alphavantage.co](https://www.alphavantage.co/support/#api-key) | Free |
| `GROQ_API_KEY` | [console.groq.com](https://console.groq.com) | Free tier |
| `HF_API_KEY` | [huggingface.co/settings/tokens](https://huggingface.co/settings/tokens) | Free (for FinBERT) |

`HF_API_KEY` is optional — without it the system falls back to the pre-computed `Tone` field in the CSV, then keyword scoring.

### 4. Add datasets

```
attention-economy/
  stock_tweets.csv              ← download from Kaggle (see below)
  data/
    preprocessed/
      AAPL/
        2014-01-21
        2014-01-22
        ...
      FB/
      GOOG/
      ...                       ← StockNet dataset (see below)
```

**Datasets:**
- `stock_tweets.csv` — [Kaggle: Stock Tweets for Sentiment Analysis](https://www.kaggle.com/datasets/equinxx/stock-tweets-for-sentiment-analysis-and-prediction)
- `data/preprocessed/` — [StockNet Dataset (GitHub)](https://github.com/yumoxu/stocknet-dataset) · download the `preprocessed/` folder and place it inside `data/`

> The datasets are not included in this repo due to file size. Both are free to download.

### 5. Run

```bash
node server.js
```

Open **http://localhost:3000** in your browser.

---

## Usage

1. Enter a date in `DD/MM/YYYY` format
2. Click **ANALYZE** — wait ~30–60 seconds for FinBERT + LLM
3. View stock cards with sentiment labels, divergence alerts, and topic tags
4. Read the LLM-generated market summary
5. Click **COMPARE** on any past session to see the candlestick comparison chart

**Valid date ranges:**

| Range | Dataset | Tickers |
|---|---|---|
| `21/01/2014 → 10/12/2015` | StockNet | 88 tickers across 9 S&P 500 sectors |
| `21/01/2018 → 10/12/2022` | stock_tweets.csv | TSLA, AAPL, ILMN, PFE, DE, VEGI |

---

## Project Structure

```
attention-economy/
├── server.js           # HTTP server, API routes, orchestration
├── tweetLoader.js      # Tweet ingestion, FinBERT scoring, dataset registry
├── groqClient.js       # Divergence detection, LLM prompt engineering
├── stockFetcher.js     # Alpha Vantage OHLC retrieval + synthetic fallback
├── tracker.js          # Accuracy persistence, scorecard computation
├── dateUtils.js        # Date formatting and parsing utilities
├── backtester.js       # Automated historical backtesting engine
├── public/
│   └── index.html      # Frontend dashboard (vanilla HTML/CSS/JS)
├── data/
│   └── preprocessed/   # StockNet dataset folder (not included)
├── stock_tweets.csv    # CSV tweet dataset (not included)
├── trackerStore.json   # Auto-generated prediction history
├── .env                # API keys (not committed — see .gitignore)
├── .gitignore
├── package.json
└── README.md
```

---

## API Endpoints

| Method | Route | Description |
|---|---|---|
| `GET` | `/` | Serve main dashboard |
| `POST` | `/analyze` | Run full analysis pipeline |
| `GET` | `/stats` | Get running accuracy scorecard |
| `GET` | `/history` | Get all past analyses |
| `POST` | `/history-compare` | Get compare chart data + verdict writeback |
| `POST` | `/clear-history` | Reset prediction store |

---

## Troubleshooting

| Problem | Fix |
|---|---|
| `Cannot find module 'axios'` | Run `npm install` |
| `loadTweetSentiment is not a function` | Make sure both `tweetLoader.js` and `server.js` are the latest versions |
| `No tweet data found` | Check your date is within the valid ranges above |
| `Rate limit exceeded` | Wait 60 seconds (Groq free tier) or reduce request frequency |
| All stocks show NEUTRAL | Normal for StockNet 2014–2015 — high noise dataset. Try a 2018–2022 date for stronger signals |
| `Error! Reference source not found` | Unfixed Word cross-reference in thesis — does not affect the code |
| `SyntaxError in tweetLoader.js` | Ensure you are using Node.js v18+ |

---

## Tech Stack

| Component | Technology |
|---|---|
| Backend runtime | Node.js v22 |
| HTTP client | axios |
| Sentiment model | FinBERT (ProsusAI/finbert) via HuggingFace Inference API |
| LLM | LLaMA 3.3 70B via Groq API |
| Market data | Alpha Vantage (free tier) |
| Frontend | Vanilla HTML5 / CSS3 / JavaScript |
| Chart | Canvas 2D API (no external library) |
| Persistence | JSON flat file (trackerStore.json) |

---

## Key Results

| Metric | Value |
|---|---|
| Total backtesting sessions | 25 |
| Overall accuracy | 50% (8/16 decidable) |
| **Divergence accuracy** | **75% (3/4 cases)** |
| Aligned accuracy | 42% (5/12 cases) |
| Divergence premium over aligned | +33 percentage points |
| Neutral prediction rate | 79% (59/75 stock-predictions) |
| FinBERT F1 score | 0.87 (+0.23 vs keyword scoring) |

---

## Academic Context

This system was developed as a Bachelor's thesis at **Beijing Institute of Technology**, School of Computer Science and Technology, 2025.

**Thesis title:** Using Large Language Models for Financial Price Prediction Based on News and Market Sentiment

**Key references:**
- Araci, D. (2019). FinBERT: Financial Sentiment Analysis with Pre-trained Language Models. arXiv:1908.10063
- Bollen, J., Mao, H., Zeng, X. (2011). Twitter mood predicts the stock market. Journal of Computational Science, 2(1), 1–8
- Kirtac, K., Germano, G. (2024). Sentiment trading with large language models. Finance Research Letters
- Xu, Y., Cohen, S.B. (2018). Stock Movement Prediction from Tweets and Historical Prices. ACL 2018

---

## License

MIT License — see [LICENSE](LICENSE) for details.

---

## Acknowledgements

- [ProsusAI/FinBERT](https://huggingface.co/ProsusAI/finbert) — financial sentiment model
- [Groq](https://groq.com) — LLaMA inference API
- [Alpha Vantage](https://www.alphavantage.co) — market data API
- [StockNet Dataset](https://github.com/yumoxu/stocknet-dataset) — Xu & Cohen (2018)
- [Stock Tweets Dataset](https://www.kaggle.com/datasets/equinxx/stock-tweets-for-sentiment-analysis-and-prediction) — Kaggle/equinxx
