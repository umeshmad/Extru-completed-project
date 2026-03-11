"use client";

interface DocSectionProps {
  title: string;
  description?: string;
  children: React.ReactNode;
}

export function DocSection({ title, description, children }: DocSectionProps) {
  return (
    <section className="mb-12">
      <h2 className="mb-3 text-2xl font-bold text-white">{title}</h2>
      {description && (
        <p className="mb-6 text-gray-400">{description}</p>
      )}
      {children}
    </section>
  );
}

interface CodeBlockProps {
  children: string;
  language?: string;
}

export function CodeBlock({ children, language = "typescript" }: CodeBlockProps) {
  return (
    <pre className="glass glass-hover overflow-x-auto rounded-lg p-4 my-4">
      <code className="text-sm text-gray-200">{children}</code>
    </pre>
  );
}

interface CardProps {
  title: string;
  description: string;
  icon?: string;
}

export function Card({ title, description, icon }: CardProps) {
  return (
    <div className="glass glass-hover rounded-lg p-6 transition-smooth">
      {icon && <div className="mb-3 text-2xl">{icon}</div>}
      <h3 className="mb-2 text-lg font-semibold text-white">{title}</h3>
      <p className="text-sm text-gray-400">{description}</p>
    </div>
  );
}
