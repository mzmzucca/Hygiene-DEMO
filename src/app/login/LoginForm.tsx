'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Image from 'next/image';
import {
  ArrowRight,
  CheckCircle2,
  Eye,
  EyeOff,
  Globe2,
  LockKeyhole,
  Mail,
  ShieldCheck,
  Sparkles,
  ClipboardCheck,
} from 'lucide-react';

type Language = 'en' | 'pt';

const translations = {
  en: {
    welcome: 'Welcome to',
    title: 'Hygiene Inspection',
    description:
      'A smarter way to manage hygiene equipment, inspections and service quality.',
    benefitsTitle: 'Everything under control.',
    benefits: [
      'Monitor hygiene equipment across all client locations.',
      'Record inspections and track equipment conditions.',
      'Improve service quality through reliable reporting.',
    ],
    signIn: 'Sign in to your account',
    signInDescription: 'Enter your credentials to access the platform.',
    email: 'Email address',
    emailPlaceholder: 'Enter your email address',
    password: 'Password',
    passwordPlaceholder: 'Enter your password',
    remember: 'Remember my email',
    button: 'Sign in',
    loading: 'Signing in...',
    footer: 'Secure access to the NemChem Hygiene platform.',
    error: 'Invalid email or password',
    networkError: 'Unable to connect. Please try again.',
    requiredEmail: 'Please enter your email address.',
    requiredPassword: 'Please enter your password.',
  },
  pt: {
    welcome: 'Bem-vindo ao',
    title: 'Hygiene Inspection',
    description:
      'Uma forma mais inteligente de gerir equipamentos de higiene, inspecções e qualidade de serviço.',
    benefitsTitle: 'Tudo sob controlo.',
    benefits: [
      'Monitorize equipamentos de higiene em todas as instalações dos clientes.',
      'Registe inspecções e acompanhe o estado dos equipamentos.',
      'Melhore a qualidade do serviço através de relatórios fiáveis.',
    ],
    signIn: 'Aceder à sua conta',
    signInDescription: 'Introduza as suas credenciais para aceder à plataforma.',
    email: 'Endereço de e-mail',
    emailPlaceholder: 'Introduza o seu endereço de e-mail',
    password: 'Palavra-passe',
    passwordPlaceholder: 'Introduza a sua palavra-passe',
    remember: 'Memorizar o meu e-mail',
    button: 'Entrar',
    loading: 'A entrar...',
    footer: 'Acesso seguro à plataforma NemChem Hygiene.',
    error: 'E-mail ou palavra-passe inválidos',
    networkError: 'Não foi possível estabelecer ligação. Tente novamente.',
    requiredEmail: 'Introduza o seu endereço de e-mail.',
    requiredPassword: 'Introduza a sua palavra-passe.',
  },
};

