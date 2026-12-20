const RLM = '\u200f';
const LRM = '\u200e';

export function formatTehranDateTime(value: Date): string {
  try {
    return new Intl.DateTimeFormat('fa-IR-u-ca-persian', {
      dateStyle: 'long',
      timeStyle: 'short',
      timeZone: 'Asia/Tehran',
    }).format(value);
  } catch {
    return value.toISOString();
  }
}

export function credentialsEmail(input: {
  fullName: string;
  email: string;
  password: string;
  expiresAt: Date;
  loginUrl: string;
}): { subject: string; text: string } {
  const lines = [
    `${input.fullName} عزیز،`,
    '',
    'حساب کاربری شما در «نجات | نرم‌افزار جامع ارزیابی تعالی» ایجاد شد.',
    '',
    `نام کاربری (ایمیل): ${LRM}${input.email}`,
    `رمز موقت: ${LRM}${input.password}`,
    '',
    `این رمز تا ${formatTehranDateTime(input.expiresAt)} معتبر است و فقط یک‌بار قابل استفاده است.`,
    'پس از ورود، سامانه از شما می‌خواهد رمز شخصی جدید تعیین کنید.',
    '',
    `نشانی ورود: ${LRM}${input.loginUrl}`,
    '',
    'این پیام را برای کسی ارسال نکنید. اگر این حساب را درخواست نکرده‌اید، این ایمیل را نادیده بگیرید.',
  ];
  return {
    subject: 'نجات | نام کاربری و رمز ورود موقت',
    text: lines.map((line) => (line ? `${RLM}${line}` : line)).join('\n'),
  };
}

export function passwordResetEmail(input: {
  fullName: string;
  resetUrl: string;
  expiresAt: Date;
}): { subject: string; text: string } {
  const lines = [
    `${input.fullName} عزیز،`,
    '',
    'درخواست بازیابی گذرواژه برای حساب شما در نجات ثبت شد. برای تعیین گذرواژه جدید پیوند زیر را باز کنید:',
    '',
    `${LRM}${input.resetUrl}`,
    '',
    `این پیوند تا ${formatTehranDateTime(input.expiresAt)} معتبر است و فقط یک‌بار قابل استفاده است.`,
    '',
    'اگر شما این درخواست را نداده‌اید، این ایمیل را نادیده بگیرید؛ گذرواژه شما تغییری نکرده است.',
  ];
  return {
    subject: 'نجات | بازیابی گذرواژه',
    text: lines.map((line) => (line ? `${RLM}${line}` : line)).join('\n'),
  };
}
