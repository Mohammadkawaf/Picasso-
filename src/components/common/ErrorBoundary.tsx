import React from 'react';
import { AlertTriangle, Home, RefreshCw } from 'lucide-react';

interface ErrorBoundaryState {
  hasError: boolean;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo): void {
    console.error('Unhandled application error:', error, info);
  }

  handleReload = (): void => {
    window.location.reload();
  };

  handleGoHome = (): void => {
    this.setState({ hasError: false });
    window.location.assign('/');
  };

  render() {
    if (this.state.hasError) {
      return (
        <div
          dir="rtl"
          className="min-h-dvh bg-[#08080A] text-[#FAF8F5] flex items-center justify-center p-4"
        >
          <div className="max-w-md w-full bg-[#121216] border border-[#D4AF37]/30 rounded-2xl p-6 sm:p-8 text-center space-y-5 shadow-2xl">
            <div className="w-14 h-14 rounded-2xl bg-[#D4AF37]/10 border border-[#D4AF37]/30 flex items-center justify-center mx-auto">
              <AlertTriangle className="w-7 h-7 text-[#D4AF37]" />
            </div>
            <div className="space-y-2">
              <h1 className="text-lg sm:text-xl font-bold text-[#FAF8F5]">
                حدث خلل مؤقت أثناء عرض الصفحة
              </h1>
              <p className="text-xs sm:text-sm text-[#B5B0A6] leading-relaxed">
                نعتذر منكِ على هذا العطل غير المتوقع. يمكنكِ إعادة تحميل التطبيق أو العودة إلى الصفحة الرئيسية للمتابعة بأمان.
              </p>
            </div>
            <div className="flex flex-col sm:flex-row gap-3 pt-1">
              <button
                type="button"
                onClick={this.handleReload}
                className="flex-1 min-h-[44px] px-4 rounded-xl bg-[#D4AF37] text-[#0A0A0C] text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-2 hover:bg-[#E5C76B] transition-colors"
              >
                <RefreshCw className="w-4 h-4" />
                <span>إعادة تحميل التطبيق</span>
              </button>
              <button
                type="button"
                onClick={this.handleGoHome}
                className="flex-1 min-h-[44px] px-4 rounded-xl bg-[#19191F] border border-white/10 text-xs sm:text-sm font-medium text-[#FAF8F5] inline-flex items-center justify-center gap-2 hover:border-[#D4AF37] transition-colors"
              >
                <Home className="w-4 h-4 text-[#D4AF37]" />
                <span>العودة إلى الرئيسية</span>
              </button>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
