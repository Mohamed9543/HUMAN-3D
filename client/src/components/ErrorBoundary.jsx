import { Component } from 'react';
import { Button } from '@/components/ui/button';

export class ErrorBoundary extends Component {
  state = { error: null };
  static getDerivedStateFromError(error) { return { error }; }
  componentDidCatch(error, info) { console.error(error, info.componentStack); }
  render() {
    const { error } = this.state;
    if (!error) return this.props.children;
    if (this.props.fallback !== undefined) return this.props.fallback;
    return (
      <div className="grid min-h-dvh place-items-center p-6" role="alert">
        <div className="max-w-md space-y-3">
          <h1 className="text-xl">{this.props.title ?? 'Something went wrong'}</h1>
          <p className="text-muted-foreground">{error.message}</p>
          <Button onClick={() => window.location.reload()}>Reload the page</Button>
        </div>
      </div>
    );
  }
}
