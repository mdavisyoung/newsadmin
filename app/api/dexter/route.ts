import { NextRequest, NextResponse } from 'next/server';
import { Dexter } from '@/lib/dexter';

export async function POST(request: NextRequest) {
  try {
    const { query } = await request.json();

    if (!query || typeof query !== 'string') {
      return NextResponse.json(
        { error: 'Query is required and must be a string' },
        { status: 400 }
      );
    }

    // Get API keys from environment
    const grokApiKey = process.env.XAI_API_KEY;
    const polygonApiKey = process.env.POLYGON_API_KEY;
    const tavilyApiKey = process.env.TAVILY_API_KEY;

    if (!grokApiKey) {
      return NextResponse.json(
        { error: 'XAI_API_KEY is not configured' },
        { status: 500 }
      );
    }

    if (!polygonApiKey) {
      return NextResponse.json(
        { error: 'POLYGON_API_KEY is not configured' },
        { status: 500 }
      );
    }

    // Initialize Dexter
    const dexter = new Dexter(grokApiKey, polygonApiKey, tavilyApiKey);

    // Perform research
    const result = await dexter.research(query);

    return NextResponse.json({
      success: true,
      answer: result.answer,
      plan: {
        query: result.plan.query,
        tasks: result.plan.tasks.map(task => ({
          id: task.id,
          description: task.description,
          tool: task.tool,
          status: task.status,
          hasResult: !!task.result,
        })),
        status: result.plan.status,
      },
      iterations: result.iterations,
    });
  } catch (error: any) {
    console.error('Dexter API error:', error);
    return NextResponse.json(
      {
        error: error.message || 'Failed to process research query',
        details: process.env.NODE_ENV === 'development' ? error.stack : undefined,
      },
      { status: 500 }
    );
  }
}

// GET endpoint for health check
export async function GET() {
  const hasGrok = !!process.env.XAI_API_KEY;
  const hasPolygon = !!process.env.POLYGON_API_KEY;
  const hasTavily = !!process.env.TAVILY_API_KEY;

  return NextResponse.json({
    status: 'ok',
    configured: {
      grok: hasGrok,
      polygon: hasPolygon,
      tavily: hasTavily,
    },
    message: hasGrok && hasPolygon
      ? 'Dexter is ready'
      : 'Dexter requires XAI_API_KEY and POLYGON_API_KEY',
  });
}
