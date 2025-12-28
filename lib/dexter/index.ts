import OpenAI from 'openai';
import { z } from 'zod';

// Types for Dexter's multi-agent system
export interface ResearchTask {
  id: string;
  description: string;
  tool: string;
  parameters: Record<string, any>;
  status: 'pending' | 'in_progress' | 'completed' | 'failed';
  result?: any;
}

export interface ResearchPlan {
  query: string;
  tasks: ResearchTask[];
  status: 'planning' | 'executing' | 'validating' | 'completed' | 'failed';
}

export interface FinancialData {
  symbol: string;
  incomeStatement?: any;
  balanceSheet?: any;
  cashFlow?: any;
  metrics?: any;
  fundamentals?: any;
  aggregates?: any;
}

// Polygon.io API client
class PolygonClient {
  private apiKey: string;
  private baseUrl = 'https://api.polygon.io';

  constructor(apiKey: string) {
    this.apiKey = apiKey;
  }

  async getStockAggregates(symbol: string, from: string, to: string, timespan: string = 'day') {
    try {
      const response = await fetch(
        `${this.baseUrl}/v2/aggs/ticker/${symbol}/range/1/${timespan}/${from}/${to}?adjusted=true&sort=asc&apiKey=${this.apiKey}`
      );
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      return await response.json();
    } catch (error) {
      console.error(`Error fetching aggregates for ${symbol}:`, error);
      return null;
    }
  }

  async getTickerDetails(symbol: string) {
    try {
      const response = await fetch(
        `${this.baseUrl}/v3/reference/tickers/${symbol}?apiKey=${this.apiKey}`
      );
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      return await response.json();
    } catch (error) {
      console.error(`Error fetching ticker details for ${symbol}:`, error);
      return null;
    }
  }

  async getTickerFinancials(symbol: string, period: string = 'annual') {
    try {
      const response = await fetch(
        `${this.baseUrl}/vX/reference/financials?ticker=${symbol}&period=${period}&apiKey=${this.apiKey}`
      );
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      return await response.json();
    } catch (error) {
      console.error(`Error fetching financials for ${symbol}:`, error);
      return null;
    }
  }

  async getMarketData(symbol: string, date?: string) {
    try {
      const url = date
        ? `${this.baseUrl}/v1/open-close/${symbol}/${date}?adjusted=true&apiKey=${this.apiKey}`
        : `${this.baseUrl}/v2/aggs/ticker/${symbol}/prev?adjusted=true&apiKey=${this.apiKey}`;
      const response = await fetch(url);
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      return await response.json();
    } catch (error) {
      console.error(`Error fetching market data for ${symbol}:`, error);
      return null;
    }
  }
}

// Tavily API client for web search
class TavilyClient {
  private apiKey: string;
  private baseUrl = 'https://api.tavily.com';

  constructor(apiKey?: string) {
    this.apiKey = apiKey || '';
  }

  async search(query: string, maxResults: number = 5) {
    if (!this.apiKey) return null;
    
    try {
      const response = await fetch(`${this.baseUrl}/search`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          api_key: this.apiKey,
          query,
          max_results: maxResults,
        }),
      });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      return await response.json();
    } catch (error) {
      console.error('Error searching Tavily:', error);
      return null;
    }
  }
}

// Planning Agent: Breaks down queries into structured tasks
class PlanningAgent {
  private grok: OpenAI;

  constructor(apiKey: string) {
    this.grok = new OpenAI({
      apiKey: apiKey,
      baseURL: 'https://api.x.ai/v1',
    });
  }

