import { Component, ErrorInfo, ReactNode } from 'react';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
}

export class ErrorBoundary extends Component<Props, State> {
  public state: State = { hasError: false };

  public static getDerivedStateFromError(): State {
    return { hasError: true };
  }

  public componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('Game runtime error:', error, info);
  }

  public render() {
    if (this.state.hasError) {
      return (
        <div className="w-screen h-dvh bg-[#d8d8d8] flex items-center justify-center p-6">
          <div className="ink-panel rounded-2xl p-6 max-w-sm w-full text-center space-y-4">
            <h1 className="font-display text-2xl font-extrabold text-[#141414]">
              Display Interrupted
            </h1>
            <p className="text-sm text-[#525252]">
              The game canvas encountered an unexpected state. Reload to continue your journey.
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="ink-button w-full bg-[#00e5ff] text-[#141414] font-bold py-2.5 px-4 rounded-xl"
            >
              Reload Game
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
