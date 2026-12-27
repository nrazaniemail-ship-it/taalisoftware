import { Component, type ErrorInfo, type ReactNode } from "react";
import { Button, Result } from "antd";

interface Props { children: ReactNode }
interface State { error: Error | null }

/** Last line of defence: a rendering error shows a Persian recovery screen instead of a blank page. */
export default class ErrorBoundary extends Component<Props, State> {
  state: State = { error: null };

  static getDerivedStateFromError(error: Error): State { return { error }; }

  componentDidCatch(error: Error, info: ErrorInfo) {
    // Only the message and component stack: never log form values or stored data.
    console.error("UI error:", error.message, info.componentStack);
  }

  render() {
    if (!this.state.error) return this.props.children;
    return (
      <Result
        status="error"
        title="مشکلی در نمایش این صفحه پیش آمد"
        subTitle="اطلاعات ذخیره‌شدهٔ شما حفظ شده است. می‌توانید دوباره تلاش کنید یا به صفحهٔ اصلی بازگردید."
        extra={[
          <Button key="retry" type="primary" onClick={() => this.setState({ error: null })}>تلاش دوباره</Button>,
          <Button key="home" onClick={() => { window.location.assign(import.meta.env.BASE_URL); }}>بازگشت به صفحهٔ اصلی</Button>,
        ]}
      />
    );
  }
}
