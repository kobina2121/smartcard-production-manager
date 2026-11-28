import React from "react";

type Props = { children: React.ReactNode };
type State = { error: Error | null; componentStack: string };

export class PageErrorBoundary extends React.Component<Props, State> {
  override state: State = { error: null, componentStack: "" };

  static getDerivedStateFromError(error: Error): State {
    return { error, componentStack: "" };
  }

  override componentDidCatch(error: Error, info: React.ErrorInfo) {
    console.error("A page failed to render", error, info.componentStack);
    this.setState({ componentStack: info.componentStack ?? "" });
  }

  override render() {
    if (!this.state.error) return this.props.children;
    return (
      <div role="alert" className="mx-auto max-w-xl rounded-lg border border-red-200 bg-white p-6 shadow-sm">
        <h1 className="text-lg font-semibold text-slate-900">This page could not be displayed</h1>
        <p className="mt-2 text-sm text-slate-600">A page error occurred. Choose another section from the left menu or return to Overview.</p>
        <div className="mt-3 rounded bg-red-50 p-3 text-sm text-red-800">{this.state.error.message || "Unknown page error"}</div>
        {this.state.componentStack && <details className="mt-3 text-xs text-slate-500"><summary>Page error details</summary><pre className="mt-2 whitespace-pre-wrap">{this.state.componentStack}</pre></details>}
        <button onClick={() => { window.location.hash = "#/"; }} className="mt-4 rounded bg-navy-700 px-4 py-2 text-sm text-white hover:bg-navy-900">Return to Overview</button>
      </div>
    );
  }
}