  async createPlan(query: string): Promise<ResearchPlan> {
    const planningPrompt = `You are a financial research planning agent. Analyze the following query and break it down into specific, actionable research tasks.

Available tools:
- getStockAggregates: Get stock price data over time (parameters: symbol, from, to, timespan)
- getTickerDetails: Get company information and details (parameters: symbol)
- getTickerFinancials: Get financial statements and data (parameters: symbol, period)
- getMarketData: Get current or historical market data (parameters: symbol, date)
- webSearch: Search the web for financial news/context (parameters: query)

Query: "${query}"

Return a JSON array of tasks. Each task should have:
- id: unique identifier (e.g., "task-1")
- description: what this task accomplishes
- tool: which tool to use
- parameters: object with tool-specific parameters

Example:
[
  {
    "id": "task-1",
    "description": "Get Apple's stock price data for the last 4 quarters",
    "tool": "getStockAggregates",
    "parameters": { "symbol": "AAPL", "from": "2023-01-01", "to": "2024-01-01", "timespan": "day" }
  }
]`;

    try {
      const completion = await this.grok.chat.completions.create({
        model: 'grok-3',
        messages: [
          { role: 'user', content: planningPrompt },
        ],
        temperature: 0.3,
      });

      const content = completion.choices[0]?.message?.content || '[]';
      
      // Extract JSON from response (handle markdown code blocks)
      const jsonMatch = content.match(/\[[\s\S]*\]/);
      const tasksJson = jsonMatch ? jsonMatch[0] : content;
      const tasks: ResearchTask[] = JSON.parse(tasksJson).map((task: any) => ({
        ...task,
        status: 'pending' as const,
      }));

      return {
        query,
        tasks,
        status: 'executing',
      };
    } catch (error) {
      console.error('Planning agent error:', error);
      throw new Error('Failed to create research plan');
    }
  }
}

// Action Agent: Executes tasks using appropriate tools
class ActionAgent {
  private polygonClient: PolygonClient;
  private tavilyClient: TavilyClient;

  constructor(polygonApiKey: string, tavilyApiKey?: string) {
    this.polygonClient = new PolygonClient(polygonApiKey);
    this.tavilyClient = new TavilyClient(tavilyApiKey);
  }

  async executeTask(task: ResearchTask): Promise<ResearchTask> {
    task.status = 'in_progress';

    try {
      let result: any = null;

      switch (task.tool) {
        case 'getStockAggregates':
          result = await this.polygonClient.getStockAggregates(
            task.parameters.symbol,
            task.parameters.from,
            task.parameters.to,
            task.parameters.timespan || 'day'
          );
          break;
        case 'getTickerDetails':
          result = await this.polygonClient.getTickerDetails(task.parameters.symbol);
          break;
        case 'getTickerFinancials':
          result = await this.polygonClient.getTickerFinancials(
            task.parameters.symbol,
            task.parameters.period || 'annual'
          );
          break;
        case 'getMarketData':
          result = await this.polygonClient.getMarketData(
            task.parameters.symbol,
            task.parameters.date
          );
          break;
        case 'webSearch':
          result = await this.tavilyClient.search(task.parameters.query);
          break;
        default:
          throw new Error(`Unknown tool: ${task.tool}`);
      }

      task.result = result;
      task.status = result ? 'completed' : 'failed';
    } catch (error: any) {
      console.error(`Task ${task.id} failed:`, error);
      task.status = 'failed';
      task.result = { error: error.message };
    }

    return task;
  }
}

// Validation Agent: Checks if tasks are complete and sufficient
class ValidationAgent {
  private grok: OpenAI;

  constructor(apiKey: string) {
    this.grok = new OpenAI({
      apiKey: apiKey,
      baseURL: 'https://api.x.ai/v1',
    });
  }

  async validatePlan(plan: ResearchPlan): Promise<boolean> {
    const completedTasks = plan.tasks.filter(t => t.status === 'completed');
    const failedTasks = plan.tasks.filter(t => t.status === 'failed');

    if (failedTasks.length > 0 && completedTasks.length === 0) {
      return false; // All tasks failed
    }

    // Check if we have sufficient data
    const validationPrompt = `Review the research plan and completed tasks:

Original Query: "${plan.query}"

Completed Tasks: ${JSON.stringify(completedTasks.map(t => ({
  description: t.description,
  tool: t.tool,
  hasResult: !!t.result,
})))}

Determine if we have sufficient data to answer the query. Return JSON:
{
  "sufficient": boolean,
  "missing": array of missing information types if not sufficient
}`;

    try {
      const completion = await this.grok.chat.completions.create({
        model: 'grok-3',
        messages: [
          { role: 'user', content: validationPrompt },
        ],
        temperature: 0.3,
        response_format: { type: 'json_object' },
      });

      const content = completion.choices[0]?.message?.content || '{}';
      const validation = JSON.parse(content);
      return validation.sufficient !== false;
    } catch (error) {
      console.error('Validation error:', error);
      return completedTasks.length > 0; // Default to true if we have any completed tasks
    }
  }
}