export function LoginForm() {
  const router = useRouter();

  const [language, setLanguage] = useState<Language>('en');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberEmail, setRememberEmail] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const t = translations[language];

  useEffect(() => {
    const savedEmail = localStorage.getItem('hygiene_login_email');

    if (savedEmail) {
      setEmail(savedEmail);
      setRememberEmail(true);
    }
  }, []);

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();

    setError(null);

    if (!email.trim()) {
      setError(t.requiredEmail);
      return;
    }

    if (!password) {
      setError(t.requiredPassword);
      return;
    }

    setLoading(true);

    try {
      if (rememberEmail) {
        localStorage.setItem('hygiene_login_email', email.trim());
      } else {
        localStorage.removeItem('hygiene_login_email');
      }

      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          email: email.trim(),
          password,
        }),
      });

      if (!res.ok) {
        const data = await res.json().catch(() => ({}));

        setError(data.error || t.error);
        setLoading(false);
        return;
      }

      router.push('/dashboard');
      router.refresh();
    } catch {
      setError(t.networkError);
      setLoading(false);
    }
  }

  return (
    <div className="flex min-h-screen w-full flex-col lg:flex-row">
      {/* LEFT PANEL */}
      <section className="relative hidden min-h-screen overflow-hidden bg-[#073B70] lg:flex lg:w-[54%]">
        <div
          className="absolute inset-0 bg-cover bg-center"
          style={{
            backgroundImage: "url('/login-bg.jpg')",
          }}
        />

        <div className="absolute inset-0 bg-gradient-to-br from-[#06366C]/95 via-[#07549A]/85 to-[#087BB5]/75" />

        <div className="absolute -bottom-48 -left-32 h-[500px] w-[500px] rounded-full border border-white/10" />
        <div className="absolute -bottom-36 -left-20 h-[400px] w-[400px] rounded-full border border-white/10" />

        <div className="relative z-10 flex w-full flex-col justify-between px-12 py-12 xl:px-20">
          <div>
            <Image
              src="/nemchem-logo.webp"
              alt="NemChem"
              width={190}
              height={70}
              priority
              unoptimized
              className="h-auto w-[170px] object-contain"
            />

            <div className="mt-24 max-w-xl">
              <div className="mb-5 inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-4 py-2 text-sm font-medium text-white backdrop-blur-sm">
                <Sparkles size={16} />
                {t.welcome}
              </div>

              <h1 className="text-5xl font-bold leading-tight tracking-tight text-white xl:text-6xl">
                {t.title}
              </h1>

              <p className="mt-6 max-w-lg text-lg leading-8 text-blue-100">
                {t.description}
              </p>
            </div>

            <div className="mt-14">
              <h2 className="mb-7 text-xl font-semibold text-white">
                {t.benefitsTitle}
              </h2>

              <div className="space-y-6">
                {t.benefits.map((benefit, index) => {
                  const icons = [
                    <ShieldCheck key="shield" size={22} />,
                    <ClipboardCheck key="clipboard" size={22} />,
                    <CheckCircle2 key="check" size={22} />,
                  ];

                  return (
                    <div
                      key={benefit}
                      className="flex items-start gap-4"
                    >
                      <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-white/20 bg-white/10 text-white">
                        {icons[index]}
                      </div>

                      <p className="max-w-md pt-1 text-base leading-7 text-blue-50">
                        {benefit}
                      </p>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          <p className="text-sm text-blue-100/80">
            © {new Date().getFullYear()} NemChem. All rights reserved.
          </p>
        </div>

        {/* Decorative waves */}
        <div className="pointer-events-none absolute bottom-0 right-0 w-full opacity-20">
          <svg
            viewBox="0 0 1440 180"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
            className="w-full"
          >
            <path
              d="M0 100C250 170 400 20 720 75C1000 125 1200 170 1440 50V180H0V100Z"
              fill="white"
            />
          </svg>
        </div>
      </section>

      {/* RIGHT PANEL */}
      <section className="relative flex min-h-screen flex-1 flex-col items-center justify-center bg-[#F7F9FC] px-5 py-8 sm:px-10 lg:px-12">
        {/* Language selector */}
        <div className="absolute right-6 top-6 z-20">
          <div className="flex items-center gap-2 rounded-full border border-slate-200 bg-white px-3 py-2 shadow-sm">
            <Globe2 size={16} className="text-slate-500" />

            <select
              value={language}
              onChange={(e) =>
                setLanguage(e.target.value as Language)
              }
              aria-label="Select language"
              className="cursor-pointer bg-transparent text-sm font-semibold text-slate-700 outline-none"
            >
              <option value="en">EN</option>
              <option value="pt">PT</option>
            </select>
          </div>
        </div>

        {/* Mobile logo */}
        <div className="mb-8 mt-12 lg:hidden">
          <Image
            src="/nemchem-logo.webp"
            alt="NemChem"
            width={180}
            height={65}
            priority
            unoptimized
            className="h-auto w-[150px] object-contain"
          />
        </div>

        <div className="w-full max-w-[440px]">
          {/* Heading */}
          <div className="mb-8 text-center lg:text-left">
            <div className="mb-4 inline-flex h-14 w-14 items-center justify-center rounded-2xl bg-blue-100 text-[#07549A]">
              <LockKeyhole size={27} />
            </div>

            <h2 className="text-3xl font-bold tracking-tight text-slate-900">
              {t.signIn}
            </h2>

            <p className="mt-3 text-sm leading-6 text-slate-500">
              {t.signInDescription}
            </p>
          </div>

          {/* Login card */}
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-[0_12px_45px_rgba(15,23,42,0.07)] sm:p-9">
            <form onSubmit={handleSubmit} className="space-y-6">
              {error && (
                <div
                  role="alert"
                  className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
                >
                  {error}
                </div>
              )}

              {/* Email */}
              <div>
                <label
                  htmlFor="email"
                  className="mb-2 block text-sm font-semibold text-slate-700"
                >
                  {t.email}
                </label>

                <div className="relative">
                  <Mail
                    size={19}
                    className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400"
                  />

                  <input
                    id="email"
                    type="email"
                    required
                    autoComplete="email"
                    placeholder={t.emailPlaceholder}
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    disabled={loading}
                    className="h-13 w-full rounded-xl border border-slate-200 bg-slate-50 py-3 pl-12 pr-4 text-sm text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-blue-500 focus:bg-white focus:ring-4 focus:ring-blue-500/10 disabled:opacity-60"
                  />
                </div>
              </div>

              {/* Password */}
              <div>
                <label
                  htmlFor="password"
                  className="mb-2 block text-sm font-semibold text-slate-700"
                >
                  {t.password}
                </label>

                <div className="relative">
                  <LockKeyhole
                    size={19}
                    className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400"
                  />

                  <input
                    id="password"
                    type={showPassword ? 'text' : 'password'}
                    required
                    autoComplete="current-password"
                    placeholder={t.passwordPlaceholder}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    disabled={loading}
                    className="h-13 w-full rounded-xl border border-slate-200 bg-slate-50 py-3 pl-12 pr-12 text-sm text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-blue-500 focus:bg-white focus:ring-4 focus:ring-blue-500/10 disabled:opacity-60"
                  />

                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    aria-label={
                      showPassword
                        ? 'Hide password'
                        : 'Show password'
                    }
                    className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-400 transition hover:text-blue-600"
                  >
                    {showPassword ? (
                      <EyeOff size={19} />
                    ) : (
                      <Eye size={19} />
                    )}
                  </button>
                </div>
              </div>

              {/* Remember email */}
              <div className="flex items-center">
                <label className="flex cursor-pointer items-center gap-3 text-sm text-slate-600">
                  <input
                    type="checkbox"
                    checked={rememberEmail}
                    onChange={(e) =>
                      setRememberEmail(e.target.checked)
                    }
                    className="h-4 w-4 rounded border-slate-300 accent-blue-600"
                  />

                  {t.remember}
                </label>
              </div>

              {/* Submit */}
              <button
                type="submit"
                disabled={loading}
                className="flex min-h-[50px] w-full items-center justify-center gap-3 rounded-xl bg-[#07549A] px-5 py-3 text-sm font-semibold text-white shadow-lg shadow-blue-900/15 transition hover:bg-[#06447D] focus:outline-none focus:ring-4 focus:ring-blue-500/20 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {loading ? (
                  <>
                    <span className="h-5 w-5 animate-spin rounded-full border-2 border-white/30 border-t-white" />
                    {t.loading}
                  </>
                ) : (
                  <>
                    {t.button}
                    <ArrowRight size={18} />
                  </>
                )}
              </button>
            </form>
          </div>

          <p className="mt-7 text-center text-xs leading-6 text-slate-400">
            {t.footer}
          </p>
        </div>

        <div className="mt-auto pt-8 text-center text-xs text-slate-400 lg:hidden">
          © {new Date().getFullYear()} NemChem
        </div>
      </section>
    </div>
  );
}
