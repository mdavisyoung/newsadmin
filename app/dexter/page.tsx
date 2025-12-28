import DexterInterface from '@/components/dexter/DexterInterface';

export const metadata = {
  title: 'Dexter - Financial Research Agent | NewsAdmin',
  description: 'Autonomous financial research agent for deep market analysis',
};

export default function DexterPage() {
  return (
    <main className="min-h-screen bg-gray-50">
      <div className="container mx-auto px-4 py-8">
        <div className="max-w-6xl mx-auto">
          <div className="mb-8">
            <h1 className="text-4xl font-bold text-gray-900 mb-2">
              Dexter 🤖
            </h1>
            <p className="text-lg text-gray-600">
              An autonomous financial research agent that thinks, plans, and learns as it works.
            </p>
          </div>
          <DexterInterface />
        </div>
      </div>
    </main>
  );
}