// Answer Agent: Synthesizes findings into comprehensive response
class AnswerAgent {
  private grok: OpenAI;

  constructor(apiKey: string) {
    this.grok = new OpenAI({
      apiKey: apiKey,
      baseURL: 'https://api.x.ai/v1',
    });
  }

  async synthesizeAnswer(plan: ResearchPlan): Promise<string> {
    const completedTasks = plan.tasks.filter(t => t.status === 'completed');
    
    const answerPrompt = `You are a financial research analyst. Based on the following research data, provide a comprehensive, data-backed answer to the query.

Query: "${plan.query}"

Research Data:
${completedTasks.map(t => `
Task: ${t.description}
Tool: ${t.tool}
Result: ${JSON.stringify(t.result, null, 2)}
`).join('\n')}

Provide a clear, well-structured answer that:
1. Directly addresses the query
2. Cites specific data points from the research
3. Includes relevant calculations or comparisons
4. Highlights key insights
5. Notes any limitations or missing data

Format your response as clear, professional prose suitable for a financial research platform.`;

    try {
      const completion = await this.grok.chat.completions.create({
        model: 'grok-3',
        messages: [
          { role: 'user', content: answerPrompt },
        ],
        temperature: 0.7,
      });

      return completion.choices[0]?.message?.content || 'Unable to generate answer.';
    } catch (error) {
      console.error('Answer synthesis error:', error);
      throw new Error('Failed to synthesize answer');
    }
  }
}

// Main Dexter class orchestrating all agents
export class Dexter {
  private planningAgent: PlanningAgent;
  private actionAgent: ActionAgent;
  private validationAgent: ValidationAgent;
  private answerAgent: AnswerAgent;
  private maxIterations: number = 10;

  constructor(
    grokApiKey: string,
    polygonApiKey: string,
    tavilyApiKey?: string
  ) {
    this.planningAgent = new PlanningAgent(grokApiKey);
    this.actionAgent = new ActionAgent(polygonApiKey, tavilyApiKey);
    this.validationAgent = new ValidationAgent(grokApiKey);
    this.answerAgent = new AnswerAgent(grokApiKey);
  }

  async research(query: string): Promise<{
    answer: string;
    plan: ResearchPlan;
    iterations: number;
  }> {
    // Step 1: Create research plan
    let plan = await this.planningAgent.createPlan(query);
    let iterations = 0;

    // Step 2: Execute tasks iteratively
    while (plan.status === 'executing' && iterations < this.maxIterations) {
      iterations++;

      // Execute pending tasks
      const pendingTasks = plan.tasks.filter(t => t.status === 'pending');
      for (const task of pendingTasks) {
        const updatedTask = await this.actionAgent.executeTask(task);
        const taskIndex = plan.tasks.findIndex(t => t.id === task.id);
        if (taskIndex >= 0) {
          plan.tasks[taskIndex] = updatedTask;
        }
      }

      // Validate if we have sufficient data
      const isValid = await this.validationAgent.validatePlan(plan);
      
      if (isValid) {
        plan.status = 'validating';
        break;
      }

      // If not valid and we have failed tasks, try to create additional tasks
      const failedTasks = plan.tasks.filter(t => t.status === 'failed');
      if (failedTasks.length > 0 && iterations < this.maxIterations) {
        // Could add logic here to create alternative tasks
        // For now, we'll proceed with what we have
        plan.status = 'validating';
        break;
      }
    }

    // Step 3: Synthesize answer
    if (plan.status === 'validating') {
      const answer = await this.answerAgent.synthesizeAnswer(plan);
      plan.status = 'completed';
      return { answer, plan, iterations };
    } else {
      plan.status = 'failed';
      throw new Error('Research failed to complete');
    }
  }
}
