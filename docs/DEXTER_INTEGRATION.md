# Dexter Financial Research Agent Integration

Dexter is an autonomous financial research agent that has been integrated into NewsAdmin as an extension. It performs deep financial analysis using a multi-agent architecture with Grok (xAI) and Polygon.io APIs.

## Overview

Dexter uses four specialized agents to answer financial research questions:

1. **Planning Agent**: Breaks down complex queries into structured research tasks
2. **Action Agent**: Executes tasks using Polygon.io and web search APIs
3. **Validation Agent**: Verifies task completion and data sufficiency
4. **Answer Agent**: Synthesizes findings into comprehensive responses

## Setup

### 1. Install Dependencies

The required dependencies have been added to `package.json`. Install them:

```bash
npm install
```

### 2. Configure API Keys

Add the following to your `.env.local` file:

```env
# Dexter - Financial Research Agent
XAI_API_KEY=xai-your-xai-api-key  # Grok API key (required)
POLYGON_API_KEY=your_polygon_api_key  # Polygon.io API key (required)
TAVILY_API_KEY=your_tavily_api_key  # Optional, for web search
```

**Where to get API keys:**
- **Grok (xAI)**: https://x.ai (sign up and get API key with `xai-` prefix)
- **Polygon.io**: https://polygon.io (sign up for API access)
- **Tavily**: https://tavily.com (optional, for web search capabilities)

### 3. Access Dexter

Once configured, access Dexter at:
- **URL**: `http://localhost:3000/dexter`
- **Navigation**: Click "Dexter" in the main navigation menu

## Usage

### Example Queries

Dexter can answer complex financial research questions such as:

- "What was Apple's revenue growth over the last 4 quarters?"
- "Compare Microsoft and Google's operating margins for 2023"
- "Analyze Tesla's cash flow trends over the past year"
- "What is Amazon's debt-to-equity ratio based on recent financials?"

### How It Works

1. **Enter your query** in the text area
2. **Click "Research"** - Dexter will:
   - Plan the research approach using Grok
   - Execute data gathering tasks using Polygon.io
   - Validate the collected data
   - Synthesize a comprehensive answer using Grok
3. **View results** including:
   - The research answer
   - Task execution details
   - Status of each research step

## Architecture

### File Structure

```
lib/dexter/
  └── index.ts          # Core Dexter service with all agents

app/api/dexter/
  └── route.ts          # API endpoint for Dexter queries

app/dexter/
  └── page.tsx          # Dexter UI page

components/dexter/
  └── DexterInterface.tsx  # Interactive UI component
```

### API Endpoints

- **POST `/api/dexter`**: Submit a research query
  ```json
  {
    "query": "What was Apple's revenue growth over the last 4 quarters?"
  }
  ```

- **GET `/api/dexter`**: Health check (returns configuration status)

### Available Tools

Dexter can use the following tools during research:

- `getStockAggregates`: Get stock price data over time (Polygon.io)
- `getTickerDetails`: Get company information and details (Polygon.io)
- `getTickerFinancials`: Get financial statements and data (Polygon.io)
- `getMarketData`: Get current or historical market data (Polygon.io)
- `webSearch`: Search the web for financial news/context (Tavily, optional)

## API Integration Details

### Grok (xAI) Integration

- **Base URL**: `https://api.x.ai/v1`
- **Model**: `grok-3`
- **Usage**: All LLM operations (planning, validation, answer synthesis)
- **Compatibility**: Uses OpenAI-compatible API, so works with LangChain OpenAI adapter

### Polygon.io Integration

- **Base URL**: `https://api.polygon.io`
- **Endpoints Used**:
  - `/v2/aggs/ticker/{symbol}/range` - Stock aggregates
  - `/v3/reference/tickers/{symbol}` - Ticker details
  - `/vX/reference/financials` - Financial statements
  - `/v1/open-close/{symbol}/{date}` - Market data

**Note**: Polygon.io primarily provides market data and some fundamentals. For detailed financial statements (income statements, balance sheets, cash flow), Dexter may supplement with web search via Tavily.

## Customization

### Adjusting Model Settings

Edit `lib/dexter/index.ts` to change:
- Model name (default: `grok-3`)
- Temperature settings
- Max iterations

### Adding New Tools

To add new research tools:

1. Add the tool method to `PolygonClient` or create a new client class
2. Update the planning prompt to include the new tool
3. Add the tool execution case in `ActionAgent.executeTask` method

## Troubleshooting

### "XAI_API_KEY is not configured"
- Ensure your `.env.local` file contains `XAI_API_KEY`
- Make sure the key includes the `xai-` prefix
- Restart your dev server after adding environment variables

### "POLYGON_API_KEY is not configured"
- Sign up at https://polygon.io
- Add your API key to `.env.local`
- Restart your dev server

### Research fails or returns errors
- Check browser console for detailed error messages
- Verify all API keys are valid
- Ensure you have sufficient API credits/quota
- Check network connectivity

### Tasks show as "failed"
- Some tasks may fail if data is unavailable from Polygon.io
- Dexter will attempt to proceed with available data
- Check the task details to see specific error messages
- Consider adding Tavily API key for web search fallback

### Polygon.io doesn't have financial statements
- Polygon.io may not have full income statements, balance sheets, or cash flow statements
- Dexter will use web search (Tavily) as a fallback if configured
- Some queries may need to be rephrased to work with available data

## Integration with NewsAdmin

Dexter complements NewsAdmin's existing features:

- **Market Analysis**: Use Dexter to analyze market impacts of policy decisions
- **Financial Research**: Deep dive into company financials mentioned in news
- **Data Validation**: Cross-reference financial claims in articles
- **Trend Analysis**: Research historical financial trends

## Future Enhancements

Potential improvements:
- Save research history to Supabase
- Link research results to NewsAdmin headlines
- Add more financial data sources
- Implement research result caching
- Add export functionality for research reports
- Enhanced error handling for missing Polygon.io data

## License

This integration is part of NewsAdmin and follows the same license terms.
